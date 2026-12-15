import { Fragment, type ReactNode } from "react";

/**
 * Inline emphasis for streamed replies. **bold** first (it may contain a
 * single *), then *italic* inside the plain stretches. A ** still waiting for
 * its closing pair while a reply streams is hidden rather than shown raw —
 * raw asterisks in chat were the bug this replaces.
 */
export function inlineSegments(
  text: string
): Array<{ kind: "text" | "bold" | "italic"; text: string }> {
  let line = text;
  const pairs = line.match(/\*\*/g)?.length ?? 0;
  if (pairs % 2 === 1) {
    const at = line.lastIndexOf("**");
    line = line.slice(0, at) + line.slice(at + 2);
  }
  const out: Array<{ kind: "text" | "bold" | "italic"; text: string }> = [];
  const italics = (chunk: string) => {
    const re = /\*([^\s*](?:[^*\n]*?[^\s*])?)\*/g;
    let last = 0;
    let m: RegExpExecArray | null;
    while ((m = re.exec(chunk)) !== null) {
      if (m.index > last) out.push({ kind: "text", text: chunk.slice(last, m.index) });
      out.push({ kind: "italic", text: m[1] });
      last = re.lastIndex;
    }
    if (last < chunk.length) out.push({ kind: "text", text: chunk.slice(last) });
  };
  const bold = /\*\*(.+?)\*\*/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = bold.exec(line)) !== null) {
    if (m.index > last) italics(line.slice(last, m.index));
    out.push({ kind: "bold", text: m[1].replace(/\*([^*]+)\*/g, "$1") });
    last = bold.lastIndex;
  }
  if (last < line.length) italics(line.slice(last));
  return out;
}

function renderInline(text: string, keyPrefix: string): ReactNode[] {
  return inlineSegments(text).map((seg, i) => {
    if (seg.kind === "bold") {
      return (
        <strong key={`${keyPrefix}-b-${i}`} className="font-semibold text-[var(--text)]">
          {seg.text}
        </strong>
      );
    }
    if (seg.kind === "italic") {
      return (
        <em key={`${keyPrefix}-i-${i}`} className="italic text-[var(--text)]">
          {seg.text}
        </em>
      );
    }
    return <Fragment key={`${keyPrefix}-t-${i}`}>{seg.text}</Fragment>;
  });
}

function renderLine(line: string, keyPrefix: string): ReactNode {
  // Simple "- " / "• " list lines
  const listMatch = line.match(/^[-•]\s+(.+)$/);
  if (listMatch) {
    return (
      <li key={keyPrefix} className="ml-1 pl-1">
        {renderInline(listMatch[1], keyPrefix)}
      </li>
    );
  }
  return (
    <span key={keyPrefix} className="block">
      {renderInline(line, keyPrefix)}
    </span>
  );
}

type Props = {
  content: string;
  className?: string;
};

/**
 * Lightweight chat markdown: paragraphs, line breaks, **bold**, *italic*, simple lists.
 * Avoids a full markdown dependency for streamed assistant replies.
 */
export default function ChatMarkdown({ content, className = "" }: Props) {
  const trimmed = content.trim();
  if (!trimmed) return null;

  const blocks = trimmed.split(/\n{2,}/);

  return (
    <div className={`space-y-4 ${className}`}>
      {blocks.map((block, bi) => {
        const lines = block.split("\n");
        const isList = lines.every((l) => /^[-•]\s+/.test(l.trim()) || !l.trim());
        const nonEmpty = lines.filter((l) => l.trim());

        if (isList && nonEmpty.length > 0) {
          return (
            <ul
              key={`p-${bi}`}
              className="list-disc space-y-2 pl-5 marker:text-[var(--brass-soft)]"
            >
              {nonEmpty.map((line, li) =>
                renderLine(line.trim(), `p-${bi}-l-${li}`)
              )}
            </ul>
          );
        }

        return (
          <p key={`p-${bi}`} className="space-y-2">
            {lines.map((line, li) =>
              line.trim() ? (
                <span key={`p-${bi}-l-${li}`} className="block">
                  {renderInline(line, `p-${bi}-l-${li}`)}
                </span>
              ) : (
                <span key={`p-${bi}-l-${li}`} className="block h-2" aria-hidden />
              )
            )}
          </p>
        );
      })}
    </div>
  );
}
