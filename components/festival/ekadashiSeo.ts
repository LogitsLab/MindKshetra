import type { Metadata } from "next";
import type { EkadashiDay } from "@/lib/ekadashi";
import type { AppLang } from "@/lib/i18n/dictionary";
import { breadcrumbNode, pageMetadata, publisherRef, SCHEMA_IDS } from "@/lib/seo";
import { absoluteUrl } from "@/lib/site";
import { metaDescription } from "@/lib/sloka-utils";
import { formatFestivalDate } from "@/components/festival/gitaJayantiCopy";
import {
  ekadashiAnchor,
  ekadashiDayName,
  ekadashiYearPath,
  EKADASHI_PATH,
  ekText,
  inLang,
} from "@/components/festival/ekadashiCopy";

/**
 * Metadata and JSON-LD for /ekadashi, /ekadashi/[year] and their Hindi twins.
 * Nothing here touches the ephemeris: the computed days are passed in. Both
 * twins are registered in lib/i18n-routes.ts, so pageMetadata adds the
 * hreflang pair and og:locale itself.
 */

/** "Saphala Ekadashi, Sunday, 3 January 2027"; an Ekadashi with no sunrise says when its tithi begins. */
function dayPhrase(day: EkadashiDay, lang: AppLang): string {
  const name = ekadashiDayName(day, lang);
  const date = formatFestivalDate(day.date, lang);
  return day.sunrise === "none"
    ? ekText(lang, "tithiBegins", { name, date })
    : `${name}, ${date}`;
}

// ── /ekadashi ────────────────────────────────────────────────────────────

export function ekadashiIndexTitle(lang: AppLang, years: readonly number[]): string {
  const span = `${years[0]}–${years[years.length - 1]}`;
  return lang === "hi"
    ? `एकादशी कब है? अगली एकादशी, ${span} की तिथियाँ और नाम`
    : `Ekadashi ${span}: next Ekadashi, all dates and names`;
}

export function ekadashiIndexDescription(
  lang: AppLang,
  years: readonly number[],
  next: EkadashiDay | null
): string {
  const [a, b] = [years[0], years[years.length - 1]];
  const text =
    lang === "hi"
      ? `${next ? `अगली एकादशी: ${dayPhrase(next, lang)}। ` : ""}${a} और ${b} की सभी एकादशी तिथियाँ नाम सहित, नई दिल्ली के सूर्योदय के अनुसार।`
      : `${next ? `Next Ekadashi: ${dayPhrase(next, lang)}. ` : ""}All ${a} and ${b} Ekadashi dates with names, for New Delhi by the tithi at sunrise.`;
  return metaDescription(text, 160);
}

export function ekadashiIndexMetadata(
  lang: AppLang,
  years: readonly number[],
  next: EkadashiDay | null
): Metadata {
  return pageMetadata({
    title: ekadashiIndexTitle(lang, years),
    description: ekadashiIndexDescription(lang, years, next),
    path: EKADASHI_PATH,
    lang,
  });
}

// ── /ekadashi/[year] ─────────────────────────────────────────────────────

/** `count` is null when the engine failed: the title then names no number. */
export function ekadashiYearTitle(lang: AppLang, year: number, count: number | null): string {
  if (lang === "hi") {
    return count
      ? `एकादशी ${year} सूची: सभी ${count} तिथियाँ और नाम`
      : `एकादशी ${year} सूची: तिथियाँ और नाम`;
  }
  return count
    ? `Ekadashi ${year}: all ${count} dates with names`
    : `Ekadashi ${year}: dates with names`;
}

export function ekadashiYearDescription(
  lang: AppLang,
  year: number,
  count: number | null
): string {
  const all = count ? (lang === "hi" ? `सभी ${count}` : `all ${count}`) : lang === "hi" ? "सभी" : "all";
  const text =
    lang === "hi"
      ? `एकादशी ${year} सूची: ${all} तिथियाँ, पारंपरिक नाम और चंद्र मास के साथ, नई दिल्ली में सूर्योदय की तिथि के अनुसार, हर एक के साथ गीता का एक श्लोक।`
      : `Ekadashi ${year} list: ${all} dates with their traditional names and lunar months, for New Delhi by the tithi at sunrise, with a Gita verse for each.`;
  return metaDescription(text, 160);
}

export function ekadashiYearMetadata(
  lang: AppLang,
  year: number,
  count: number | null
): Metadata {
  return pageMetadata({
    title: ekadashiYearTitle(lang, year, count),
    description: ekadashiYearDescription(lang, year, count),
    path: ekadashiYearPath(year),
    lang,
  });
}

// ── JSON-LD ──────────────────────────────────────────────────────────────

/**
 * WebPage whose main entity is an ItemList of the Ekadashis on the page, each
 * pointing at its row. No Event nodes: an observance has no organiser or
 * venue here, and inventing them would be false structure.
 */
export function ekadashiGraph(input: {
  lang: AppLang;
  /** English path of the page; the Hindi one is derived. */
  englishPath: string;
  title: string;
  description: string;
  listName: string;
  days: readonly EkadashiDay[];
  /** Year pages sit under /ekadashi in the breadcrumb. */
  year?: number;
}): object[] {
  const { lang, days } = input;
  const path = inLang(input.englishPath, lang);
  const pageUrl = absoluteUrl(path);
  const crumbs =
    input.year === undefined
      ? [
          { name: "MindKshetra", path: inLang("/", lang) },
          { name: ekText(lang, "breadcrumb") },
        ]
      : [
          { name: "MindKshetra", path: inLang("/", lang) },
          { name: ekText(lang, "breadcrumb"), path: inLang(EKADASHI_PATH, lang) },
          { name: String(input.year) },
        ];
  return [
    {
      "@type": "WebPage",
      "@id": `${pageUrl}#webpage`,
      url: pageUrl,
      name: input.title,
      description: input.description,
      inLanguage: lang,
      isPartOf: { "@id": SCHEMA_IDS.website() },
      breadcrumb: { "@id": `${pageUrl}#breadcrumb` },
      mainEntity: { "@id": `${pageUrl}#ekadashis` },
      publisher: publisherRef(),
    },
    {
      "@type": "ItemList",
      "@id": `${pageUrl}#ekadashis`,
      name: input.listName,
      numberOfItems: days.length,
      itemListOrder: "https://schema.org/ItemListOrderAscending",
      itemListElement: days.map((day, i) => ({
        "@type": "ListItem",
        position: i + 1,
        name: dayPhrase(day, lang),
        url: `${pageUrl}#${ekadashiAnchor(day)}`,
      })),
    },
    breadcrumbNode(path, crumbs),
  ];
}
