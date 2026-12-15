import { createAdminClient } from "@/lib/supabase/admin";
import { madhavReplyAsProse } from "@/lib/madhav/reply-format";
import { createClient } from "@/lib/supabase/server";
import { isDbContentEnabled } from "@/lib/content/source";
import { getSlokasByIds } from "@/lib/slokas";

export type ChatSession = {
  id: string;
  title: string | null;
  /** First user message snippet for history list. */
  preview: string | null;
  created_at: string;
  updated_at?: string;
  /** User + assistant messages in the conversation (design v3 history rows). */
  message_count?: number;
  /** First verse Madhav cited, e.g. 17.15 → its sloka id, for the row tag. */
  first_cited_sloka_id?: number | null;
  /** Madhav's latest reply, one line, for the Continue card. */
  last_reply?: string | null;
  /** "17.15" — the first cited verse as chapter.verse, for the row tag. */
  first_cited_ref?: string | null;
};

export type StoredChatMessage = {
  id: number;
  role: "user" | "assistant";
  content: string;
  cited_sloka_ids: number[];
  /** Chart epigraph. NULL on single-voice replies (eng/E10, migration 008). */
  reading: string | null;
  /** Reply-level provenance line. NULL on single-voice replies. */
  chart_context: string | null;
  created_at: string;
};

async function getDb() {
  if (!isDbContentEnabled()) return null;
  try {
    return await createClient();
  } catch {
    return createAdminClient();
  }
}

export async function createChatSession(
  userId?: string | null,
  title?: string
): Promise<string | null> {
  const db = await getDb();
  if (!db) return null;

  const { data, error } = await db
    .from("chat_sessions")
    .insert({ user_id: userId ?? null, title: title ?? null })
    .select("id")
    .single();

  if (error) {
    console.warn("[chat] create session failed", error.message);
    return null;
  }
  return data.id as string;
}

/**
 * @param voices eng/E10 — the chart epigraph and context line, when the reply
 *   had them. Persisted separately from `content` so a reloaded conversation
 *   renders the same way the live one did; storing only the teaching would make
 *   the same message look different before and after a refresh.
 */
export async function saveChatMessage(
  sessionId: string,
  role: "user" | "assistant",
  content: string,
  citedSlokaIds: number[] = [],
  voices?: { reading?: string | null; chartContext?: string | null }
): Promise<void> {
  const db = await getDb();
  if (!db) return;

  await db.from("chat_messages").insert({
    session_id: sessionId,
    role,
    content,
    cited_sloka_ids: citedSlokaIds,
    reading: voices?.reading ?? null,
    chart_context: voices?.chartContext ?? null,
  });

  const now = new Date().toISOString();
  await db
    .from("chat_sessions")
    .update({ updated_at: now })
    .eq("id", sessionId);

  if (role === "user") {
    const title = makeSessionTitle(content);
    if (title) {
      await db
        .from("chat_sessions")
        .update({ title })
        .eq("id", sessionId)
        .is("title", null);
    }
  }
}

function makeSessionTitle(content: string): string {
  const oneLine = content.replace(/\s+/g, " ").trim();
  if (!oneLine) return "";
  return oneLine.length > 72 ? `${oneLine.slice(0, 72).trim()}…` : oneLine;
}

function makePreview(content: string, max = 100): string {
  const oneLine = content.replace(/\s+/g, " ").trim();
  if (!oneLine) return "";
  return oneLine.length > max ? `${oneLine.slice(0, max).trim()}…` : oneLine;
}

export async function getChatSession(
  sessionId: string
): Promise<StoredChatMessage[]> {
  const db = await getDb();
  if (!db) return [];

  const { data, error } = await db
    .from("chat_messages")
    // reading / chart_context added by migration 008 (eng/E10). Without them
    // a reloaded conversation would render single-voice while the live one
    // rendered two — same message, two visual grammars.
    .select("id, role, content, cited_sloka_ids, reading, chart_context, created_at")
    .eq("session_id", sessionId)
    .order("created_at");

  if (error) return [];
  return (data ?? []) as StoredChatMessage[];
}

export async function listChatSessions(
  userId?: string | null,
  limit = 10
): Promise<ChatSession[]> {
  if (!userId) return [];

  const db = await getDb();
  if (!db) return [];

  const { data, error } = await db
    .from("chat_sessions")
    .select("id, title, created_at, updated_at")
    .eq("user_id", userId)
    .order("updated_at", { ascending: false })
    .limit(limit);

  if (error || !data?.length) return [];

  const ids = data.map((s) => s.id as string);
  const { data: msgs } = await db
    .from("chat_messages")
    .select("session_id, role, content, cited_sloka_ids, created_at")
    .in("session_id", ids)
    .order("created_at", { ascending: true });

  const firstUserBySession = new Map<string, string>();
  const countBySession = new Map<string, number>();
  const firstCiteBySession = new Map<string, number>();
  const lastReplyBySession = new Map<string, string>();
  for (const m of msgs ?? []) {
    const sid = m.session_id as string;
    countBySession.set(sid, (countBySession.get(sid) ?? 0) + 1);
    if (m.role === "user") {
      if (!firstUserBySession.has(sid) && typeof m.content === "string") {
        firstUserBySession.set(sid, m.content);
      }
    } else if (typeof m.content === "string" && m.content.trim()) {
      lastReplyBySession.set(sid, madhavReplyAsProse(m.content));
      const cited = Array.isArray(m.cited_sloka_ids) ? (m.cited_sloka_ids as number[]) : [];
      if (!firstCiteBySession.has(sid) && cited.length) {
        firstCiteBySession.set(sid, cited[0]);
      }
    }
  }

  const citedIds = Array.from(new Set(Array.from(firstCiteBySession.values())));
  const refById = new Map<number, string>();
  if (citedIds.length) {
    try {
      for (const sl of await getSlokasByIds(citedIds)) {
        refById.set(sl.id, `${sl.chapter}.${sl.verse_number}`);
      }
    } catch {
      /* tags are optional */
    }
  }

  return data.map((s) => {
    const first = firstUserBySession.get(s.id as string) ?? null;
    const citedId = firstCiteBySession.get(s.id as string) ?? null;
    const title =
      (typeof s.title === "string" && s.title.trim()) ||
      (first ? makeSessionTitle(first) : null);
    const preview = first ? makePreview(first) : null;
    const reply = lastReplyBySession.get(s.id as string);
    return {
      id: s.id as string,
      title,
      preview,
      created_at: s.created_at as string,
      updated_at: s.updated_at as string | undefined,
      message_count: countBySession.get(s.id as string) ?? 0,
      first_cited_sloka_id: citedId,
      first_cited_ref: citedId != null ? refById.get(citedId) ?? null : null,
      last_reply: reply ? makePreview(reply, 90) : null,
    };
  });
}

/**
 * Rename one of the person's conversations. Ownership is enforced by the
 * user_id match, so the admin client is safe here (chat_sessions has no
 * per-user update policy that covers renames from the server).
 */
export async function renameChatSession(
  userId: string,
  sessionId: string,
  title: string
): Promise<boolean> {
  const clean = title.replace(/\s+/g, " ").trim().slice(0, 80);
  if (!clean) return false;
  const db = createAdminClient();
  const { data, error } = await db
    .from("chat_sessions")
    .update({ title: clean })
    .eq("id", sessionId)
    .eq("user_id", userId)
    .select("id");
  return !error && (data?.length ?? 0) > 0;
}

/** Delete one conversation the person owns (messages cascade). */
export async function deleteChatSession(userId: string, sessionId: string): Promise<boolean> {
  const db = createAdminClient();
  const { data, error } = await db
    .from("chat_sessions")
    .delete()
    .eq("id", sessionId)
    .eq("user_id", userId)
    .select("id");
  return !error && (data?.length ?? 0) > 0;
}

/** Delete every conversation the person owns (Settings › Privacy). */
/**
 * Deletes every conversation the user owns. Returns the number removed, or
 * null when the delete failed, so callers never report a wipe that didn't
 * happen.
 */
export async function deleteAllChatSessions(userId: string): Promise<number | null> {
  const db = createAdminClient();
  const { data, error } = await db
    .from("chat_sessions")
    .delete()
    .eq("user_id", userId)
    .select("id");
  if (error) return null;
  return data?.length ?? 0;
}

export async function assignSessionToUser(
  sessionId: string,
  userId: string
): Promise<void> {
  const db = await getDb();
  if (!db) return;
  await db
    .from("chat_sessions")
    .update({ user_id: userId })
    .eq("id", sessionId)
    .is("user_id", null);
}
