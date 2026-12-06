import "server-only";
import type { Metadata } from "next";
import JsonLd from "@/components/JsonLd";
import EkadashiView from "@/components/festival/EkadashiView";
import {
  EKADASHI_PATH,
  ekadashiYearPath,
  ekText,
} from "@/components/festival/ekadashiCopy";
import {
  ekadashiGraph,
  ekadashiIndexDescription,
  ekadashiIndexMetadata,
  ekadashiIndexTitle,
  ekadashiYearDescription,
  ekadashiYearMetadata,
  ekadashiYearTitle,
} from "@/components/festival/ekadashiSeo";
import { ekadashiPageYears, ekadashiYear, upcomingEkadashis } from "@/lib/ekadashi";
import type { AppLang } from "@/lib/i18n/dictionary";

/**
 * Shared by /ekadashi, /ekadashi/[year] and their Hindi twins under
 * /hi/ekadashi. The route files stay thin because segment config (revalidate,
 * dynamicParams) has to be declared in each page file itself.
 *
 * Dates are computed at render time from the ephemeris (next.config.mjs
 * traces ./ephemeris for all four routes). Computed years are cached per
 * server instance, so metadata and page share one computation.
 */

/**
 * This year, the next and the one after, as of the build. Pages link only
 * this year and the next, but on 1 January the "next" year moves on while
 * the prerendered set (dynamicParams = false) does not; building one more
 * year keeps that link from 404ing until the next deploy.
 */
export function ekadashiStaticParams(now: Date = new Date()): { year: string }[] {
  const [year] = ekadashiPageYears(now);
  return [year, year + 1, year + 2].map((y) => ({ year: String(y) }));
}

/** "2027" → 2027; anything else → null (the page 404s). */
export function parseEkadashiYear(param: string): number | null {
  return /^\d{4}$/.test(param) ? Number(param) : null;
}

/** The English route follows the reader's preference; /hi forces Hindi. */
function forced(lang: AppLang): AppLang | undefined {
  return lang === "hi" ? "hi" : undefined;
}

// ── /ekadashi ────────────────────────────────────────────────────────────

export function ekadashiIndexMeta(lang: AppLang): Metadata {
  return ekadashiIndexMetadata(lang, ekadashiPageYears(), upcomingEkadashis()?.next ?? null);
}

export function EkadashiIndexRoute({ lang }: { lang: AppLang }) {
  const now = new Date();
  const years = ekadashiPageYears(now);
  const data = upcomingEkadashis(now);
  const next = data?.next ?? null;
  return (
    <>
      <JsonLd
        graph={ekadashiGraph({
          lang,
          englishPath: EKADASHI_PATH,
          title: ekadashiIndexTitle(lang, years),
          description: ekadashiIndexDescription(lang, years, next),
          listName: ekText(lang, "upcomingListName"),
          days: data?.groups.flatMap((g) => g.days) ?? [],
        })}
      />
      <EkadashiView
        mode="upcoming"
        groups={data?.groups ?? null}
        featured={next}
        featuredKind="next"
        nextDate={next?.date ?? null}
        pageYears={years}
        lang={forced(lang)}
      />
    </>
  );
}

// ── /ekadashi/[year] ─────────────────────────────────────────────────────

export function ekadashiYearMeta(year: number, lang: AppLang): Metadata {
  return ekadashiYearMetadata(lang, year, ekadashiYear(year)?.days.length ?? null);
}

export function EkadashiYearRoute({ year, lang }: { year: number; lang: AppLang }) {
  const now = new Date();
  const years = ekadashiPageYears(now);
  const data = ekadashiYear(year, now);
  const days = data?.days ?? [];
  const count = data ? days.length : null;
  // The card features this year's next Ekadashi. On a year still ahead that
  // is its first one; a year already past features none.
  const featured = data?.next ?? null;
  const globalNext = upcomingEkadashis(now)?.next ?? null;
  return (
    <>
      <JsonLd
        graph={ekadashiGraph({
          lang,
          englishPath: ekadashiYearPath(year),
          title: ekadashiYearTitle(lang, year, count),
          description: ekadashiYearDescription(lang, year, count),
          listName: ekText(lang, "listName", { year }),
          days,
          year,
        })}
      />
      <EkadashiView
        mode="year"
        year={year}
        groups={data ? [{ year, days }] : null}
        featured={featured}
        featuredKind={year > years[0] ? "first" : "next"}
        nextDate={globalNext?.date ?? null}
        pageYears={years}
        lang={forced(lang)}
      />
    </>
  );
}
