import { NextRequest, NextResponse } from "next/server";
import {
  deleteAllChatSessions,
  deleteChatSession,
  getChatSession,
  listChatSessions,
  renameChatSession,
} from "@/lib/chat-store";
import { jsonGetSlokaById } from "@/lib/content/json";
import { madhavReplyAsProse } from "@/lib/madhav/reply-format";
import { formatVerseRef } from "@/lib/sloka-utils";
import { getAuthUserId } from "@/lib/supabase/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function GET(request: NextRequest) {
  const sessionId = request.nextUrl.searchParams.get("sessionId");
  const userId = await getAuthUserId();

  if (sessionId) {
    const rows = await getChatSession(sessionId);
    // Replies are stored in Madhav's marked three-part form. Clients that draw
    // the card ask for it with ?format=sections; everyone else (the app builds
    // already in the stores) gets the same reply as prose.
    const wantsSections = request.nextUrl.searchParams.get("format") === "sections";
    // Reopened conversations show the verses each reply named, as live ones do.
    const messages = rows.map((m) => ({
      ...m,
      content:
        m.role === "assistant" && !wantsSections && typeof m.content === "string"
          ? madhavReplyAsProse(m.content)
          : m.content,
      citations: (Array.isArray(m.cited_sloka_ids) ? m.cited_sloka_ids : [])
        .map((id) => jsonGetSlokaById(id))
        .filter((x): x is NonNullable<typeof x> => Boolean(x))
        .map((x) => ({
          id: x.id,
          ref: formatVerseRef(x),
          sanskrit: x.sanskrit_devanagari,
          english: x.english_translation,
          hindi: x.hindi_translation,
        })),
    }));
    return NextResponse.json({ sessionId, messages });
  }

  // The Madhav hub shows the latest few; "See all" asks for more.
  const limitParam = Number(request.nextUrl.searchParams.get("limit") ?? "10");
  const limit = Number.isFinite(limitParam) ? Math.min(Math.max(limitParam, 1), 100) : 10;
  const sessions = await listChatSessions(userId, limit);
  return NextResponse.json({ sessions });
}

/** Rename a conversation: { sessionId, title }. Signed-in owners only. */
export async function PATCH(request: NextRequest) {
  const userId = await getAuthUserId();
  if (!userId) return NextResponse.json({ error: "Sign in to rename conversations" }, { status: 401 });
  let body: { sessionId?: unknown; title?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const sessionId = typeof body.sessionId === "string" ? body.sessionId : "";
  const title = typeof body.title === "string" ? body.title : "";
  if (!UUID.test(sessionId) || !title.trim()) {
    return NextResponse.json({ error: "sessionId and title are required" }, { status: 400 });
  }
  const ok = await renameChatSession(userId, sessionId, title);
  if (!ok) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ ok: true });
}

/**
 * Delete one conversation (?sessionId=…) or every conversation (?all=1).
 * Signed-in owners only; nothing else is touched.
 */
export async function DELETE(request: NextRequest) {
  const userId = await getAuthUserId();
  if (!userId) return NextResponse.json({ error: "Sign in to delete conversations" }, { status: 401 });
  const all = request.nextUrl.searchParams.get("all") === "1";
  if (all) {
    const deleted = await deleteAllChatSessions(userId);
    if (deleted == null) {
      return NextResponse.json({ error: "Couldn’t delete conversations" }, { status: 500 });
    }
    return NextResponse.json({ ok: true, deleted });
  }
  const sessionId = request.nextUrl.searchParams.get("sessionId") ?? "";
  if (!UUID.test(sessionId)) {
    return NextResponse.json({ error: "sessionId is required" }, { status: 400 });
  }
  const ok = await deleteChatSession(userId, sessionId);
  if (!ok) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ ok: true });
}
