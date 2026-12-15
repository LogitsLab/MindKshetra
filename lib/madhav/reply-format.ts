/**
 * Madhav's three-part reply: a story, a verse, and what to do.
 *
 *   model text ──▶ parseMadhavReply ──▶ sections ──┬─▶ card (web + app ≥ the release that asks for it)
 *                                                  └─▶ toProse ──▶ older apps / history previews
 *
 * The model marks the parts with lines the reader never sees:
 *
 *   (optional one or two lines that answer the person directly)
 *   [[STORY]]
 *   …a short story around their problem…
 *   [[VERSE 2.47]]
 *   …what Krishna says there, and what it means for them…
 *   [[STEPS]]
 *   - one thing to do
 *   - another
 *   [[CLOSE]]
 *   …one quiet line…
 *
 * The labels ("A story for you", "Krishna says · 2.47", "What to do") are UI
 * chrome, rendered by the components (see CLAUDE.md, "Voice labels are UI
 * chrome"): the model never writes headings, and a part with no content never
 * gets a label.
 *
 * Pure and dependency-free so the chat route, ChatWindow and the session API
 * share it. The app keeps its own copy (src/madhav/replyFormat.ts); the tests
 * in both repos pin the same cases.
 */

export type MadhavSectionKind = "lead" | "story" | "verse" | "steps" | "close";

export type MadhavSection = {
  kind: MadhavSectionKind;
  text: string;
  /** chapter.verse, only on a verse section. */
  ref?: string;
};

const MARKER =
  /\[\[\s*(STORY|STEPS|CLOSE|VERSE[\s:]+(\d{1,2})\s*[.:]\s*(\d{1,3}))\s*\]\]/gi;

/** A marker that has started arriving but is not complete yet. */
const PARTIAL_MARKER_TAIL = /\[(?:\[[^\]\n]{0,24}\]?)?$/;

/** True when the text uses the three-part markers at all. */
export function hasMadhavSections(text: string): boolean {
  MARKER.lastIndex = 0;
  return MARKER.test(text);
}

/**
 * While a reply streams, a marker can arrive in pieces ("[[VER", "SE 2.4").
 * Hold that tail back so neither the card nor the prose shows half a marker.
 */
export function withoutPartialMarker(text: string): string {
  const m = text.match(PARTIAL_MARKER_TAIL);
  return m ? text.slice(0, m.index) : text;
}

function cleanSectionText(text: string): string {
  return text.replace(/^[ \t]*\n+/, "").replace(/^\s+/, "").trimEnd();
}

export function parseMadhavReply(
  raw: string,
  opts: { streaming?: boolean } = {}
): MadhavSection[] {
  const text = (opts.streaming ? withoutPartialMarker(raw) : raw).replace(/\r/g, "");
  const sections: MadhavSection[] = [];
  MARKER.lastIndex = 0;
  let last = 0;
  let current: MadhavSection = { kind: "lead", text: "" };
  let m: RegExpExecArray | null;

  while ((m = MARKER.exec(text)) !== null) {
    current.text = cleanSectionText(current.text + text.slice(last, m.index));
    sections.push(current);
    const tag = m[1].toUpperCase();
    if (tag.startsWith("VERSE")) {
      current = { kind: "verse", text: "", ref: `${Number(m[2])}.${Number(m[3])}` };
    } else {
      current = { kind: tag.toLowerCase() as MadhavSectionKind, text: "" };
    }
    last = MARKER.lastIndex;
  }
  current.text = cleanSectionText(current.text + text.slice(last));
  sections.push(current);

  // Drop empty parts, except the one still streaming in (it gets its label
  // as soon as its first words arrive — never before).
  return sections.filter((s) => s.text.length > 0);
}

/** "- a", "2. b", "• c" → ["a", "b", "c"]; a plain paragraph stays one item. */
export function stepItems(text: string): string[] {
  const lines = text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  const items: string[] = [];
  for (const line of lines) {
    const m = line.match(/^(?:[-*•]|\d{1,2}[.)])\s+(.*)$/);
    if (m) items.push(m[1].trim());
    else if (items.length) items[items.length - 1] += ` ${line}`;
    else items.push(line);
  }
  return items.filter(Boolean);
}

function verseLead(ref: string, lang: "en" | "hi"): string {
  return lang === "hi" ? `गीता ${ref} — ` : `Gita ${ref} — `;
}

/**
 * One readable message from the parts: for apps that predate the card, for
 * history previews, for share and save. The verse keeps its chapter.verse so
 * those apps still link the citation.
 */
export function toProse(sections: MadhavSection[], lang: "en" | "hi"): string {
  return sections
    .map((s) => {
      if (s.kind === "verse" && s.ref && !s.text.includes(s.ref)) {
        return verseLead(s.ref, lang) + s.text;
      }
      if (s.kind === "steps") {
        const items = stepItems(s.text);
        return items.length > 1 ? items.map((i) => `- ${i}`).join("\n") : s.text;
      }
      return s.text;
    })
    .filter(Boolean)
    .join("\n\n");
}

/** Canonical marked text: what is stored and sent to card-aware clients. */
export function serializeMadhavReply(sections: MadhavSection[]): string {
  return sections
    .map((s) => {
      if (s.kind === "lead") return s.text;
      const tag = s.kind === "verse" ? (s.ref ? `VERSE ${s.ref}` : null) : s.kind.toUpperCase();
      // A verse whose ref was dropped becomes plain text inside the reply.
      return tag ? `[[${tag}]]\n${s.text}` : s.text;
    })
    .filter(Boolean)
    .join("\n\n");
}

/** The reply as prose whatever form it was stored in (history, previews, export). */
export function madhavReplyAsProse(text: string, lang?: "en" | "hi"): string {
  if (!hasMadhavSections(text)) return text;
  const resolved = lang ?? (/[ऀ-ॿ]/.test(text) ? "hi" : "en");
  return toProse(parseMadhavReply(text), resolved);
}

/**
 * Tidy what the renderers cannot show: `__bold__` becomes `**bold**`,
 * markdown headings lose their hashes, single-asterisk emphasis and stray
 * asterisks are dropped. `**bold**` stays — both renderers draw it.
 */
export function normalizeReplyMarkdown(text: string): string {
  const lines = text.replace(/\r/g, "").split("\n").map((line) => {
    let l = line.replace(/^(\s*)#{1,6}\s+/, "$1");
    l = l.replace(/__([^_\n]+?)__/g, "**$1**");
    // *emphasis* (not **bold**, not a "* " bullet) → plain words.
    // No lookbehind: this module also ships to browsers (ChatWindow).
    l = l.replace(/(^|[^*])\*([^\s*][^*\n]*?[^\s*]|[^\s*])\*(?!\*)/g, "$1$2");
    // An unmatched ** left at the end of a line.
    const pairs = l.match(/\*\*/g)?.length ?? 0;
    if (pairs % 2 === 1) {
      const at = l.lastIndexOf("**");
      l = l.slice(0, at) + l.slice(at + 2);
    }
    return l;
  });
  return lines.join("\n");
}
