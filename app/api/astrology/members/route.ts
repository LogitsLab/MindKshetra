import { NextRequest, NextResponse } from "next/server";
import { mapMemberRow } from "@/lib/astrology/members";
import {
  encodeBirthTimeForDb,
  normalizeBirthTime,
} from "@/lib/astrology/birth-time";
import { resolveBirthInstant } from "@/lib/astrology/geo";
import { ENGINE_VERSION } from "@/lib/astrology/types";
import { clientKey, rateLimit } from "@/lib/rateLimit";
import { requireSupabase } from "@/lib/supabase/require";
import { createClient, getSignedInUserId } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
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
    .eq("user_id", userId)
    .eq("is_active", true)
    .order("created_at", { ascending: true });

  if (error) {
    console.warn("[astrology/members] list", error.message);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const members = (data || []).map(mapMemberRow);
  const ids = members.map((m) => m.id);
  let mahaByMember: Record<string, string | null> = {};

  if (ids.length) {
    const { data: caches } = await supabase
      .from("astrology_chart_cache")
      .select("member_id, payload, engine_version")
      .in("member_id", ids)
      .eq("engine_version", ENGINE_VERSION);

    for (const row of caches || []) {
      const payload = row.payload as {
        overview?: { currentMaha?: { lord?: string } | null };
      } | null;
      mahaByMember[row.member_id] =
        payload?.overview?.currentMaha?.lord ?? null;
    }
  }

  return NextResponse.json({
    members: members.map((m) => ({
      ...m,
      currentMahaLord: mahaByMember[m.id] ?? null,
    })),
  });
}

export async function POST(request: NextRequest) {
  const unconfigured = requireSupabase();
  if (unconfigured) return unconfigured;
  const userId = await getSignedInUserId();
  if (!userId) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }

  const rl = await rateLimit(`astro:members:${userId}`, 20, 60_000);
  if (!rl.ok) {
    return NextResponse.json(
      { error: "Too many requests" },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const name = String(body.name || "").trim();
  const relationship = String(body.relationship || "self");
  const dob = String(body.dob || "");
  const time = normalizeBirthTime({
    tob: body.tob,
    tobUnknown: body.tobUnknown,
    tobPrecision: body.tobPrecision,
    tobWindowMinutes: body.tobWindowMinutes,
  });
  const lat = Number(body.lat);
  const lng = Number(body.lng);
  const placeLabel = String(body.placeLabel || "").trim();
  const gender = body.gender ? String(body.gender) : null;

  if (!name || !/^\d{4}-\d{2}-\d{2}$/.test(dob) || !placeLabel) {
    return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
  }
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return NextResponse.json({ error: "Invalid coordinates" }, { status: 400 });
  }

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
      ianaTz: body.ianaTz ? String(body.ianaTz) : undefined,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Invalid birth data";
    return NextResponse.json({ error: message }, { status: 400 });
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("astrology_members")
    .insert({
      user_id: userId,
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
    })
    .select("*")
    .single();

  if (error) {
    console.warn("[astrology/members] create", error.message);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ member: mapMemberRow(data) }, { status: 201 });
}
