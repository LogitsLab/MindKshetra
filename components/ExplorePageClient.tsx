"use client";

import Image from "next/image";
import Link from "next/link";
import { Suspense, useMemo, useState } from "react";
import ExploreSearch from "@/components/ExploreSearch";
import { useLanguage, useLocalizedHref } from "@/components/LanguageProvider";
import { useProgress } from "@/components/ProgressProvider";
import { chapterTitle, type ChapterMeta } from "@/lib/chapters";
import { moods } from "@/lib/moods-data";

type Props = {
  chapters: ChapterMeta[];
  continueHref?: string | null;
};

/** Mood dots, as on the design boards. */
const FEELINGS: { id: string; dot: string }[] = [
  { id: "anxious", dot: "#4a8fa3" },
  { id: "sad", dot: "#6b7f9e" },
  { id: "angry", dot: "#c45a3a" },
  { id: "confused", dot: "#9a8450" },
  { id: "grieving", dot: "#7a6a90" },
  { id: "lonely", dot: "#6b8fc9" },
  { id: "overwhelmed", dot: "#3d8a7a" },
  { id: "guilty", dot: "#9a5a6a" },
  { id: "jealous", dot: "#b08a2a" },
  { id: "unmotivated", dot: "#6a7380" },
];

const RING = 2 * Math.PI * 18; // r = 18 in a 40 × 40 ring

/**
 * The Gita (design v3, Gita board): title and search, Continue reading over a
 * painting, the 18 chapters with a ring for how much of each has been read,
 * and the feelings. Sloka ids run in order through the chapters (1.1 is 1,
 * 2.1 is 48), so a chapter's verses are a contiguous id range.
 */
export default function ExplorePageClient({
  chapters,
  continueHref = null,
}: Props) {
  const { lang, t } = useLanguage();
  const localize = useLocalizedHref();
  const hi = lang === "hi";
  const tr = (en: string, h: string) => (hi ? h : en);
  const { completedIds, continueSlokaId } = useProgress();
  const [query, setQuery] = useState("");
  const [tagFilter, setTagFilter] = useState<string | null>(null);
  const searching = Boolean(query.trim());

  const ranges = useMemo(() => {
    let start = 1;
    return chapters.map((c) => {
      const r = { chapter: c.number, from: start, to: start + c.verses_count - 1 };
      start += c.verses_count;
      return r;
    });
  }, [chapters]);

  const readIn = useMemo(() => {
    const out = new Map<number, number>();
    for (const id of Array.from(completedIds)) {
      const r = ranges.find((x) => id >= x.from && id <= x.to);
      if (r) out.set(r.chapter, (out.get(r.chapter) ?? 0) + 1);
    }
    return out;
  }, [completedIds, ranges]);

  const cont = useMemo(() => {
    if (!continueHref || !continueSlokaId) return null;
    const r = ranges.find((x) => continueSlokaId >= x.from && continueSlokaId <= x.to);
    if (!r) return null;
    const ch = chapters.find((c) => c.number === r.chapter);
    if (!ch) return null;
    return {
      chapter: ch,
      verse: continueSlokaId - r.from + 1,
      read: readIn.get(ch.number) ?? 0,
    };
  }, [continueHref, continueSlokaId, ranges, chapters, readIn]);

  const tagOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const chapter of chapters) {
      const en = chapter.tags ?? [];
      const hiTags = chapter.tags_hi ?? [];
      en.forEach((tag, i) => {
        const key = tag.trim().toLowerCase();
        if (!key || map.has(key)) return;
        map.set(key, hi && hiTags[i] ? hiTags[i] : tag);
      });
    }
    return Array.from(map.entries())
      .map(([key, label]) => ({ key, label }))
      .sort((a, b) => a.label.localeCompare(b.label, hi ? "hi" : "en"));
  }, [chapters, hi]);

  const visible = useMemo(() => {
    if (!tagFilter) return chapters;
    return chapters.filter((c) =>
      (c.tags ?? []).some((tag) => tag.trim().toLowerCase() === tagFilter)
    );
  }, [chapters, tagFilter]);

  return (
    <div className="animate-fade pb-16 pt-6 lg:pt-10">
      <header className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="t-page">{tr("Bhagavad Gita", "भगवद्गीता")}</h1>
          <p className="t-body mt-2.5 text-[var(--text-soft)]">
            {tr(
              "18 chapters and 701 verses, each in Sanskrit, IAST, Hindi and English.",
              "18 अध्याय और 701 श्लोक, हर एक संस्कृत, IAST, हिंदी और अंग्रेज़ी में।"
            )}
          </p>
        </div>
        <Suspense fallback={<div className="h-[52px] w-full lg:w-[320px]" aria-hidden />}>
          <ExploreSearch variant="pill" query={query} onQueryChange={setQuery} />
        </Suspense>
      </header>

      {searching ? (
        <div className="mt-8">
          <Suspense fallback={null}>
            <ExploreSearch query={query} onQueryChange={setQuery} />
          </Suspense>
        </div>
      ) : (
        <>
          {cont ? (
            <section className="relative mt-8 flex h-[260px] items-end overflow-hidden rounded-[28px] bg-[#0c1418] text-[#f6f3ec] sm:h-[300px]">
              <Image
                src="/images/web/explore-4x1.jpg"
                alt=""
                fill
                sizes="(min-width: 1248px) 1200px, 100vw"
                className="object-cover"
                priority
              />
              <span
                aria-hidden
                className="absolute inset-0"
                style={{
                  background:
                    "linear-gradient(180deg, rgba(7,9,15,0.10) 0%, rgba(7,9,15,0.28) 40%, rgba(7,9,15,0.86) 100%)",
                }}
              />
              <div className="relative w-full p-6 sm:p-8">
                <p className="text-[13px] font-semibold leading-[18px] text-[#e9cd6a]">
                  {tr("Continue reading", "पढ़ना जारी रखें")}
                </p>
                <p className="mt-1.5 font-display text-[22px] font-semibold leading-[28px] sm:text-[28px] sm:leading-[34px]">
                  {tr("Chapter", "अध्याय")} {cont.chapter.number} · {chapterTitle(cont.chapter, lang)}
                </p>
                <p className="mt-1.5 text-[15px] leading-[22px] text-[rgba(246,243,236,0.82)]">
                  {tr(
                    `${cont.read} of ${cont.chapter.verses_count} verses · next, ${cont.chapter.number}.${cont.verse}`,
                    `${cont.chapter.verses_count} में से ${cont.read} श्लोक · अगला, ${cont.chapter.number}.${cont.verse}`
                  )}
                </p>
                <Link href={localize(continueHref!)} className="btn btn-primary mt-[18px] w-full sm:w-auto sm:min-w-[272px]">
                  {tr(`Continue at ${cont.chapter.number}.${cont.verse}`, `${cont.chapter.number}.${cont.verse} से जारी रखें`)}
                </Link>
              </div>
            </section>
          ) : null}

          <section className="mt-12" id="chapters" aria-labelledby="chapters-heading">
            <div className="mb-[18px] flex flex-wrap items-end justify-between gap-4">
              <h2 id="chapters-heading" className="t-section-lg">
                {t("chapters")}
                {tagFilter ? ` · ${visible.length}` : ""}
              </h2>
            </div>

            <details className="mb-5 group/filter">
              <summary className="btn-text btn inline-flex cursor-pointer list-none items-center">
                {tagFilter
                  ? `${tr("Theme", "विषय")}: ${tagOptions.find((o) => o.key === tagFilter)?.label ?? tagFilter}`
                  : tr("Filter by theme", "विषय से छाँटें")}
              </summary>
              <div className="mt-2 flex flex-wrap gap-x-2" role="group" aria-label={tr("Themes", "विषय")}>
                <button
                  type="button"
                  aria-pressed={tagFilter == null}
                  onClick={() => setTagFilter(null)}
                  className="chip-tap"
                >
                  <span className={`chip chip-sm ${tagFilter == null ? "is-selected" : ""}`}>
                    {t("chapterFilterAll")}
                  </span>
                </button>
                {tagOptions.map(({ key, label }) => (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={tagFilter === key}
                    onClick={() => setTagFilter((cur) => (cur === key ? null : key))}
                    className="chip-tap"
                  >
                    <span className={`chip chip-sm ${tagFilter === key ? "is-selected" : ""}`}>{label}</span>
                  </button>
                ))}
              </div>
            </details>

            <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {visible.map((chapter) => {
                const read = readIn.get(chapter.number) ?? 0;
                const frac = chapter.verses_count ? Math.min(1, read / chapter.verses_count) : 0;
                const done = frac >= 1;
                return (
                  <li key={chapter.number}>
                    <Link
                      href={localize(`/explore/${chapter.number}`)}
                      className="flex h-full gap-4 rounded-[20px] bg-[var(--field)] p-[18px] shadow-[inset_0_0_0_1px_var(--card-edge)] transition hover:bg-[var(--surface-hover)]"
                    >
                      <span className="relative h-10 w-10 flex-none">
                        <svg width="40" height="40" viewBox="0 0 40 40" fill="none" className="absolute inset-0" aria-hidden>
                          <circle
                            cx="20"
                            cy="20"
                            r="18"
                            fill={done ? "var(--brass-tint)" : "none"}
                            stroke="var(--line)"
                            strokeWidth="1.5"
                          />
                          {read > 0 ? (
                            <circle
                              cx="20"
                              cy="20"
                              r="18"
                              stroke="var(--brass)"
                              strokeWidth="2"
                              strokeLinecap="round"
                              strokeDasharray={`${(frac * RING).toFixed(1)} ${RING.toFixed(1)}`}
                              transform="rotate(-90 20 20)"
                            />
                          ) : null}
                        </svg>
                        <span
                          className={`absolute inset-0 flex items-center justify-center font-display text-[15px] font-semibold leading-none ${
                            read > 0 ? "text-[var(--brass-soft)]" : "text-[var(--text-soft)]"
                          }`}
                        >
                          {chapter.number}
                        </span>
                        <span className="sr-only">
                          {tr(`${read} of ${chapter.verses_count} read`, `${chapter.verses_count} में से ${read} पढ़े`)}
                        </span>
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[16px] font-semibold leading-[22px] text-[var(--text)]">
                          {chapterTitle(chapter, lang)}
                        </span>
                        <span lang="sa" className="mt-0.5 block font-devanagari text-[15px] font-medium leading-[26px] text-[var(--text-soft)]">
                          {chapter.name_sanskrit}
                        </span>
                        <span className="mt-0.5 block text-[13px] leading-[18px] text-[var(--text-muted)]">
                          {chapter.verses_count} {t("verses")}
                        </span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>

          <section className="mt-12" aria-labelledby="feel-heading">
            <h2 id="feel-heading" className="t-section-lg mb-[18px]">
              {tr("Find a verse for how you feel", "जैसा मन है, वैसा श्लोक")}
            </h2>
            <div className="flex flex-wrap gap-x-2">
              {FEELINGS.map((f) => {
                const m = moods.find((x) => x.id === f.id);
                if (!m) return null;
                return (
                  <Link key={f.id} href={localize(`/mood/${f.id}`)} className="chip-tap">
                    <span className="chip">
                      <span className="mood-dot" style={{ background: f.dot }} />
                      {hi ? m.labelHi : m.label}
                    </span>
                  </Link>
                );
              })}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
