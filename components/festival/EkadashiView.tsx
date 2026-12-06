"use client";

import Link from "next/link";
import EmptyState from "@/components/EmptyState";
import { useLanguage } from "@/components/LanguageProvider";
import type { EkadashiDay } from "@/lib/ekadashi";
import { t as translate, type AppLang } from "@/lib/i18n/dictionary";
import { localizeHref, toHindiPath } from "@/lib/i18n-routes";
import {
  ekadashiAnchor,
  ekadashiDayName,
  ekadashiMonthLine,
  ekadashiYearPath,
  EKADASHI_PATH,
  ekText,
  joinNames,
  type EkadashiCopyKey,
} from "@/components/festival/ekadashiCopy";
import {
  formatDayMonth,
  formatFestivalDate,
  formatTithiMoment,
  formatWeekday,
} from "@/components/festival/gitaJayantiCopy";

type Group = { year: number; days: readonly EkadashiDay[] };

type Props = {
  mode: "upcoming" | "year";
  /** Year pages: the year shown. */
  year?: number;
  /** Server-computed (New Delhi); null when the engine failed. */
  groups: Group[] | null;
  /** The day the card features, with its one action: read its verse. */
  featured: EkadashiDay | null;
  /** "next": the next Ekadashi. "first": the first of a year still ahead. */
  featuredKind: "next" | "first";
  /** Date of the next Ekadashi, highlighted in the list. */
  nextDate: string | null;
  /** Years that have a page (/ekadashi/[year]). */
  pageYears: readonly number[];
  /** Forces the language (the /hi routes); otherwise the reader's preference. */
  lang?: AppLang;
};

type Tx = (key: EkadashiCopyKey, vars?: Record<string, string | number>) => string;

function dayWithWeekday(dateISO: string, lang: AppLang): string {
  return `${formatWeekday(dateISO, lang)}, ${formatDayMonth(dateISO, lang)}`;
}

/** When the tithi runs, as far as the engine exposes it. */
function tithiLine(day: EkadashiDay, lang: AppLang, tx: Tx): string | null {
  const start = day.tithiStartsAt ? formatTithiMoment(day.tithiStartsAt, lang) : null;
  const end = day.tithiEndsAt ? formatTithiMoment(day.tithiEndsAt, lang) : null;
  if (day.sunrise === "none") return start ? tx("tithiFrom", { start }) : null;
  if (start && end) return tx("tithiSpan", { start, end });
  if (end) return tx("tithiUntil", { end });
  return null;
}

/** Where the sunrise rule does not settle a single day, say so plainly. */
function sunriseLine(day: EkadashiDay, lang: AppLang, tx: Tx): string | null {
  if (day.sunrise === "two" && day.secondDate) {
    return tx("twoSunrises", {
      first: dayWithWeekday(day.date, lang),
      second: dayWithWeekday(day.secondDate, lang),
    });
  }
  if (day.sunrise === "none") return tx("noSunrise");
  return null;
}

/**
 * /ekadashi, /ekadashi/[year] and their /hi twins. No tracking or uppercase
 * classes anywhere: on the /hi routes the <html> lang can still be "en" (it
 * follows the stored preference), so the html[lang="hi"] resets in
 * globals.css would not protect Devanagari here. Hindi line heights are set
 * explicitly for the same reason.
 */
export default function EkadashiView({
  mode,
  year,
  groups,
  featured,
  featuredKind,
  nextDate,
  pageYears,
  lang: forcedLang,
}: Props) {
  const { lang: preferred } = useLanguage();
  const lang: AppLang = forcedLang ?? preferred;
  const hi = lang === "hi";
  const tx: Tx = (key, vars) => ekText(lang, key, vars);
  // On /hi pages, links to pages with a Hindi twin stay in Hindi.
  const loc = (href: string) => localizeHref(href, lang);

  const lead = hi
    ? {
        h1: "leading-[50px] lg:leading-[60px]",
        section: "leading-[42px]",
        title: "leading-[32px]",
        body: "leading-[28px]",
        body2: "leading-[26px]",
        small: "leading-[22px]",
      }
    : { h1: "leading-[44px] lg:leading-[52px]", section: "", title: "", body: "", body2: "", small: "" };
  const brassLink = "text-[var(--brass-soft)] underline-offset-4 hover:underline";

  const days = groups?.flatMap((g) => g.days) ?? [];
  const title = mode === "year" && year ? tx("yearTitle", { year }) : tx("indexTitle");
  // Without computed dates there is no count to state.
  const intro =
    mode === "year" && year
      ? groups
        ? tx("yearIntro", { year, count: days.length })
        : tx("yearIntroPlain", { year })
      : tx("indexIntro");
  const englishPath = mode === "year" && year ? ekadashiYearPath(year) : EKADASHI_PATH;

  return (
    <div lang={lang} className="animate-fade pb-16 pt-6 lg:pt-10">
      {mode === "year" && year ? (
        <nav
          aria-label={translate(lang, "breadcrumbLabel")}
          className="text-[15px] leading-5 text-[var(--text-soft)]"
        >
          <ol className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <li>
              <Link href={loc(EKADASHI_PATH)} className="transition hover:text-[var(--brass-soft)]">
                {tx("breadcrumb")}
              </Link>
            </li>
            <li aria-hidden className="text-[var(--text-muted)]">
              /
            </li>
            <li aria-current="page" className="text-[var(--text)]">
              {year}
            </li>
          </ol>
        </nav>
      ) : null}

      <header className={`max-w-2xl ${mode === "year" ? "mt-6" : ""}`}>
        <p className={`t-label !text-[var(--brass-soft)] ${lead.small}`}>{tx("eyebrow")}</p>
        <h1 className={`mt-2 font-display text-[36px] font-semibold lg:text-[44px] ${lead.h1}`}>
          {title}
        </h1>
        <p className={`t-body mt-3 text-[var(--text-soft)] ${lead.body}`}>{intro}</p>
      </header>

      {featured ? (
        <section
          aria-labelledby="ek-featured"
          className="card-lamp mt-8 max-w-2xl px-6 py-7 sm:px-8"
        >
          <p className={`t-label !text-[var(--brass-soft)] ${lead.small}`}>
            {featuredKind === "first"
              ? tx("firstOfYearLabel", { year: featured.date.slice(0, 4) })
              : tx("nextLabel")}
          </p>
          <h2
            id="ek-featured"
            className={`mt-2 font-display text-[28px] font-semibold lg:text-[32px] ${
              hi ? "leading-[42px] lg:leading-[46px]" : "leading-[34px] lg:leading-[40px]"
            }`}
          >
            {ekadashiDayName(featured, lang)}
          </h2>
          <p
            className={`mt-2 font-display text-[20px] text-[var(--text)] ${
              hi ? "leading-[32px]" : "leading-[28px]"
            }`}
          >
            <time dateTime={featured.date}>{formatFestivalDate(featured.date, lang)}</time>
          </p>
          <p className={`t-caption mt-1 ${lead.small}`}>{ekadashiMonthLine(featured, lang)}</p>
          {tithiLine(featured, lang, tx) ? (
            <p className={`t-body2 mt-3 ${lead.body2}`}>{tithiLine(featured, lang, tx)}</p>
          ) : null}
          {sunriseLine(featured, lang, tx) ? (
            <p className={`t-body2 mt-1 ${lead.body2}`}>{sunriseLine(featured, lang, tx)}</p>
          ) : null}
          {(hi ? featured.noteHi : featured.noteEn) ? (
            <p className={`t-body mt-4 text-[var(--text-soft)] ${lead.body}`}>
              {hi ? featured.noteHi : featured.noteEn}
            </p>
          ) : null}
          <div className="mt-5 border-l border-[var(--line)] pl-3">
            <p className={`t-label !text-[var(--brass-soft)] ${lead.small}`}>
              {tx("verseLabel", { ref: featured.verse.ref })}
            </p>
            <p className={`t-body2 mt-1 ${lead.body2}`}>
              {hi ? featured.verse.previewHi : featured.verse.previewEn}
            </p>
          </div>
          <div className="mt-6">
            {/* h-auto + wrap: the Hindi label must never overflow a 320px phone. */}
            <Link
              href={loc(`/sloka/${featured.verse.id}`)}
              className="btn btn-primary h-auto min-h-[56px] w-full whitespace-normal py-3 text-center sm:w-auto"
            >
              {tx("ctaVerse", { name: ekadashiDayName(featured, lang) })}
            </Link>
          </div>
          {featured.gitaJayanti ? (
            <p className={`mt-4 text-[14px] ${hi ? "leading-[24px]" : "leading-[20px]"}`}>
              <Link href={loc("/gita-jayanti")} className={brassLink}>
                {tx("gitaJayantiLink")} →
              </Link>
            </p>
          ) : null}
        </section>
      ) : null}

      {groups ? (
        <p className={`t-body2 mt-6 max-w-2xl ${lead.body2}`}>
          {tx("placeNote")}{" "}
          <Link href="/panchang/calendar" className={brassLink}>
            {tx("placeLink")}
          </Link>
        </p>
      ) : (
        <div className="mt-8 max-w-2xl">
          <EmptyState title={tx("noDates")} />
          <p className={`t-body2 mt-4 ${lead.body2}`}>
            <Link href="/panchang/calendar" className={brassLink}>
              {tx("placeLink")}
            </Link>
          </p>
        </div>
      )}

      {/* A year that is already past features nothing: its one action is the next Ekadashi. */}
      {groups && !featured && mode === "year" ? (
        <div className="mt-6">
          <Link
            href={loc(EKADASHI_PATH)}
            className="btn btn-primary h-auto min-h-[56px] w-full whitespace-normal py-3 text-center sm:w-auto"
          >
            {tx("ctaUpcoming")}
          </Link>
        </div>
      ) : null}

      {groups?.map((group) => (
        <section key={group.year} aria-labelledby={`ek-${group.year}`} className="mt-12">
          <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
            <h2 id={`ek-${group.year}`} className={`t-section-lg ${lead.section}`}>
              {mode === "year" ? tx("listHeading", { year: group.year }) : group.year}
            </h2>
            {mode === "upcoming" && pageYears.includes(group.year) ? (
              <Link
                href={loc(ekadashiYearPath(group.year))}
                className={`text-[15px] ${brassLink} ${hi ? "leading-[24px]" : "leading-[22px]"}`}
              >
                {tx("yearLink", { year: group.year })} →
              </Link>
            ) : null}
          </div>
          <ol className="list-group mt-5">
            {group.days.map((day) => {
              const isNext = day.date === nextDate;
              const note = hi ? day.noteHi : day.noteEn;
              const aka = hi ? day.alsoKnownAsHi : day.alsoKnownAsEn;
              const tithi = tithiLine(day, lang, tx);
              const sunrise = sunriseLine(day, lang, tx);
              return (
                <li
                  key={day.date}
                  id={ekadashiAnchor(day)}
                  className={`grid scroll-mt-24 gap-3 px-5 py-5 sm:grid-cols-[136px_minmax(0,1fr)] sm:gap-6 sm:px-6 ${
                    isNext ? "bg-[var(--brass-tint)]" : ""
                  }`}
                >
                  <div>
                    <p
                      className={`font-display text-[22px] font-semibold text-[var(--text)] ${
                        hi ? "leading-[32px]" : "leading-[28px]"
                      }`}
                    >
                      <time dateTime={day.date}>{formatDayMonth(day.date, lang)}</time>
                    </p>
                    <p className={`t-caption mt-0.5 ${lead.small}`}>
                      {formatWeekday(day.date, lang)}
                    </p>
                    {isNext ? <p className="tag mt-2">{tx("nextTag")}</p> : null}
                    {day.sunrise === "none" ? (
                      <p className={`t-caption mt-2 ${lead.small}`}>{tx("noSunriseTag")}</p>
                    ) : null}
                  </div>
                  <div className="min-w-0">
                    <h3 className={`t-section ${lead.title}`}>{ekadashiDayName(day, lang)}</h3>
                    <p className={`t-caption mt-1 ${lead.small}`}>{ekadashiMonthLine(day, lang)}</p>
                    {aka.length > 0 ? (
                      <p className={`t-caption ${lead.small}`}>
                        {tx("alsoKnownAs", { names: joinNames(aka, lang) })}
                      </p>
                    ) : null}
                    {note ? <p className={`t-body2 mt-2 ${lead.body2}`}>{note}</p> : null}
                    {tithi ? <p className={`t-caption mt-2 ${lead.small}`}>{tithi}</p> : null}
                    {sunrise ? <p className={`t-caption mt-1 ${lead.small}`}>{sunrise}</p> : null}
                    <Link
                      href={loc(`/sloka/${day.verse.id}`)}
                      className="mt-3 block border-l border-[var(--line)] pl-3 no-underline hover:border-[var(--brass)]"
                    >
                      <span className={`t-label block !text-[var(--brass-soft)] ${lead.small}`}>
                        {tx("verseLabel", { ref: day.verse.ref })}
                      </span>
                      <span className={`t-body2 mt-1 block ${lead.body2}`}>
                        {hi ? day.verse.previewHi : day.verse.previewEn}
                      </span>
                    </Link>
                    {day.gitaJayanti ? (
                      <p className={`mt-3 text-[14px] ${hi ? "leading-[24px]" : "leading-[20px]"}`}>
                        <Link href={loc("/gita-jayanti")} className={brassLink}>
                          {tx("gitaJayantiLink")} →
                        </Link>
                      </p>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      ))}

      {mode === "year" ? (
        <p className={`mt-10 text-[15px] ${hi ? "leading-[26px]" : "leading-[22px]"}`}>
          <Link href={loc(EKADASHI_PATH)} className={brassLink}>
            {tx("upcomingLink")}
          </Link>
          {pageYears
            .filter((y) => y !== year)
            .map((y) => (
              <span key={y}>
                <span aria-hidden> · </span>
                <Link href={loc(ekadashiYearPath(y))} className={brassLink}>
                  {tx("yearLink", { year: y })}
                </Link>
              </span>
            ))}
        </p>
      ) : null}

      <p className={`t-caption mt-10 max-w-2xl ${lead.small}`}>
        {tx("method")}
        {hi ? null : (
          <>
            {" "}
            <Link
              href={toHindiPath(englishPath)}
              lang="hi"
              hrefLang="hi"
              className={brassLink}
            >
              {tx("readInHindi")}
            </Link>
          </>
        )}
      </p>
    </div>
  );
}
