import { NextRequest } from "next/server";
import {
  extractCitedRefs,
  mentionedRetrievedVerses,
  verifyAndFixCitations,
} from "@/lib/cite";
import {
  createChatSession,
  saveChatMessage,
} from "@/lib/chat-store";
import { crisisResponse, detectCrisis } from "@/lib/crisis";
import {
  buildMadhavSystemPrompt,
  createGroqChatStream,
  createGroqCompletion,
  stripThinkBlocks,
} from "@/lib/groq";
import { anchorRefsFor } from "@/lib/madhav/anchors";
import { wantsChartReading } from "@/lib/madhav/chart-intent";
import {
  normalizeReplyMarkdown,
  parseMadhavReply,
  serializeMadhavReply,
  toProse,
  withoutPartialMarker,
} from "@/lib/madhav/reply-format";
import { loadMadhavSeeker, madhavMaxTokens } from "@/lib/madhav/seeker";
import { clientKey, rateLimit } from "@/lib/rateLimit";
import { warnIfRedisMissing } from "@/lib/redis";
import { buildRetrievalQuery, retrieveSlokas } from "@/lib/retrieve";
import { formatVerseRef, getSlokaById, getSlokaByRef } from "@/lib/slokas";
import { getAuthUserId } from "@/lib/supabase/server";
import type { ChatMessage, Sloka } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// Streams a Groq completion (plus a chart compute on the astrology branch);
// platform-default timeouts can kill the stream mid-reply.
export const maxDuration = 60;

const SSE_HEADERS = {
  "Content-Type": "text/event-stream; charset=utf-8",
  "Cache-Control": "no-cache, no-transform",
  Connection: "keep-alive",
  "X-Accel-Buffering": "no",
} as const;

type ChatBody = {
  messages?: ChatMessage[];
  language?: "en" | "hi";
  /** chat_sessions row id. NOT the chart session — see lib/astrology/incognito.ts. */
  sessionId?: string;
  chatSessionId?: string;
  incognito?: boolean;
  /**
   * "sections": the client draws Madhav's three-part card and gets the marked
   * text (lib/madhav/reply-format.ts). Anything else gets the same reply as
   * prose — the app builds already in the stores never send it.
   */
  format?: "sections" | "prose";
  /** The verse the person opened Madhav from ("Ask Madhav about this verse"). */
  slokaId?: number;
  /** Chart linkage. A chart question gets an astrology-only reply (no Gita verses). */
  memberId?: string;
  chartSessionId?: string;
  birth?: Record<string, unknown>;
};

/**
 * Loads a chart only when one was actually requested.
 *
 * The dynamic imports are load-bearing, not style: lib/astrology/engine reaches
 * the native `sweph` addon, and so does lib/astrology/dasha via transits — so
 * gating the engine alone would achieve nothing. Chart-less requests, which are
 * the overwhelming majority on this route, touch none of it.
 */
async function loadChartForChat(body: ChatBody) {
  const wantsChart = Boolean(body.memberId || body.chartSessionId || body.birth);
  if (!wantsChart) return null;

  try {
    const [{ readChartSessionId, incognitoKey }, { computeChart }, { refreshDerived }] =
      await Promise.all([
        import("@/lib/astrology/incognito"),
        import("@/lib/astrology/engine"),
        import("@/lib/astrology/live"),
      ]);
    const { DateTime } = await import("luxon");
    const live = (c: Parameters<typeof refreshDerived>[0]) =>
      refreshDerived(c, DateTime.utc().toISODate()!);

    if (body.memberId) {
      const { createClient, getSignedInUserId } = await import("@/lib/supabase/server");
      const userId = await getSignedInUserId();
      if (!userId) return null;
      const supabase = await createClient();
      const { data: row } = await supabase
        .from("astrology_members")
        .select("*")
        .eq("id", body.memberId)
        .eq("user_id", userId)
        .eq("is_active", true)
        .maybeSingle();
      if (!row) return null;
      const { ENGINE_VERSION } = await import("@/lib/astrology/types");
      const { data: cached } = await supabase
        .from("astrology_chart_cache")
        .select("payload")
        .eq("member_id", body.memberId)
        .eq("engine_version", ENGINE_VERSION)
        .maybeSingle();
      if (cached?.payload) return live(cached.payload as never);
      const { mapMemberRow, memberToBirthInput } = await import("@/lib/astrology/members");
      return live(computeChart(memberToBirthInput(mapMemberRow(row))) as never);
    }

    const session = readChartSessionId(
      body as unknown as Record<string, unknown>,
      "chat"
    );
    if (session.ok && session.id) {
      const { redisGet } = await import("@/lib/redis");
      const { memoryGet } = await import("@/lib/astrology/memory-cache");
      const key = incognitoKey(session.id);
      const raw = (await redisGet(key)) ?? memoryGet(key);
      if (raw) return live(JSON.parse(raw) as never);
      // eng/E16: the cache is an optimisation, not a source of truth. Fall
      // through to `birth` rather than failing the whole reply.
    }

    if (body.birth) {
      const { parseBirthBody } = await import("@/lib/astrology/members");
      const birth = parseBirthBody(body.birth);
      if (birth) return live(computeChart(birth) as never);
    }
  } catch (err) {
    console.warn(
      "[chat] chart load failed:",
      err instanceof Error ? err.message : String(err)
    );
  }
  return null;
}

export async function POST(request: NextRequest) {
  warnIfRedisMissing();
  // Keyed per-user when signed in so carrier-NAT users don't share a bucket.
  const authUserId = await getAuthUserId();
  const limited = await rateLimit(
    `chat:${authUserId ?? clientKey(request)}`,
    20,
    60_000
  );
  if (!limited.ok) {
    return new Response(
      JSON.stringify({
        error: `Too many requests. Try again in ${limited.retryAfterSec}s.`,
      }),
      {
        status: 429,
        headers: {
          "Content-Type": "application/json",
          "Retry-After": String(limited.retryAfterSec),
        },
      }
    );
  }

  let body: ChatBody;
  try {
    body = await request.json();
  } catch (err) {
    // SyntaxError from JSON.parse, or a TypeError if the stream aborted
    // mid-body. Both are client-side problems, hence 400 — but log which,
    // because "Invalid JSON body" alone can't distinguish a malformed payload
    // from a connection that died halfway.
    console.warn(
      "[chat] request body parse failed:",
      err instanceof Error ? `${err.name}: ${err.message}` : String(err)
    );
    return new Response(JSON.stringify({ error: "Invalid JSON body" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const messages = body.messages;
  if (!Array.isArray(messages) || messages.length === 0) {
    return new Response(JSON.stringify({ error: "messages array is required" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const lastUser = [...messages].reverse().find((m) => m.role === "user");
  if (!lastUser?.content?.trim()) {
    return new Response(JSON.stringify({ error: "A user message is required" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const MAX_MESSAGE_CHARS = 2000;
  if (lastUser.content.length > MAX_MESSAGE_CHARS) {
    return new Response(
      JSON.stringify({
        error: `Message too long. Please keep it under ${MAX_MESSAGE_CHARS} characters.`,
      }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    );
  }

  const language = body.language === "hi" ? "hi" : "en";
  const userId = authUserId;
  const incognito = Boolean(body.incognito);

  let sessionId: string | undefined = undefined;
  if (!incognito) {
    // `chatSessionId` is the unambiguous name; `sessionId` stays accepted so
    // tabs holding the old bundle keep working across one deploy.
    sessionId = body.chatSessionId ?? body.sessionId;
    if (!sessionId) {
      sessionId = (await createChatSession(userId)) ?? undefined;
    }
  }

  const crisis = detectCrisis(lastUser.content);
  if (crisis.detected) {
    console.warn("[chat] crisis pattern detected");
    const response = crisisResponse(language);
    if (sessionId) {
      await saveChatMessage(sessionId, "user", lastUser.content);
      // des/D6 + 4A — NO voices on a crisis reply, deliberately. The chart is
      // suppressed entirely: a deterministic "Saturn holds this house until
      // 2028" beside a helpline reads as confirmation that things are fated to
      // stay bad. Persisting one would resurrect it on reload.
      await saveChatMessage(sessionId, "assistant", response, []);
    }

    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      start(controller) {
        const send = (payload: unknown) => {
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify(payload)}\n\n`)
          );
        };
        if (sessionId) send({ type: "session", sessionId });
        send({ type: "citations", citations: [] });
        send({ type: "token", content: response });
        send({ type: "done" });
        controller.close();
      },
    });

    return new Response(stream, {
      headers: SSE_HEADERS,
    });
  }

  if (!process.env.GROQ_API_KEY) {
    return new Response(
      JSON.stringify({
        error:
          "GROQ_API_KEY is not configured. Add it to .env.local and restart the server.",
      }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }

  // ── Chart path vs Madhav path ──────────────────────────────────────────────
  //
  //   chart linked + chart question ──▶ detailed Jyotish answer (no Gita verses)
  //   chart linked + anything else  ──▶ Madhav + retrieved shlokas
  //   no chart linked               ──▶ Madhav + retrieved shlokas
  //
  // Astrology chat used to be merged into a two-voice reply (short chart epigraph
  // + Gita teaching). Users asking about a chart were getting scripture instead
  // of a full reading, so chart questions stay on the astrology prompt. But a
  // linked chart used to capture every message, and that prompt declines
  // anything off-chart: someone who had once asked about their chart could no
  // longer bring Madhav a hard day. wantsChartReading decides per message.
  //
  // lib/astrology/* is imported DYNAMICALLY and only when a chart is actually
  // needed — it reaches the native `sweph` addon.
  const chartLinked = Boolean(body.memberId || body.chartSessionId || body.birth);
  const chartAsk = chartLinked && wantsChartReading(messages);
  const chart = chartAsk ? await loadChartForChat(body) : null;

  if (chartAsk && !chart) {
    return new Response(JSON.stringify({ error: "Chart not found" }), {
      status: 404,
      headers: { "Content-Type": "application/json" },
    });
  }

  if (chart) {
    return streamAstrologyReply({
      chart,
      messages,
      language,
      sessionId,
      lastUserContent: lastUser.content,
      maxMessageChars: MAX_MESSAGE_CHARS,
    });
  }

  // Open the SSE response immediately so the client can stream. Retrieval and
  // Groq run inside the stream — awaiting them first buffered the whole reply
  // behind a silent wait (looked like chat was not streaming).
  const encoder = new TextEncoder();
  const decoder = new TextDecoder();

  const readable = new ReadableStream({
    async start(controller) {
      const send = (payload: unknown) => {
        controller.enqueue(
          encoder.encode(`data: ${JSON.stringify(payload)}\n\n`)
        );
      };

      if (sessionId) send({ type: "session", sessionId });

      try {
        const retrievalQuery = buildRetrievalQuery(messages);
        const [retrieved, pinned, seeker] = await Promise.all([
          retrieveSlokas(retrievalQuery || lastUser.content, 5),
          versesAskedAbout(body.slokaId, lastUser.content),
          loadMadhavSeeker(userId),
        ]);
        // The shelf Madhav may cite: the verse the person asked about by name
        // (retrieval alone used to miss it), the retrieved verses, then up to
        // three core teaching verses for the themes the message names, so the
        // verse his reply is built around is a teaching, not a stray match.
        const anchors = await versesByRefs(anchorRefsFor(retrievalQuery || lastUser.content));
        const cited: Sloka[] = [];
        for (const s of [...pinned, ...retrieved, ...anchors]) {
          if (!cited.some((c) => c.id === s.id)) cited.push(s);
        }
        cited.splice(Math.max(8, pinned.length));
        const systemPrompt = buildMadhavSystemPrompt(cited, language, seeker);
        const maxTokens = madhavMaxTokens(seeker);
        const wantsSections = body.format === "sections";
        const retrievedByRef = new Map(cited.map((s) => [formatVerseRef(s), s]));

        const history = messages
          .filter((m) => m.role === "user" || m.role === "assistant")
          .slice(-8)
          .map((m) => ({
            role: m.role as "user" | "assistant",
            content: m.content.slice(0, MAX_MESSAGE_CHARS),
          }));

        const promptMessages = [
          { role: "system" as const, content: systemPrompt },
          ...history,
        ];

        // What this client is shown: the marked text for the card, or the same
        // reply as prose. Both only ever grow at the end while streaming
        // (test/madhav-reply-format.test.ts), so tokens go out as deltas; a
        // change anywhere else goes out as a replace.
        const view = (visible: string, streaming: boolean) =>
          wantsSections
            ? streaming
              ? withoutPartialMarker(visible)
              : visible
            : toProse(parseMadhavReply(visible, { streaming }), language);
        let shown = "";
        const show = (next: string) => {
          if (next === shown) return;
          if (next.startsWith(shown)) {
            send({ type: "token", content: next.slice(shown.length) });
          } else {
            send({ type: "replace", content: next });
          }
          shown = next;
        };
        // The verse card fills in as soon as the verse is chosen, not at the end.
        let verseSent: string | null = null;
        const announceVerse = (visible: string) => {
          if (verseSent) return;
          const verse = parseMadhavReply(visible, { streaming: true }).find(
            (sec) => sec.kind === "verse" && sec.ref
          );
          const sloka = verse?.ref ? retrievedByRef.get(verse.ref) : undefined;
          if (!sloka) return;
          verseSent = verse!.ref!;
          send({ type: "verse", verse: citationFor(sloka) });
        };

        const groqRes = await createGroqChatStream(promptMessages, {
          max_tokens: maxTokens,
        });
        if (!groqRes.body) {
          send({ type: "error", error: "Empty Groq stream" });
          return;
        }

        const upstream = groqRes.body.getReader();
        let sseBuffer = "";
        let rawAssistant = "";

        while (true) {
          const { done, value } = await upstream.read();
          if (done) break;

          sseBuffer += decoder.decode(value, { stream: true });
          const lines = sseBuffer.split("\n");
          sseBuffer = lines.pop() || "";

          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed.startsWith("data:")) continue;
            const data = trimmed.slice(5).trim();
            if (!data || data === "[DONE]") continue;

            let parsed: {
              choices?: Array<{ delta?: { content?: string } }>;
            };
            try {
              parsed = JSON.parse(data);
            } catch {
              continue;
            }

            const token = parsed.choices?.[0]?.delta?.content;
            if (!token) continue;

            rawAssistant += token;
            const visible = stripThinkBlocks(rawAssistant);
            show(view(visible, true));
            announceVerse(visible);
          }
        }

        let finalRaw = stripThinkBlocks(rawAssistant);
        if (!finalRaw.trim()) {
          const fallback = await createGroqCompletion(promptMessages, {
            max_tokens: maxTokens,
          });
          if (fallback) finalRaw = stripThinkBlocks(fallback);
        }

        if (finalRaw.trim()) {
          const reply = finalizeMadhavReply(finalRaw, cited);
          if (reply.verse) announceVerse(reply.canonical);
          show(wantsSections ? reply.canonical : toProse(reply.sections, language));

          const used = reply.verse
            ? [reply.verse]
            : mentionedRetrievedVerses(reply.prose, cited, 2);
          send({ type: "citations", citations: used.map(citationFor) });

          if (sessionId) {
            await saveChatMessage(sessionId, "user", lastUser.content);
            await saveChatMessage(
              sessionId,
              "assistant",
              reply.canonical,
              used.map((s) => s.id)
            );
          }

          send({ type: "done" });
        } else {
          send({
            type: "error",
            error: "Madhav could not form a reply. Please try again.",
          });
        }
      } catch (err) {
        console.error("[chat]", err);
        send({
          type: "error",
          error:
            err instanceof Error
              ? err.message
              : "Madhav could not answer just now. Please try again in a moment.",
        });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(readable, { headers: SSE_HEADERS });
}

const ASTROLOGY_CHAT_TEMPERATURE = 0.4;
/** Room for a 120–200 word reading in Hindi (Devanagari costs more tokens). */
const ASTROLOGY_CHAT_MAX_TOKENS = 900;

async function streamAstrologyReply(args: {
  chart: NonNullable<Awaited<ReturnType<typeof loadChartForChat>>>;
  messages: ChatMessage[];
  language: "en" | "hi";
  sessionId: string | undefined;
  lastUserContent: string;
  maxMessageChars: number;
}): Promise<Response> {
  const { chart, messages, language, sessionId, lastUserContent, maxMessageChars } =
    args;

  const encoder = new TextEncoder();
  const decoder = new TextDecoder();

  const readable = new ReadableStream({
    async start(controller) {
      const send = (payload: unknown) => {
        controller.enqueue(
          encoder.encode(`data: ${JSON.stringify(payload)}\n\n`)
        );
      };

      if (sessionId) send({ type: "session", sessionId });
      send({ type: "citations", citations: [] });

      let visibleSent = "";

      try {
        const [
          { buildAstrologyChatSystemPrompt },
          { buildChartChatContext },
          { verifyChartClaims },
        ] = await Promise.all([
          import("@/lib/astrology/predictions"),
          import("@/lib/astrology/blend"),
          import("@/lib/bridge/chart-verify"),
        ]);

        const systemPrompt = buildAstrologyChatSystemPrompt(
          chart,
          language,
          buildChartChatContext(chart)
        );

        const history = messages
          .filter((m) => m.role === "user" || m.role === "assistant")
          .slice(-12)
          .map((m) => ({
            role: m.role as "user" | "assistant",
            content: m.content.slice(0, maxMessageChars),
          }));

        const promptMessages = [
          { role: "system" as const, content: systemPrompt },
          ...history,
        ];

        const groqRes = await createGroqChatStream(promptMessages, {
          temperature: ASTROLOGY_CHAT_TEMPERATURE,
          max_tokens: ASTROLOGY_CHAT_MAX_TOKENS,
        });

        if (!groqRes.body) {
          send({ type: "error", error: "Empty Groq stream" });
          return;
        }

        const upstream = groqRes.body.getReader();
        let sseBuffer = "";
        let rawAssistant = "";

        while (true) {
          const { done, value } = await upstream.read();
          if (done) break;

          sseBuffer += decoder.decode(value, { stream: true });
          const lines = sseBuffer.split("\n");
          sseBuffer = lines.pop() || "";

          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed.startsWith("data:")) continue;
            const data = trimmed.slice(5).trim();
            if (!data || data === "[DONE]") continue;

            let parsed: {
              choices?: Array<{ delta?: { content?: string } }>;
            };
            try {
              parsed = JSON.parse(data);
            } catch {
              continue;
            }

            const token = parsed.choices?.[0]?.delta?.content;
            if (!token) continue;

            rawAssistant += token;
            const visible = stripThinkBlocks(rawAssistant);
            if (visible.length > visibleSent.length) {
              const delta = visible.slice(visibleSent.length);
              visibleSent = visible;
              send({ type: "token", content: delta });
            }
          }
        }

        let finalVisible = stripThinkBlocks(rawAssistant);
        if (finalVisible.length > visibleSent.length) {
          send({
            type: "token",
            content: finalVisible.slice(visibleSent.length),
          });
          visibleSent = finalVisible;
        }

        if (!visibleSent.trim()) {
          const fallback = await createGroqCompletion(promptMessages, {
            temperature: ASTROLOGY_CHAT_TEMPERATURE,
            max_tokens: ASTROLOGY_CHAT_MAX_TOKENS,
          });
          if (fallback) {
            send({ type: "token", content: fallback });
            visibleSent = fallback;
          }
        }

        if (visibleSent.trim()) {
          const verified = verifyChartClaims(visibleSent, chart);
          if (verified.violations.length > 0) {
            console.warn(
              `[chat] astrology reply: ${verified.violations.length} unverifiable claim(s) dropped`
            );
          }
          // Stray *emphasis* showed up as raw asterisks in chat.
          const tidy = normalizeReplyMarkdown(verified.text);
          if (tidy !== visibleSent) {
            send({ type: "replace", content: tidy });
            visibleSent = tidy;
          }

          if (sessionId) {
            await saveChatMessage(sessionId, "user", lastUserContent);
            await saveChatMessage(sessionId, "assistant", visibleSent, []);
          }

          send({ type: "done" });
        } else {
          send({
            type: "error",
            error: "Could not form a chart reply. Please try again.",
          });
        }
      } catch (err) {
        console.error("[chat] astrology", err);
        if (visibleSent.trim()) {
          send({ type: "done" });
        } else {
          send({
            type: "error",
            error:
              err instanceof Error
                ? err.message
                : "Could not answer from this chart just now. Please try again.",
          });
        }
      } finally {
        controller.close();
      }
    },
  });

  return new Response(readable, { headers: SSE_HEADERS });
}

/** The verse card's data: original Devanagari plus both translations. */
function citationFor(s: Sloka) {
  return {
    id: s.id,
    ref: formatVerseRef(s),
    sanskrit: s.sanskrit_devanagari,
    english: s.english_translation,
    hindi: s.hindi_translation,
  };
}

/**
 * The reply as it will be stored and shown: markdown the renderers cannot
 * draw is tidied, the verse part keeps its card only when its chapter.verse
 * was retrieved for this message, and any other invented chapter.verse is
 * stripped from the text.
 */
function finalizeMadhavReply(raw: string, retrieved: Sloka[]) {
  const allowed = new Map(retrieved.map((s) => [formatVerseRef(s), s]));
  const sections = parseMadhavReply(normalizeReplyMarkdown(raw)).map((sec) => {
    const text = verifyAndFixCitations(sec.text, retrieved);
    if (sec.kind === "verse" && sec.ref && !allowed.has(sec.ref)) {
      return { ...sec, text, ref: undefined };
    }
    return { ...sec, text };
  });
  const verseRef = sections.find((sec) => sec.kind === "verse" && sec.ref)?.ref;
  const canonical = serializeMadhavReply(sections);
  return {
    sections: parseMadhavReply(canonical),
    canonical,
    prose: toProse(parseMadhavReply(canonical), /[\u0900-\u097F]/.test(canonical) ? "hi" : "en"),
    verse: verseRef ? allowed.get(verseRef) : undefined,
  };
}

/**
 * The verses this message asks about: the one Madhav was opened from
 * (slokaId) and any chapter.verse the person typed ("what does 2.47 mean?").
 */
async function versesAskedAbout(slokaId: unknown, text: string): Promise<Sloka[]> {
  const out: Sloka[] = [];
  const id = Number(slokaId);
  if (Number.isInteger(id) && id > 0) {
    const s = await getSlokaById(id).catch(() => undefined);
    if (s) out.push(s);
  }
  for (const s of await versesByRefs(extractCitedRefs(text).slice(0, 2))) {
    if (!out.some((x) => x.id === s.id)) out.push(s);
  }
  return out;
}

async function versesByRefs(refs: string[]): Promise<Sloka[]> {
  const out: Sloka[] = [];
  for (const ref of refs) {
    const [chapter, verse] = ref.split(".").map(Number);
    const s = await getSlokaByRef(chapter, verse).catch(() => undefined);
    if (s) out.push(s);
  }
  return out;
}
