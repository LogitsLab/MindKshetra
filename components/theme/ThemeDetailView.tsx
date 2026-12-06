"use client";

import Link from "next/link";
import { useLanguage, useLocalizedHref } from "@/components/LanguageProvider";
import {
  THEME_COPY,
  inChapterOrderLabel,
  otherLanguageLabel,
  readVerseLabel,
  verseSpanLabel,
} from "@/components/theme/copy";
import type { ThemeDetailData, ThemeLang } from "@/components/theme/types";
import { t as translate } from "@/lib/i18n/dictionary";

type Props = {
  data: ThemeDetailData;
  /** Force a language (the /hi routes). Otherwise the reader's UI language. */
  lang?: ThemeLang;
};

/**
 * One theme: what the Gita says (authored intro), its key verses, then every
 * verse carrying the tag in chapter order. The one next step is reading the
 * first key verse.
 *
 * On /hi routes the document may still be `<html lang="en">` (the reader's UI
 * language), so the global Devanagari guards keyed on html[lang="hi"] do not
 * apply: Hindi headings reset tracking and line height locally instead.
 */
export default function ThemeDetailView({ data, lang: forced }: Props) {
  const { lang: uiLang } = useLanguage();
  // Verse and mood links stay in Hindi on /hi/theme pages.
  const localize = useLocalizedHref();
  const lang: ThemeLang = forced ?? uiLang;
  const hi = lang === "hi";
  const base = forced === "hi" ? "/hi/theme" : "/theme";
  const twin = forced === "hi" ? `/theme/${data.slug}` : `/hi/theme/${data.slug}`;
  const first = data.featured[0] ?? null;
  const firstRow = data.chapters[0]?.verses[0] ?? null;
  const primary = first
    ? { id: first.id, ref: first.ref }
    : firstRow
      ? { id: firstRow.id, ref: firstRow.ref }
      : null;
  // Mirrors the html[lang="hi"] line heights in globals.css (des/D13).
  const lead = hi
    ? {
        page: "leading-[60px] tracking-normal",
        body: "leading-7",
        body2: "leading-[26px]",
        small: "leading-[22px]",
      }
    : { page: "", body: "", body2: "", small: "" };

  return (
    <div className="animate-fade pb-16 pt-6 lg:pt-10" lang={forced}>
      <nav
        aria-label={translate(lang, "breadcrumbLabel")}
        className="text-[15px] leading-5 text-[var(--text-soft)]"
      >
        <ol className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <li>
            <Link href={base} className="transition hover:text-[var(--brass-soft)]">
              {THEME_COPY.breadcrumbThemes[lang]}
            </Link>
          </li>
          <li aria-hidden className="text-[var(--text-muted)]">
            /
          </li>
          <li aria-current="page" className="text-[var(--text)]">
            {data.name[lang]}
          </li>
        </ol>
      </nav>

      <header className="mt-6 max-w-2xl">
        <p className="eyebrow text-[var(--brass-soft)]">{data.name[lang]}</p>
        <h1 className={`t-page mt-2 ${lead.page}`}>{data.heading[lang]}</h1>
        <p className={`t-caption mt-2 ${lead.small}`}>
          {verseSpanLabel(data.verseCount, data.chapters.length, lang)}
        </p>
        <p className={`t-body mt-6 text-[var(--text-soft)] ${lead.body}`}>
          {data.intro[lang]}
        </p>

        {primary ? (
          <Link
            href={localize(`/sloka/${primary.id}`)}
            className="btn btn-primary mt-7 w-full sm:w-auto sm:min-w-[272px]"
          >
            {readVerseLabel(primary.ref, lang)}
          </Link>
        ) : null}

        <div className="mt-5 flex flex-col gap-2 text-sm sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-6">
          {data.care ? (
            <Link
              href="/care"
              className="text-[var(--text-muted)] underline-offset-4 transition hover:text-[var(--brass-soft)] hover:underline"
            >
              {translate(lang, "moodCareCta")} →
            </Link>
          ) : null}
          {/* The other-language twin, for readers and for crawlers following
              hreflang pairs. Hidden once the reader's UI is already Hindi on
              the English route, where it would only repeat the page. */}
          {forced === "hi" || !hi ? (
            <Link
              href={twin}
              lang={forced === "hi" ? "en" : "hi"}
              className="text-[var(--text-muted)] underline-offset-4 transition hover:text-[var(--brass-soft)] hover:underline"
            >
              {otherLanguageLabel(forced === "hi" ? "hi" : "en")}
            </Link>
          ) : null}
        </div>
      </header>

      {data.featured.length > 0 ? (
        <section className="mt-12" aria-labelledby="theme-key-verses">
          <h2 id="theme-key-verses" className="t-section-lg">
            {THEME_COPY.keyVerses[lang]}
          </h2>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            {data.featured.map((verse) => (
              <li key={verse.id}>
                <Link
                  href={localize(`/sloka/${verse.id}`)}
                  className="card block h-full p-5 transition hover:bg-[var(--surface-hover)]"
                >
                  <p className="eyebrow text-[var(--brass-soft)]">
                    {hi ? "गीता" : "Gita"} {verse.ref}
                  </p>
                  {verse.sanskrit ? (
                    <p
                      lang="sa"
                      className="mt-3 font-devanagari text-[1.15rem] font-medium leading-[1.8] text-[var(--text)]"
                    >
                      {verse.sanskrit} …
                    </p>
                  ) : null}
                  <p className={`t-body2 mt-2 line-clamp-4 ${lead.body2}`}>
                    {verse.translation[lang]}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="mt-12" aria-labelledby="theme-all-verses">
        <h2 id="theme-all-verses" className="t-section-lg">
          {THEME_COPY.allVerses[lang]}
        </h2>
        <p className={`t-caption mt-1 ${lead.small}`}>
          {inChapterOrderLabel(data.verseCount, lang)}
        </p>
        <div className="mt-6 space-y-6">
          {data.chapters.map((group) => (
            <div key={group.chapter}>
              <h3 className={`t-label mb-2 ${lead.small}`}>{group.label[lang]}</h3>
              <ul className="list-group">
                {group.verses.map((verse) => (
                  <li key={verse.id}>
                    <Link href={localize(`/sloka/${verse.id}`)} className="row items-start">
                      <span className="w-12 flex-none pt-0.5 text-[13px] font-semibold leading-5 text-[var(--brass-soft)]">
                        {verse.ref}
                      </span>
                      <span className={`t-body2 min-w-0 ${lead.body2}`}>
                        {verse.preview[lang]}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      {data.moods.length > 0 ? (
        <section className="mt-12" aria-labelledby="theme-moods">
          <h2 id="theme-moods" className="t-section">
            {THEME_COPY.moodsTitle[lang]}
          </h2>
          <p className={`t-body2 mt-1 ${lead.body2}`}>{THEME_COPY.moodsBody[lang]}</p>
          <ul className="mt-2 flex flex-wrap gap-x-2">
            {data.moods.map((mood) => (
              <li key={mood.id}>
                <Link href={localize(`/mood/${mood.id}`)} className="chip-tap">
                  <span className="chip chip-sm">{hi ? mood.labelHi : mood.label}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <nav className="mt-12">
        <Link href={base} className="btn-text btn">
          ← {THEME_COPY.allThemes[lang]}
        </Link>
      </nav>
    </div>
  );
}
