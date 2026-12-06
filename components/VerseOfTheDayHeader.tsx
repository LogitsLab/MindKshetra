"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import LocalizedPageHeader from "@/components/LocalizedPageHeader";
import { useLanguage } from "@/components/LanguageProvider";

/**
 * `/verse-of-the-day` is a static server page, so its header could not read the
 * language toggle and shipped four hardcoded English strings — "Verse of the
 * day", the Moon-nakshatra note and the Madhav link — on a page whose entire
 * body is bilingual.
 *
 * The H1 here is content, not copy: the verse ref. That is why
 * LocalizedPageHeader grew a `title` string alongside `titleKey`.
 */
export default function VerseOfTheDayHeader({
  verseRef,
  preview,
  nakshatra = null,
  reelUrl = null,
}: {
  verseRef: string;
  /** First lines of the Sanskrit, already split. */
  preview: string[];
  nakshatra?: string | null;
  /** Where today's short video is published; it exists from the morning. */
  reelUrl?: string | null;
}) {
  const { lang, t } = useLanguage();
  const [reelReady, setReelReady] = useState(false);

  // The morning render publishes the video; before that the URL 404s, so the
  // link appears only once it answers.
  useEffect(() => {
    if (!reelUrl) return;
    let alive = true;
    fetch(reelUrl, { method: "HEAD" })
      .then((res) => {
        if (alive && res.ok) setReelReady(true);
      })
      .catch(() => {
        /* no link */
      });
    return () => {
      alive = false;
    };
  }, [reelUrl]);

  return (
    <LocalizedPageHeader
      eyebrowKey="votdEyebrow"
      title={`${lang === "hi" ? "भगवद्गीता" : "Bhagavad Gita"} ${verseRef}`}
      className="mb-6"
    >
      <p className="mt-3 font-devanagari text-lg leading-[1.9] text-[var(--text-soft)]">
        {preview.join(" ")}
      </p>
      {nakshatra ? (
        <p className="mt-2 text-sm font-light text-[var(--text-muted)]">
          {t("votdNakshatraNote").replace("{nakshatra}", nakshatra)}
        </p>
      ) : null}
      <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2">
        <Link
          href="/madhav"
          className="inline-block text-sm text-[var(--brass-soft)] hover:underline"
        >
          {t("askMadhavVerse")} →
        </Link>
        {reelReady && reelUrl ? (
          <a
            href={reelUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-block text-sm text-[var(--brass-soft)] hover:underline"
          >
            {t("votdWatchReel")} →
          </a>
        ) : null}
      </div>
    </LocalizedPageHeader>
  );
}
