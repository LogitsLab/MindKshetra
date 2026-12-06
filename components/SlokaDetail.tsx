"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect } from "react";
import CompleteVerseButton from "@/components/CompleteVerseButton";
import FavoriteButton from "@/components/FavoriteButton";
import JournalBox from "@/components/JournalBox";
import { Icon } from "@/components/Icon";
import VerseReflections from "@/components/VerseReflections";
import ShareButton from "@/components/ShareButton";
import SpeakButton from "@/components/SpeakButton";
import VerseStory from "@/components/VerseStory";
import { useLanguage, useLocalizedHref } from "@/components/LanguageProvider";
import { useProgress } from "@/components/ProgressProvider";
import { chapterSummary, chapterTags, type ChapterMeta } from "@/lib/chapters";
import { bhashyaCompareFor } from "@/lib/bhashya-compare";
import { plainWordsFor } from "@/lib/plain-words";
import type { VerseCredits } from "@/lib/commentary-sources";
import type { Sloka } from "@/lib/types";
import { askAboutVersePrompt, formatVerseRef, truncatePreview } from "@/lib/sloka-utils";
import type {
  MoodLink,
  RelatedVersePreview,
  TeachingPassage,
} from "@/lib/sloka-utils";
import {
  cleanCommentary,
  hasCommentary,
  splitVerseLines,
} from "@/lib/verseDisplay";

type Props = {
  sloka: Sloka;
  chapterMeta?: ChapterMeta;
  prev?: Sloka | null;
  next?: Sloka | null;
  passage?: TeachingPassage | null;
  related?: RelatedVersePreview[];
  popularName?: string;
  credits?: VerseCredits;
  moodLinks?: MoodLink[];
  /** "h2" where the page already has its own H1 (verse of the day). */
  headingLevel?: "h1" | "h2";
};

export default function SlokaDetail({
  sloka,
  chapterMeta,
  prev = null,
  next = null,
  passage = null,
  related = [],
  popularName,
  credits,
  moodLinks = [],
  headingLevel = "h1",
}: Props) {
  const { lang, t } = useLanguage();
  const localize = useLocalizedHref();
  const { recordOpen, markManyComplete, isComplete } = useProgress();

  useEffect(() => {
    void recordOpen(sloka.id, sloka.chapter);
  }, [sloka.id, sloka.chapter, recordOpen]);

  const sanskritLines = splitVerseLines(sloka.sanskrit_devanagari);
  const iastLines = splitVerseLines(sloka.transliteration_iast);
  const wordEntries = sloka.word_meanings
    ? Object.entries(sloka.word_meanings)
    : [];

  const translation =
    lang === "hi" ? sloka.hindi_translation : sloka.english_translation;
  // Both translations ship in the HTML. The language toggle is client state
  // and the server renders English, so the Hindi translation — complete for
  // all 701 verses — existed only inside the hydration payload, where search
  // engines do not read it.
  const otherTranslation =
    lang === "hi" ? sloka.english_translation : sloka.hindi_translation;
  const Heading = headingLevel;

  const preferredMeaning =
    lang === "hi" ? sloka.hindi_meaning : sloka.english_meaning;
  const commentaryCredit = credits
    ? lang === "hi"
      ? credits.hindiCommentary
      : credits.englishCommentary
    : lang === "hi"
      ? t("commentarySourceHi")
      : t("commentarySourceEn");
  const commentary = hasCommentary(preferredMeaning)
    ? cleanCommentary(preferredMeaning!)
    : "";
  const otherLangHasCommentary = hasCommentary(
    lang === "hi" ? sloka.english_meaning : sloka.hindi_meaning
  );

  const chapterTitle =
    lang === "hi" ? chapterMeta?.name_sanskrit : chapterMeta?.name;
  const verseCount = chapterMeta?.verses_count;
  const chapterTagList = chapterTags(chapterMeta, lang);
  const chapterLead =
    chapterSummary(chapterMeta, lang)
      .split(/\n\n+/)
      .map((p) => p.trim())
      .filter(Boolean)[0] ?? "";
  const plain = plainWordsFor(sloka.chapter, sloka.verse_number, lang);
  const compareVoices = bhashyaCompareFor(
    sloka.chapter,
    sloka.verse_number,
    lang === "hi" ? "hi" : "en"
  );
  const unitIds = passage?.verses.map((v) => v.id) ?? [];
  const unitAllDone =
    unitIds.length > 0 && unitIds.every((id) => isComplete(id));

  const progressLabel = verseCount
    ? t("verseOfChapter")
        .replace("{n}", String(sloka.verse_number))
        .replace("{total}", String(verseCount))
    : null;

  return (
    <article className="animate-fade">
      <header className="pb-8">
        {/* Visible breadcrumb, matching the BreadcrumbList in the page's
            JSON-LD (design v3: Gita / Chapter / verse). */}
        <nav aria-label={t("breadcrumbLabel")} className="text-[15px] leading-5 text-[var(--text-soft)]">
          <ol className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <li>
              <Link href={localize("/explore")} className="transition hover:text-[var(--brass-soft)]">
                {lang === "hi" ? <span className="font-devanagari">गीता</span> : "Gita"}
              </Link>
            </li>
            <li aria-hidden className="text-[var(--text-muted)]">/</li>
            <li>
              <Link href={localize(`/explore/${sloka.chapter}`)} className="transition hover:text-[var(--brass-soft)]">
                {t("chapter")} {sloka.chapter}
              </Link>
            </li>
            <li aria-hidden className="text-[var(--text-muted)]">/</li>
            <li aria-current="page" className="text-[var(--text)]">{formatVerseRef(sloka)}</li>
          </ol>
        </nav>

        {/* The H1 still names the verse the way it is searched ("Bhagavad
            Gita 2.47 · Karmanye Vadhikaraste"); the design shows "Verse 2.47",
            so the rest is there for readers of the page outline only. */}
        <Heading className="t-page mt-6">
          <span className="sr-only">{lang === "hi" ? "भगवद्गीता " : "Bhagavad Gita "}</span>
          <span aria-hidden>{lang === "hi" ? "श्लोक" : "Verse"} </span>
          {formatVerseRef(sloka)}
          {popularName ? <span className="sr-only"> · {popularName}</span> : null}
        </Heading>
        {progressLabel ? (
          <p className="t-caption mt-1.5">
            {chapterTitle ? `${chapterTitle} · ` : ""}
            {progressLabel}
          </p>
        ) : null}

        <div className="mx-auto mt-10 max-w-3xl text-center">
          <p
            lang="sa"
            className="font-devanagari text-[1.5rem] font-medium leading-[1.75] text-[var(--text)] sm:text-[1.75rem]"
          >
            {sanskritLines.map((line, i) => (
              <span key={i} className="block">
                {line}
                {i < sanskritLines.length - 1 ? "।" : " ॥"}
              </span>
            ))}
          </p>
        </div>

        <div className="mx-auto mt-4 max-w-2xl space-y-0.5 text-center font-display text-[15px] leading-[22px] text-[var(--text-soft)]">
          {iastLines.map((line, i) => (
            <p key={i}>{line}</p>
          ))}
        </div>

        <p className="mx-auto mt-6 max-w-2xl text-center font-display text-[19px] font-semibold leading-[28px] text-[var(--text)]">
          {translation}
        </p>

        <div className="mt-7 flex flex-col items-center gap-2">
          <SpeakButton
            text={sloka.sanskrit_devanagari}
            lang={lang === "hi" ? "hi" : "en"}
            chapter={sloka.chapter}
            verseNumber={sloka.verse_number}
            recitationOnly
            listenLabel={t("verseListen")}
            stopLabel={t("verseStop")}
            unsupportedLabel={t("ttsUnsupported")}
            className="btn btn-tint !min-h-[48px] !px-6"
          />
          <p className="text-[11px] tracking-[0.14em] text-[var(--text-muted)]">
            {t("verseRecitationCredit")}
          </p>
        </div>

        <nav
          className="mt-5 flex flex-wrap items-center justify-center gap-x-3 gap-y-2 text-sm"
          aria-label={t("verseTools")}
        >
          <CompleteVerseButton slokaId={sloka.id} quiet />
          <span className="select-none text-[var(--text-muted)]/35" aria-hidden>
            ·
          </span>
          <FavoriteButton slokaId={sloka.id} quiet />
          <span className="select-none text-[var(--text-muted)]/35" aria-hidden>
            ·
          </span>
          <ShareButton
            title={`MindKshetra ${formatVerseRef(sloka)}`}
            text={translation}
            url={`${typeof window !== "undefined" ? window.location.origin : ""}${localize(`/sloka/${sloka.id}`)}`}
            imageUrl={`/api/og/verse/${sloka.id}`}
            storiesImageUrl={`/api/og/verse/${sloka.id}?format=stories`}
            slokaId={sloka.id}
            surface="verse"
            shareLabel={t("verseShare")}
            imageLabel={t("shareLinkCard")}
            storiesLabel={t("shareStoriesCard")}
            quiet
          />
        </nav>

      </header>

      {chapterMeta && (chapterTagList.length > 0 || chapterLead) ? (
        <aside className="card mt-2 p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="eyebrow text-[var(--brass-soft)]">
              {t("chapterAboutVerse")}
            </p>
            <Link
              href={localize(`/explore/${sloka.chapter}`)}
              className="text-xs text-[var(--brass-soft)] underline-offset-2 hover:underline"
            >
              {t("chapter")} {sloka.chapter}
              {chapterTitle ? ` · ${chapterTitle}` : ""} →
            </Link>
          </div>
          {chapterTagList.length ? (
            <ul className="mt-3 flex flex-wrap gap-1.5">
              {chapterTagList.map((tag) => (
                <li
                  key={tag}
                  className="border border-[var(--line)] px-2 py-0.5 text-[10px] tracking-[0.06em] text-[var(--brass-soft)]"
                >
                  {tag}
                </li>
              ))}
            </ul>
          ) : null}
          {chapterLead ? (
            <p className="mt-3 text-sm font-light leading-relaxed text-[var(--text-muted)]">
              {chapterLead}
            </p>
          ) : null}
        </aside>
      ) : null}

      <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:gap-3">
        <a
          href="#reflection"
          className="btn btn-secondary flex-1 lg:hidden"
        >
          {t("readReflection")}
        </a>
        <Link
          // A tool action, not a document: one prompt URL per verse would
          // otherwise be 701 crawlable copies of the same chat shell.
          rel="nofollow"
          href={`/madhav?prompt=${encodeURIComponent(
            askAboutVersePrompt(formatVerseRef(sloka), lang === "hi" ? "hi" : "en")
          )}`}
          className="btn btn-secondary flex-1 xl:hidden"
        >
          {t("askMadhavVerse")}
        </Link>
      </div>

      {passage ? (
        <p className="mt-4 rounded-[16px] bg-[var(--brass-tint)] px-4 py-2.5 text-[13px] leading-[18px] text-[var(--brass-soft)]">
          <span className="font-medium text-[var(--text)]">
            {lang === "hi" ? passage.titleHi : passage.titleEn}
          </span>
          <span className="text-[var(--text-muted)]"> · {passage.label}</span>
          <span className="text-[var(--text-muted)]">
            {" "}
            ·{" "}
            {passage.mode === "scene"
              ? t("unitBadgeScene")
              : t("unitBadgeTeaching")}
          </span>
        </p>
      ) : null}

      <div className="mt-8 grid gap-6">
        <section className="card min-w-0 space-y-7 p-5 sm:p-7">
          {/* Primary reading: translation first */}
          <div>
            {/* The translation itself sits under the Sanskrit (design v3). */}
            {plain ? (
              <div className="border-l-2 border-[var(--brass-outline)] pl-3">
                <h3 className="eyebrow mb-2 text-[var(--brass-soft)]">
                  {t("versePlainWords")}
                </h3>
                <p className="text-[15px] font-light leading-relaxed text-[var(--text-soft)]">
                  {plain}
                </p>
              </div>
            ) : null}
            {otherTranslation ? (
              <div className="mt-5">
                <h3 className="eyebrow mb-2 text-[var(--text-muted)]">
                  {t("otherTranslation")}
                </h3>
                <p
                  lang={lang === "hi" ? "en" : "hi"}
                  className={`text-[15px] font-light leading-relaxed text-[var(--text-soft)] ${
                    lang === "hi" ? "" : "font-devanagari"
                  }`}
                >
                  {otherTranslation}
                </p>
              </div>
            ) : null}
          </div>

          <div className="h-px bg-[var(--line)]" />

          <div>
            <h2 className="eyebrow mb-3 text-[var(--brass-soft)]">
              {t("meaning")}
            </h2>
            {commentary ? (
              <>
                <div className="space-y-4 text-[15px] font-light leading-[1.8] text-[var(--text-muted)]">
                  {commentary.split(/\n\n+/).map((para, i) => (
                    <p key={i} className="whitespace-pre-wrap">
                      {para.trim()}
                    </p>
                  ))}
                </div>
                <p className="mt-4 text-xs tracking-[0.12em] text-[var(--text-muted)]/70">
                  {commentaryCredit}
                </p>
              </>
            ) : (
              <div className="space-y-2 text-sm font-light text-[var(--text-muted)]/80">
                <p>{t("commentaryUnavailable")}</p>
                {otherLangHasCommentary ? (
                  <p className="text-xs tracking-[0.04em] text-[var(--text-muted)]/70">
                    {lang === "en"
                      ? t("commentaryTryHi")
                      : t("commentaryTryEn")}
                  </p>
                ) : null}
              </div>
            )}
            {compareVoices ? (
              <div className="mt-8">
                <h3 className="eyebrow mb-3 text-[var(--brass-soft)]">
                  {t("bhashyaCompare")}
                </h3>
                <p className="mb-4 text-xs font-light text-[var(--text-muted)]/80">
                  {t("bhashyaCompareNote")}
                </p>
                <div className="grid gap-4 sm:grid-cols-2">
                  {compareVoices.map((voice) => (
                    <div
                      key={voice.id}
                      className="border border-[var(--line)] px-4 py-3"
                    >
                      <p className="text-xs tracking-[0.14em] text-[var(--brass-soft)]">
                        {voice.label}
                      </p>
                      <p className="mt-2 text-[14px] font-light leading-relaxed text-[var(--text-muted)]">
                        {voice.text}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </div>

          {/* Secondary study material */}
          {passage && passage.verses.length > 0 && (
            <>
              <div className="h-px bg-[var(--line)]" />
              <details className="group" open={passage.verses.length > 1}>
                <summary className="eyebrow cursor-pointer list-none text-[var(--brass-soft)] marker:content-none [&::-webkit-details-marker]:hidden">
                  <span className="inline-flex items-center gap-2">
                    {lang === "hi" ? passage.titleHi : passage.titleEn}
                    <span className="text-[var(--text-muted)]">
                      · {passage.label}
                    </span>
                    <span className="text-[var(--text-muted)] transition group-open:rotate-90">
                      →
                    </span>
                  </span>
                </summary>
                <p className="mt-3 text-sm text-[var(--text-muted)]">
                  {t("passageHint")}
                </p>
                {unitIds.length > 1 ? (
                  <button
                    type="button"
                    onClick={() =>
                      void markManyComplete(unitIds, !unitAllDone)
                    }
                    className="mt-3 text-xs text-[var(--brass-soft)] transition hover:text-[var(--brass)]"
                  >
                    {unitAllDone
                      ? t("markIncomplete")
                      : t("markUnitComplete")}
                  </button>
                ) : null}
                <ul className="mt-4 space-y-3">
                  {passage.verses.map((v) => {
                    const isFocus = v.id === sloka.id;
                    const line =
                      lang === "hi"
                        ? v.hindi_translation
                        : v.english_translation;
                    return (
                      <li key={v.id}>
                        {isFocus ? (
                          <p className="border-l-2 border-[var(--brass)] pl-3">
                            <span className="font-display text-sm text-[var(--brass)]">
                              {formatVerseRef(v)}
                            </span>
                            <span className="mt-1 block text-[15px] leading-relaxed text-[var(--text)]">
                              {truncatePreview(line)}
                            </span>
                          </p>
                        ) : (
                          <Link
                            href={localize(`/sloka/${v.id}`)}
                            className="block border-l-2 border-transparent pl-3 transition hover:border-[var(--brass)]/40"
                          >
                            <span className="font-display text-sm text-[var(--text-muted)]">
                              {formatVerseRef(v)}
                            </span>
                            {/* Previews, not full translations: printing every
                                verse of the unit on every verse page made
                                neighbouring pages 70–88% identical. */}
                            <span className="mt-1 block text-[15px] font-light leading-relaxed text-[var(--text-muted)]">
                              {truncatePreview(line)}
                            </span>
                          </Link>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </details>
            </>
          )}

          {wordEntries.length > 0 && (
            <>
              <div className="h-px bg-[var(--line)]" />
              <details className="group">
                <summary className="eyebrow cursor-pointer list-none text-[var(--text-muted)] marker:content-none [&::-webkit-details-marker]:hidden">
                  <span className="inline-flex items-center gap-2">
                    {t("wordMeanings")}
                    <span className="text-[var(--text-muted)]/70 transition group-open:rotate-90">
                      →
                    </span>
                  </span>
                </summary>
                <dl className="mt-4 grid gap-x-4 gap-y-3 sm:grid-cols-2">
                  {wordEntries.map(([word, meaning]) => (
                    <div
                      key={word}
                      className="border-l border-[var(--line)] pl-3"
                    >
                      <dt className="font-display text-sm text-[var(--brass-soft)]">
                        {word}
                      </dt>
                      <dd className="mt-0.5 text-sm font-light leading-snug text-[var(--text-muted)]">
                        {meaning}
                      </dd>
                    </div>
                  ))}
                </dl>
              </details>
            </>
          )}

          {moodLinks.length > 0 && (
            <>
              <div className="h-px bg-[var(--line)]" />
              <div>
                <h2 className="eyebrow mb-3 text-[var(--text-muted)]">
                  {t("verseMoodLinks")}
                </h2>
                <ul className="flex flex-wrap gap-2">
                  {moodLinks.map((mood) => (
                    <li key={mood.id}>
                      <Link
                        href={localize(`/mood/${mood.id}`)}
                        className="inline-block border border-[var(--brass)]/35 px-2.5 py-1 text-xs text-[var(--brass-soft)] transition hover:border-[var(--brass)] hover:text-[var(--text)]"
                      >
                        {lang === "hi" ? mood.labelHi : mood.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            </>
          )}

          {sloka.tags.length > 0 && (
            <>
              <div className="h-px bg-[var(--line)]" />
              <div>
                <h2 className="eyebrow mb-3 text-[var(--text-muted)]">
                  {t("themes")}
                </h2>
                <ul className="flex flex-wrap gap-2">
                  {sloka.tags.map((tag) => {
                    const label = tag.replace(/_/g, " ");
                    return (
                      <li key={tag}>
                        <Link
                          href={localize(`/theme/${tag.replace(/_/g, "-")}`)}
                          className="inline-block border border-[var(--line)] px-2.5 py-1 text-xs text-[var(--text-muted)] transition hover:border-[var(--brass)]/45 hover:text-[var(--brass-soft)]"
                        >
                          {label}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </>
          )}
        </section>

        <aside
          id="reflection"
          className="min-w-0 scroll-mt-24"
        >
          <div className="card h-full overflow-hidden">
            <VerseStory
              slokaId={sloka.id}
              passageLabel={passage?.label}
              initialMode={passage?.mode}
              initialTitleEn={passage?.titleEn}
              initialTitleHi={passage?.titleHi}
            />
          </div>
        </aside>
      </div>

      {related.length > 0 ? (
        <section className="mt-10">
          <h2 className="t-section">{t("relatedVerses")}</h2>
          <ul className="mt-3 flex flex-wrap gap-x-2">
            {related.map((r) => (
              <li key={r.id}>
                <Link
                  href={localize(`/sloka/${r.id}`)}
                  className="chip-tap"
                  title={lang === "hi" ? r.previewHi : r.previewEn}
                >
                  <span className="chip chip-sm font-semibold">
                    {lang === "hi" ? "गीता" : "Gita"} {r.chapter}.{r.verse_number}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <JournalBox slokaId={sloka.id} />
      <VerseReflections slokaId={sloka.id} />

      {/* Reading nav (design v3): Madhav, back, and the one next step. */}
      <nav className="mt-10 flex items-center gap-3" aria-label={t("verseTools")}>
        <Link
          href={`/madhav?new=1&sloka=${sloka.id}`}
          rel="nofollow"
          aria-label={lang === "hi" ? "इस श्लोक के बारे में माधव से पूछें" : "Ask Madhav about this verse"}
          className="flex-none rounded-full shadow-[0_0_0_2px_var(--brass)]"
        >
          <Image src="/brand/madhav.jpg" alt="" width={56} height={56} className="h-14 w-14 rounded-full object-cover" />
        </Link>
        {prev ? (
          <Link
            href={localize(`/sloka/${prev.id}`)}
            aria-label={`${lang === "hi" ? "पिछला" : "Previous"} · ${formatVerseRef(prev)}`}
            className="flex h-14 w-14 flex-none items-center justify-center rounded-full border border-[var(--line)] text-[var(--text)] transition hover:bg-[var(--surface-hover)]"
          >
            <Icon name="chevronLeft" size={20} />
          </Link>
        ) : null}
        {next ? (
          <Link href={localize(`/sloka/${next.id}`)} className="btn btn-primary flex-1 sm:max-w-[342px]">
            {lang === "hi" ? "अगला" : "Next"} · {formatVerseRef(next)}
          </Link>
        ) : (
          <Link href={localize("/explore")} className="btn btn-primary flex-1 sm:max-w-[342px]">
            {lang === "hi" ? "सभी अध्याय" : "All chapters"}
          </Link>
        )}
      </nav>
    </article>
  );
}
