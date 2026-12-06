"use client";

import Link from "next/link";
import { useLanguage } from "@/components/LanguageProvider";
import {
  THEME_COPY,
  otherLanguageLabel,
  verseCountLabel,
} from "@/components/theme/copy";
import type { ThemeIndexGroup, ThemeLang } from "@/components/theme/types";

type Props = {
  groups: ThemeIndexGroup[];
  /** Force a language (the /hi route). Otherwise the reader's UI language. */
  lang?: ThemeLang;
};

/**
 * Every theme, grouped, each with a one-line summary and its verse count.
 * The rows are the actions; there is no single primary button here.
 */
export default function ThemeIndexView({ groups, lang: forced }: Props) {
  const { lang: uiLang } = useLanguage();
  const lang: ThemeLang = forced ?? uiLang;
  const hi = lang === "hi";
  const base = forced === "hi" ? "/hi/theme" : "/theme";
  // Mirrors the html[lang="hi"] line heights in globals.css (des/D13): a
  // forced /hi page may sit under <html lang="en">.
  const lead = hi
    ? { page: "leading-[60px] tracking-normal", body: "leading-7", small: "leading-[22px]" }
    : { page: "", body: "", small: "" };

  return (
    <div className="animate-fade pb-16 pt-6 lg:pt-10" lang={forced}>
      <header className="max-w-2xl">
        <p className="eyebrow text-[var(--brass-soft)]">
          {THEME_COPY.breadcrumbThemes[lang]}
        </p>
        <h1 className={`t-page mt-2 ${lead.page}`}>{THEME_COPY.indexTitle[lang]}</h1>
        <p className={`t-body mt-3 text-[var(--text-soft)] ${lead.body}`}>
          {THEME_COPY.indexIntro[lang]}
        </p>
        {forced === "hi" || !hi ? (
          <p className="mt-4 text-sm">
            <Link
              href={forced === "hi" ? "/theme" : "/hi/theme"}
              lang={forced === "hi" ? "en" : "hi"}
              className="text-[var(--text-muted)] underline-offset-4 transition hover:text-[var(--brass-soft)] hover:underline"
            >
              {otherLanguageLabel(forced === "hi" ? "hi" : "en")}
            </Link>
          </p>
        ) : null}
      </header>

      <div className="mt-10 space-y-10">
        {groups.map((group) => (
          <section key={group.id} aria-labelledby={`theme-group-${group.id}`}>
            <h2 id={`theme-group-${group.id}`} className="t-section-lg">
              {group.name[lang]}
            </h2>
            <ul className="list-group mt-4">
              {group.themes.map((theme) => (
                <li key={theme.slug}>
                  <Link href={`${base}/${theme.slug}`} className="row">
                    <span className="min-w-0 flex-1">
                      <span className="t-head block">{theme.name[lang]}</span>
                      <span className={`t-caption mt-0.5 block ${lead.small}`}>
                        {theme.summary[lang]}
                      </span>
                    </span>
                    <span className={`t-caption flex-none ${lead.small}`}>
                      {verseCountLabel(theme.count, lang)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
