import type { Metadata } from "next";
import type { GitaJayantiDate, ReadingPlanDay } from "@/lib/gita-jayanti";
import type { AppLang } from "@/lib/i18n/dictionary";
import {
  breadcrumbNode,
  gitaBookNode,
  pageMetadata,
  publisherRef,
  SCHEMA_IDS,
} from "@/lib/seo";
import { absoluteUrl } from "@/lib/site";
import { metaDescription } from "@/lib/sloka-utils";
import { formatFestivalDate, gjText } from "@/components/festival/gitaJayantiCopy";

/**
 * Metadata and JSON-LD for /gita-jayanti and its Hindi twin. Server-side
 * only by use (both callers are server pages); nothing here touches the
 * ephemeris, the computed date is passed in.
 */

export const GITA_JAYANTI_PATHS: Record<AppLang, string> = {
  en: "/gita-jayanti",
  hi: "/hi/gita-jayanti",
};

const LANGUAGE_ALTERNATES = {
  en: GITA_JAYANTI_PATHS.en,
  hi: GITA_JAYANTI_PATHS.hi,
  "x-default": GITA_JAYANTI_PATHS.en,
};

const OG_LOCALE: Record<AppLang, string> = { en: "en_IN", hi: "hi_IN" };

export function gitaJayantiTitle(lang: AppLang, date: GitaJayantiDate | null): string {
  if (lang === "hi") {
    return date
      ? `गीता जयंती ${date.year}: तिथि, महत्व और 18 दिन की गीता पाठ योजना`
      : "गीता जयंती: तिथि, महत्व और 18 दिन की गीता पाठ योजना";
  }
  return date
    ? `Gita Jayanti ${date.year}: date, meaning and an 18-day Gita reading plan`
    : "Gita Jayanti: date, meaning and an 18-day Gita reading plan";
}

export function gitaJayantiDescription(
  lang: AppLang,
  date: GitaJayantiDate | null
): string {
  const when = date ? formatFestivalDate(date.date, lang) : null;
  const text =
    lang === "hi"
      ? when
        ? `गीता जयंती: ${when} (मार्गशीर्ष शुक्ल एकादशी, नई दिल्ली)। यह दिन क्या है, और 18 दिनों में भगवद्गीता के 18 अध्याय पढ़ने की योजना।`
        : "गीता जयंती मार्गशीर्ष शुक्ल एकादशी को आती है। यह दिन क्या है, और 18 दिनों में भगवद्गीता के 18 अध्याय पढ़ने की योजना।"
      : when
        ? `Gita Jayanti is on ${when} (Margashirsha Shukla Ekadashi, New Delhi). What the day marks, and a plan to read all 18 Gita chapters in 18 days.`
        : "Gita Jayanti falls on Margashirsha Shukla Ekadashi. What the day marks, and a plan to read all 18 chapters of the Bhagavad Gita in 18 days.";
  return metaDescription(text, 160);
}

/**
 * pageMetadata for the route, plus hreflang alternates and the og:locale of
 * its language. Spread over pageMetadata's result rather than added to
 * lib/seo.ts, which is being changed elsewhere.
 */
export function gitaJayantiMetadata(
  lang: AppLang,
  date: GitaJayantiDate | null
): Metadata {
  const base = pageMetadata({
    title: gitaJayantiTitle(lang, date),
    description: gitaJayantiDescription(lang, date),
    path: GITA_JAYANTI_PATHS[lang],
  });
  return {
    ...base,
    alternates: { ...base.alternates, languages: LANGUAGE_ALTERNATES },
    openGraph: {
      ...base.openGraph,
      locale: OG_LOCALE[lang],
      alternateLocale: [OG_LOCALE[lang === "hi" ? "en" : "hi"]],
    },
  };
}

/**
 * WebPage about the Bhagavad Gita, whose main entity is the reading plan:
 * an ItemList of the 18 chapter pages. No Event node: nothing in the
 * codebase models observances as events, and an Event without a real
 * location or organiser would be invented structure.
 */
export function gitaJayantiGraph(
  lang: AppLang,
  date: GitaJayantiDate | null,
  plan: ReadingPlanDay[]
): object[] {
  const path = GITA_JAYANTI_PATHS[lang];
  const pageUrl = absoluteUrl(path);
  const hi = lang === "hi";
  return [
    {
      "@type": "WebPage",
      "@id": `${pageUrl}#webpage`,
      url: pageUrl,
      name: gitaJayantiTitle(lang, date),
      description: gitaJayantiDescription(lang, date),
      inLanguage: lang,
      isPartOf: { "@id": SCHEMA_IDS.website() },
      about: { "@id": SCHEMA_IDS.book() },
      breadcrumb: { "@id": `${pageUrl}#breadcrumb` },
      mainEntity: { "@id": `${pageUrl}#reading-plan` },
      publisher: publisherRef(),
    },
    {
      "@type": "ItemList",
      "@id": `${pageUrl}#reading-plan`,
      name: gjText(lang, "planListName"),
      numberOfItems: plan.length,
      itemListOrder: "https://schema.org/ItemListOrderAscending",
      itemListElement: plan.map((d) => ({
        "@type": "ListItem",
        position: d.day,
        name: hi
          ? `दिन ${d.day}: अध्याय ${d.chapter}, ${d.nameSanskrit}`
          : `Day ${d.day}: Chapter ${d.chapter}, ${d.nameRomanized}`,
        url: absoluteUrl(`/explore/${d.chapter}`),
      })),
    },
    gitaBookNode(),
    breadcrumbNode(path, [
      { name: "MindKshetra", path: "/" },
      { name: gjText(lang, "breadcrumb") },
    ]),
  ];
}
