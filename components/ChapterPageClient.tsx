"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo } from "react";
import EmptyState from "@/components/EmptyState";
import ChapterListenPlayer from "@/components/ChapterListenPlayer";
import ChapterTranslationAudio from "@/components/ChapterTranslationAudio";
import { MilestoneMark } from "@/components/MilestoneMarks";
import SlokaCard from "@/components/SlokaCard";
import { useLanguage, useLocalizedHref } from "@/components/LanguageProvider";
import {
  chapterMoral,
  chapterSubtitle,
  chapterSummary,
  chapterTags,
  chapterTitle,
  type ChapterMeta,
} from "@/lib/chapters";
import {
  formatUnitRange,
  getUnitsForChapter,
  type PassageUnit,
} from "@/lib/passages";
import type { Sloka } from "@/lib/types";

type Props = {
  chapter: number;
  meta?: ChapterMeta;
  slokas: Sloka[];
  /** Completed verse ids for checkmarks (optional). */
  completedIds?: number[];
  onContinueHref?: string | null;
  onMarkUnitComplete?: (slokaIds: number[], completed: boolean) => void;
};

type UnitGroup = {
  unit: PassageUnit | null;
  slokas: Sloka[];
};

function groupByUnits(chapter: number, slokas: Sloka[]): UnitGroup[] {
  const units = getUnitsForChapter(chapter);
  if (!units.length) {
    return [{ unit: null, slokas }];
  }
  return units
    .map((unit) => ({
      unit,
      slokas: slokas.filter(
        (s) => s.verse_number >= unit.from && s.verse_number <= unit.to
      ),
    }))
    .filter((g) => g.slokas.length > 0);
}

export default function ChapterPageClient({
  chapter,
  meta,
  slokas,
  completedIds = [],
  onContinueHref = null,
  onMarkUnitComplete,
}: Props) {
  const { lang, t } = useLanguage();
  const localize = useLocalizedHref();
  const showJump = slokas.length >= 40;
  const groups = groupByUnits(chapter, slokas);
  const completedSet = new Set(completedIds);
  const doneCount = slokas.filter((s) => completedSet.has(s.id)).length;
  const verseNumbers = useMemo(
    () => slokas.map((s) => s.verse_number),
    [slokas]
  );
  const summaryText = chapterSummary(meta, lang);
  const summaryParts = summaryText
    ? summaryText.split(/\n\n+/).map((p) => p.trim()).filter(Boolean)
    : [];
  const tags = chapterTags(meta, lang);

  return (
    <div className="animate-fade">
      <Link
        href={localize("/explore")}
        className="text-sm text-[var(--text-muted)] transition hover:text-[var(--brass-soft)]"
      >
        {t("allChapters")}
      </Link>
      <header className="relative mt-4 max-w-2xl">
        <Image
          src="/ornaments/chapter.svg"
          alt=""
          width={100}
          height={100}
          className="pointer-events-none absolute -right-2 -top-4 opacity-20 sm:right-0"
        />
        <p className="eyebrow text-[var(--brass-soft)]">
          {t("chapter")} {chapter}
          {/* The romanised name ("Sankhya Yoga") is how the chapter is
              searched and cited; it appeared nowhere on the page. */}
          {meta?.name_romanized ? ` · ${meta.name_romanized}` : ""}
        </p>
        <h1 className="mt-2 font-display text-3xl font-semibold text-[var(--text)] sm:text-5xl">
          {chapterTitle(meta, lang, `${t("chapter")} ${chapter}`)}
        </h1>
        {chapterSubtitle(meta, lang) ? (
          <p className="mt-2 font-display text-xl text-[var(--text-muted)]">
            {chapterSubtitle(meta, lang)}
          </p>
        ) : null}
        {tags.length ? (
          <ul className="mt-4 flex flex-wrap gap-2" aria-label={t("chapterTags")}>
            {tags.map((tag) => (
              <li
                key={tag}
                className="border border-[var(--line)] px-2.5 py-1 text-[11px] tracking-[0.06em] text-[var(--brass-soft)]"
              >
                {tag}
              </li>
            ))}
          </ul>
        ) : null}
        {summaryParts.length ? (
          <div className="mt-4 space-y-3 text-sm font-light leading-relaxed text-[var(--text-muted)]">
            {summaryParts.map((part) => (
              <p key={part.slice(0, 48)}>{part}</p>
            ))}
          </div>
        ) : null}
        {chapterMoral(meta, lang) ? (
          <div className="mt-5 border border-[var(--line)] bg-[var(--panel)] p-4">
            <p className="eyebrow text-[var(--brass-soft)]">
              {t("chapterMoral")}
            </p>
            <p className="mt-2 font-display text-lg leading-snug text-[var(--text)]">
              {chapterMoral(meta, lang)}
            </p>
          </div>
        ) : null}
        <div className="mt-3 flex flex-wrap items-center gap-3 text-sm text-[var(--brass)]">
          <span>
            {slokas.length} {slokas.length === 1 ? t("verse") : t("verses")}
          </span>
          {slokas.length > 0 ? (
            <span className="inline-flex items-center gap-2 text-[var(--text-muted)]">
              · {doneCount}/{slokas.length} {t("progressComplete")}
              {doneCount === slokas.length ? (
                // The chapter's quiet mark (WS4) — same wheel motif as the
                // "Adhyāya n" milestone on the account panel.
                <MilestoneMark
                  motif="wheel"
                  size={16}
                  className="text-[var(--brass)] opacity-90"
                />
              ) : null}
            </span>
          ) : null}
        </div>
        {onContinueHref ? (
          <Link
            href={localize(onContinueHref)}
            className="mt-4 inline-flex min-h-11 items-center bg-[var(--brass)] px-4 py-2.5 text-sm font-medium text-[var(--on-brass)] transition hover:bg-[var(--brass-hover)]"
          >
            {t("continueReading")}
          </Link>
        ) : null}
        {verseNumbers.length > 0 ? (
          <ChapterListenPlayer
            chapter={chapter}
            verseNumbers={verseNumbers}
          />
        ) : null}
        <ChapterTranslationAudio chapter={chapter} />
      </header>

      {showJump && (
        <div className="mt-8">
          <p className="eyebrow mb-2 text-[var(--text-muted)]">
            {t("jumpToVerse")}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {slokas.map((sloka) => (
              <a
                key={sloka.id}
                href={`#verse-${sloka.verse_number}`}
                className={`inline-flex min-h-9 min-w-9 items-center justify-center border px-2 text-xs transition hover:border-[var(--brass)]/45 hover:text-[var(--brass-soft)] ${
                  completedSet.has(sloka.id)
                    ? "border-[var(--brass)]/50 text-[var(--brass-soft)]"
                    : "border-[var(--line)] text-[var(--text-muted)]"
                }`}
              >
                {sloka.verse_number}
              </a>
            ))}
          </div>
        </div>
      )}

      <div className="mt-10 space-y-12">
        {groups.length > 0 ? (
          groups.map((group) => {
            const unit = group.unit;
            const first = group.slokas[0];
            const unitDone = group.slokas.filter((s) =>
              completedSet.has(s.id)
            ).length;
            return (
              <section
                key={unit?.id ?? `loose-${first?.id}`}
                className="space-y-4"
              >
                {unit ? (
                  <header className="border-b border-[var(--hairline)] pb-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-display text-2xl text-[var(--text)]">
                        {lang === "hi" ? unit.titleHi : unit.titleEn}
                      </h2>
                      <span className="eyebrow border border-[var(--line)] px-2 py-0.5 text-[var(--brass-soft)]">
                        {unit.mode === "scene"
                          ? t("unitBadgeScene")
                          : t("unitBadgeTeaching")}
                      </span>
                      <span className="text-xs tracking-[0.08em] text-[var(--text-muted)]">
                        {formatUnitRange(unit)}
                      </span>
                      <span className="text-xs text-[var(--text-muted)]">
                        · {unitDone}/{group.slokas.length}
                      </span>
                    </div>
                    <p className="mt-2 max-w-2xl text-sm font-light leading-relaxed text-[var(--text-muted)]">
                      {lang === "hi" ? unit.themeHi : unit.themeEn}
                    </p>
                    {first ? (
                      <Link
                        href={localize(`/sloka/${first.id}#reflection`)}
                        className="mt-3 inline-flex text-sm text-[var(--brass-soft)] transition hover:text-[var(--brass)]"
                      >
                        {t("readUnitReflection")} →
                      </Link>
                    ) : null}
                    {onMarkUnitComplete && group.slokas.length > 1 ? (
                      <button
                        type="button"
                        onClick={() =>
                          onMarkUnitComplete(
                            group.slokas.map((s) => s.id),
                            unitDone < group.slokas.length
                          )
                        }
                        className="ml-4 mt-3 inline-flex text-xs text-[var(--text-muted)] transition hover:text-[var(--brass-soft)]"
                      >
                        {unitDone === group.slokas.length
                          ? t("markIncomplete")
                          : t("markUnitComplete")}
                      </button>
                    ) : null}
                  </header>
                ) : null}
                <div className="grid gap-3">
                  {group.slokas.map((sloka) => (
                    <div
                      key={sloka.id}
                      id={`verse-${sloka.verse_number}`}
                      className="scroll-mt-28"
                    >
                      <SlokaCard
                        sloka={sloka}
                        showChapter={false}
                        completed={completedSet.has(sloka.id)}
                      />
                    </div>
                  ))}
                </div>
              </section>
            );
          })
        ) : (
          <EmptyState title={t("noSearchResults")} />
        )}
      </div>
    </div>
  );
}
