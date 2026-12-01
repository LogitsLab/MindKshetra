import { NextRequest, NextResponse } from "next/server";
import { mapMemberRow } from "@/lib/astrology/members";
import {
  decodeBirthTimeFromDb,
  encodeBirthTimeForDb,
  normalizeBirthTime,
} from "@/lib/astrology/birth-time";
import { resolveBirthInstant } from "@/lib/astrology/geo";
import { ENGINE_VERSION } from "@/lib/astrology/types";
import { requireSupabase } from "@/lib/supabase/require";
import { createClient, getSignedInUserId } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: { id: string } };

export async function GET(_request: NextRequest, { params }: Ctx) {
  const unconfigured = requireSupabase();
  if (unconfigured) return unconfigured;
  const userId = await getSignedInUserId();
  if (!userId) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("astrology_members")
    .select("*")
    .eq("id", params.id)
    .eq("user_id", userId)
    .eq("is_active", true)
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  if (!data) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return NextResponse.json({ member: mapMemberRow(data) });
}

export async function PATCH(request: NextRequest, { params }: Ctx) {
  const unconfigured = requireSupabase();
  if (unconfigured) return unconfigured;
  const userId = await getSignedInUserId();
  if (!userId) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const supabase = await createClient();
  const { data: existing, error: findErr } = await supabase
    .from("astrology_members")
    .select("*")
    .eq("id", params.id)
    .eq("user_id", userId)
    .eq("is_active", true)
    .maybeSingle();

  if (findErr || !existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const name = body.name != null ? String(body.name).trim() : existing.name;
  const relationship =
    body.relationship != null
      ? String(body.relationship)
      : existing.relationship;
  const dob = body.dob != null ? String(body.dob) : existing.dob;
  // Any birth-time field in the body replaces the stored time as a whole;
  // otherwise keep what is stored (approx windows included).
  const timeTouched =
    body.tob !== undefined ||
    body.tobUnknown !== undefined ||
    body.tobPrecision !== undefined ||
    body.tobWindowMinutes !== undefined;
  const stored = decodeBirthTimeFromDb(existing.tob, existing.tob_unknown);
  const time = timeTouched
    ? normalizeBirthTime({
        tob: body.tob !== undefined ? body.tob : stored.tob,
        tobUnknown: body.tobUnknown !== undefined ? body.tobUnknown : stored.tobUnknown,
        tobPrecision: body.tobPrecision,
        tobWindowMinutes: body.tobWindowMinutes,
      })
    : stored;
  const lat = body.lat != null ? Number(body.lat) : existing.lat;
  const lng = body.lng != null ? Number(body.lng) : existing.lng;
  const placeLabel =
    body.placeLabel != null
      ? String(body.placeLabel).trim()
      : existing.place_label;
  const gender =
    body.gender !== undefined
      ? body.gender
        ? String(body.gender)
        : null
      : existing.gender;

  let resolved;
  try {
    resolved = resolveBirthInstant({
      dob,
      tob: time.tob,
      tobUnknown: time.tobUnknown,
      tobPrecision: time.tobPrecision,
      lat,
      lng,
      placeLabel,
      ianaTz: body.ianaTz ? String(body.ianaTz) : existing.iana_tz,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Invalid birth data";
    return NextResponse.json({ error: message }, { status: 400 });
  }

  const { data, error } = await supabase
    .from("astrology_members")
    .update({
      name,
      relationship,
      dob,
      ...encodeBirthTimeForDb(time),
      gender,
      place_label: placeLabel,
      lat,
      lng,
      iana_tz: resolved.ianaTz,
      utc_offset_minutes: resolved.utcOffsetMinutes,
      updated_at: new Date().toISOString(),
    })
    .eq("id", params.id)
    .eq("user_id", userId)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  // Invalidate chart cache for this engine on birth edit
  await supabase
    .from("astrology_chart_cache")
    .delete()
    .eq("member_id", params.id)
    .eq("engine_version", ENGINE_VERSION);

  return NextResponse.json({
    member: mapMemberRow(data),
    warning: "Birth data updated — previous chart cache cleared.",
  });
}

export async function DELETE(_request: NextRequest, { params }: Ctx) {
  const unconfigured = requireSupabase();
  if (unconfigured) return unconfigured;
  const userId = await getSignedInUserId();
  if (!userId) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("astrology_members")
    .update({ is_active: false, updated_at: new Date().toISOString() })
    .eq("id", params.id)
    .eq("user_id", userId);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
