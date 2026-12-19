"use client";

import Image from "next/image";
import Link from "next/link";
import { useLanguage } from "@/components/LanguageProvider";
import type { GitaJayantiDate, ReadingPlanDay } from "@/lib/gita-jayanti";
import type { AppLang } from "@/lib/i18n/dictionary";
import { localizeHref } from "@/lib/i18n-routes";
import {
  formatFestivalDate,
  formatTithiMoment,
  gjText,
} from "@/components/festival/gitaJayantiCopy";

type Props = {
  /** Server-computed (New Delhi); null when neither engine nor record has one ahead. */
  date: GitaJayantiDate | null;
  plan: ReadingPlanDay[];
  /**
   * Forces the language (the /hi route). Without it the page follows the
   * reader's language preference, so Hindi readers on /gita-jayanti still
   * read Hindi.
   */
  lang?: AppLang;
};

/**
 * /gita-jayanti and /hi/gita-jayanti. No tracking or uppercase classes
 * anywhere: on the /hi route the <html> lang can still be "en" (it follows
 * the stored preference), so the html[lang="hi"] reset in globals.css would
 * not protect Devanagari here. Hindi line heights are set explicitly for the
 * same reason.
 */
export default function GitaJayantiView({ date, plan, lang: forcedLang }: Props) {
  const { lang: preferred } = useLanguage();
  const lang: AppLang = forcedLang ?? preferred;
  const hi = lang === "hi";
  const tx = (key: Parameters<typeof gjText>[1], vars?: Record<string, string | number>) =>
    gjText(lang, key, vars);

  const title = date ? tx("titleWithYear", { year: date.year }) : tx("title");
  const tithiLine =
    date?.tithiEndsAt && date.tithiStartsAt
      ? tx("tithiSpan", {
          start: formatTithiMoment(date.tithiStartsAt, lang),
          end: formatTithiMoment(date.tithiEndsAt, lang),
        })
      : date?.tithiEndsAt
        ? tx("tithiUntil", { end: formatTithiMoment(date.tithiEndsAt, lang) })
        : null;

  const body = hi ? "leading-[28px]" : "";
  const label = hi ? "leading-[22px]" : "";
  const brassLink =
    "text-[var(--brass-soft)] underline-offset-4 hover:underline";
  // On /hi/gita-jayanti, links to pages that have a Hindi twin stay in Hindi.
  const loc = (href: string) => localizeHref(href, lang);

  return (
    <div lang={lang} className="animate-fade pb-16 pt-6 lg:pt-10">
      {/* Hero: the painting stays dark in both themes, so the words on it
          keep the night inks (--on-media), as on Home. */}
      <section
        aria-labelledby="gj-title"
        className="page-hero-full relative overflow-hidden bg-[#0c1418] text-[var(--on-media)]"
      >
        <Image
          src="/images/web/krishna-kurukshetra-5x4.jpg"
          alt=""
          fill
          priority
          sizes="(min-width: 1248px) 1200px, 100vw"
          className="object-cover object-[70%_30%]"
        />
        <span aria-hidden className="landing-veil absolute inset-0" />
        {/* Full-bleed: the left inset tracks the page container so the hero
            title lands on the same grid as everything below it. */}
        <div className="relative max-w-[620px] px-6 pb-8 pt-[240px] sm:px-10 sm:pb-10 lg:py-16 lg:pl-[max(2.5rem,calc((100vw-1200px)/2))]">
          <p className={`t-label !text-[var(--on-painting-brass)] ${label}`}>
            {tx("eyebrow")}
          </p>
          <h1
            id="gj-title"
            className={`mt-2 font-display text-[36px] font-semibold lg:text-[48px] ${
              hi ? "leading-[48px] lg:leading-[62px]" : "leading-[44px] lg:leading-[56px]"
            }`}
          >
            {title}
          </h1>
          {date ? (
            <p
              className={`mt-3 font-display text-[22px] text-[var(--on-media)] lg:text-[26px] ${
                hi ? "leading-[36px] lg:leading-[40px]" : "leading-[30px] lg:leading-[34px]"
              }`}
            >
              <time dateTime={date.date}>{formatFestivalDate(date.date, lang)}</time>
            </p>
          ) : (
            <p className={`mt-3 text-[16px] text-[var(--on-media-muted)] ${body}`}>
              {tx("noDate")}
            </p>
          )}
          {tithiLine ? (
            <p className={`mt-2 text-[15px] text-[var(--on-media-muted)] ${hi ? "leading-[26px]" : "leading-[22px]"}`}>
              {tithiLine}
            </p>
          ) : null}
          <p
            className={`mt-4 text-[16px] text-[var(--on-media-muted)] lg:text-[17px] ${
              hi ? "leading-[29px]" : "leading-[26px]"
            }`}
          >
            {tx("heroIntro")}
          </p>
          <div className="mt-7">
            {/* h-auto + wrap: the Hindi label must never overflow a 320px phone. */}
            <Link
              href={loc("/explore/1")}
              className="btn btn-primary h-auto min-h-[56px] w-full whitespace-normal py-3 text-center sm:w-auto"
            >
              {tx("ctaStart")}
            </Link>
          </div>
          <p className={`mt-5 text-[14px] text-[var(--on-media-muted)] ${hi ? "leading-[24px]" : "leading-[20px]"}`}>
            <Link href={loc("/verse-of-the-day")} className="text-[var(--on-painting-brass)] underline-offset-4 hover:underline">
              {tx("linkVotd")}
            </Link>
            <span aria-hidden> · </span>
            <Link href={loc("/panchang")} className="text-[var(--on-painting-brass)] underline-offset-4 hover:underline">
              {tx("linkPanchang")}
            </Link>
          </p>
        </div>
      </section>

      <p className={`t-body2 mt-5 max-w-2xl ${hi ? "leading-[26px]" : ""}`}>
        {tx("placeNote")}{" "}
        <Link href="/panchang/calendar" className={brassLink}>
          {tx("placeLink")}
        </Link>
      </p>

      <section aria-labelledby="gj-about" className="mt-14 max-w-2xl">
        <h2 id="gj-about" className={`t-section-lg ${hi ? "leading-[42px]" : ""}`}>
          {tx("aboutTitle")}
        </h2>
        <p className={`t-body mt-3 text-[var(--text-soft)] ${body}`}>{tx("aboutBody")}</p>
        <h3 className={`t-section mt-8 ${hi ? "leading-[32px]" : ""}`}>{tx("twoTitle")}</h3>
        <p className={`t-body mt-2 text-[var(--text-soft)] ${body}`}>{tx("twoBody")}</p>
      </section>

      <section id="plan" aria-labelledby="gj-plan" className="mt-14">
        <h2 id="gj-plan" className={`t-section-lg ${hi ? "leading-[42px]" : ""}`}>
          {tx("planTitle")}
        </h2>
        <p className={`t-body2 mt-2 max-w-2xl ${hi ? "leading-[26px]" : ""}`}>{tx("planIntro")}</p>

        <ol className="list-group mt-6">
          {plan.map((d) => {
            const chapterName = hi ? d.nameSanskrit : d.nameRomanized;
            const preview = hi ? d.keyVerse.previewHi : d.keyVerse.previewEn;
            return (
              <li
                key={d.day}
                className="grid gap-2 px-5 py-5 sm:grid-cols-[96px_minmax(0,1fr)] sm:gap-6 sm:px-6"
              >
                <p className={`t-label !text-[var(--brass-soft)] sm:pt-1 ${label}`}>
                  {tx("day", { n: d.day })}
                </p>
                <div className="min-w-0">
                  <h3 className={`t-title ${hi ? "leading-[34px]" : ""}`}>
                    <Link
                      href={loc(`/explore/${d.chapter}`)}
                      className="text-[var(--text)] no-underline hover:text-[var(--brass-soft)]"
                    >
                      {tx("chapter", { n: d.chapter })} · {chapterName}
                    </Link>
                  </h3>
                  <p className={`t-caption mt-1 ${hi ? "leading-[22px]" : ""}`}>
                    {hi ? d.nameHi : d.nameEn}
                    {hi ? null : (
                      <>
                        {" · "}
                        <span lang="sa" className="font-devanagari">
                          {d.nameSanskrit}
                        </span>
                      </>
                    )}
                    {" · "}
                    {tx("verses", { n: d.versesCount })}
                  </p>
                  <Link
                    href={loc(`/sloka/${d.keyVerse.id}`)}
                    className="mt-3 block border-l border-[var(--line)] pl-3 no-underline hover:border-[var(--brass)]"
                  >
                    <span className={`t-label block !text-[var(--brass-soft)] ${label}`}>
                      {tx("keyVerse", { ref: d.keyVerse.ref })}
                      {/* The popular names are romanised; Hindi readers get the ref alone. */}
                      {d.keyVerse.popularName && !hi ? (
                        <span lang="sa-Latn"> · {d.keyVerse.popularName}</span>
                      ) : null}
                    </span>
                    <span className={`t-body2 mt-1 block ${hi ? "leading-[26px]" : ""}`}>
                      {preview}
                    </span>
                  </Link>
                </div>
              </li>
            );
          })}
        </ol>
      </section>

      <p className={`t-caption mt-10 max-w-2xl ${hi ? "leading-[22px]" : ""}`}>
        {tx("method")}
        {hi ? null : (
          <>
            {" "}
            <Link href="/hi/gita-jayanti" lang="hi" hrefLang="hi" className={brassLink}>
              {tx("readInHindi")}
            </Link>
          </>
        )}
      </p>
    </div>
  );
}
