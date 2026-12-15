"use client";

import Link from "next/link";
import ChatMarkdown from "@/components/ChatMarkdown";
import { useLanguage } from "@/components/LanguageProvider";
import { parseMadhavReply, stepItems } from "@/lib/madhav/reply-format";

export type MadhavVerse = {
  id: number;
  ref: string;
  sanskrit?: string;
  english: string;
  hindi?: string;
};

/**
 * Madhav's three-part card: a story, the verse with what it means for them,
 * and what to do. The labels are UI chrome (CLAUDE.md, "Voice labels are UI
 * chrome"); a part with no words yet has no label. A reply without the
 * markers (thanks, a crisis reply, older history) renders as plain text.
 */
export default function MadhavReply({
  content,
  verses,
  streaming = false,
}: {
  content: string;
  /** The verse card's data (the `verse` event, then `citations`). */
  verses?: MadhavVerse[];
  streaming?: boolean;
}) {
  const { lang, t } = useLanguage();
  const sections = parseMadhavReply(content, { streaming });
  const hasCard = sections.some((s) => s.kind !== "lead");
  if (!hasCard) return <ChatMarkdown content={sections[0]?.text ?? ""} />;

  // Devanagari is never uppercased or letter-spaced (it breaks conjuncts).
  const label =
    lang === "hi"
      ? "text-[13px] font-medium text-[var(--brass-soft)]"
      : "text-[11px] font-medium uppercase tracking-[0.16em] text-[var(--brass-soft)]";

  return (
    <div className="space-y-6">
      {sections.map((s, i) => {
        if (s.kind === "lead" || s.kind === "close") {
          return <ChatMarkdown key={i} content={s.text} />;
        }
        if (s.kind === "story") {
          return (
            <section key={i} aria-label={t("replyStory")}>
              <p className={label}>{t("replyStory")}</p>
              <ChatMarkdown content={s.text} className="mt-2" />
            </section>
          );
        }
        if (s.kind === "verse") {
          const v = s.ref ? verses?.find((x) => x.ref === s.ref) : undefined;
          if (!s.ref) return <ChatMarkdown key={i} content={s.text} />;
          return (
            <section
              key={i}
              aria-label={`${t("replyVerse")} ${s.ref}`}
              className="border-y border-[var(--hairline)] py-5"
            >
              <p className={label}>
                {t("replyVerse")} · {s.ref}
              </p>
              {v?.sanskrit ? (
                <p className="mt-3 whitespace-pre-line font-devanagari text-[17px] leading-[1.9] text-[var(--text)]">
                  {v.sanskrit}
                </p>
              ) : null}
              {v ? (
                <p
                  className={`mt-2 text-[15px] font-light leading-relaxed text-[var(--text-soft)] ${
                    lang === "hi" ? "" : "italic"
                  }`}
                >
                  {lang === "hi" && v.hindi ? v.hindi : v.english}
                </p>
              ) : null}
              <ChatMarkdown content={s.text} className="mt-3" />
              {v ? (
                <Link
                  href={`/sloka/${v.id}`}
                  className="mt-3 inline-block text-[13px] text-[var(--brass-soft)] underline-offset-4 hover:underline"
                >
                  {t("replyOpenVerse")} →
                </Link>
              ) : null}
            </section>
          );
        }
        // steps
        const items = stepItems(s.text);
        return (
          <section key={i} aria-label={t("replySteps")}>
            <p className={label}>{t("replySteps")}</p>
            <ol className="mt-3 space-y-3">
              {items.map((item, n) => (
                <li key={n} className="flex gap-3">
                  <span
                    aria-hidden
                    className="mt-[3px] flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-[var(--brass)]/50 text-[12px] text-[var(--brass-soft)]"
                  >
                    {lang === "hi" ? toDevanagariDigits(n + 1) : n + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    <ChatMarkdown content={item} />
                  </span>
                </li>
              ))}
            </ol>
          </section>
        );
      })}
    </div>
  );
}

function toDevanagariDigits(n: number): string {
  return String(n).replace(/\d/g, (d) => "०१२३४५६७८९"[Number(d)]);
}
