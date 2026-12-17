import type { MetadataRoute } from "next";
import { ekadashiPageYears } from "@/lib/ekadashi-years";
import { hasHindiTwin, languageAlternates, toHindiPath } from "@/lib/i18n-routes";
import { listJourneysByKind } from "@/lib/journeys/content";
import { getAllMoods } from "@/lib/moods";
import { CONTENT_LAST_MODIFIED } from "@/lib/seo";
import { absoluteUrl } from "@/lib/site";
import { getAllSlokas, getChapters } from "@/lib/slokas";
import { THEMES } from "@/lib/themes";

// Enumerates all 701 verse URLs; without revalidate every crawler hit
// reloaded the full corpus. force-static because the content layer's DB
// fetches are no-store, which would otherwise keep this dynamic.
export const dynamic = "force-static";
export const revalidate = 86400;

/** Date the Gita Jayanti page's copy last changed; bump with it. */
const GITA_JAYANTI_LAST_MODIFIED = "2026-12-06";

/** Date the Ekadashi pages' copy or data/ekadashi-names.json last changed; bump with it. */
const EKADASHI_LAST_MODIFIED = "2026-12-06";

/** Date data/themes.json last changed; bump with it. */
const THEMES_LAST_MODIFIED = "2026-12-06";

/**
 * Adds each twinned page's Hindi URL (lib/i18n-routes.ts) right after its
 * English one, both listing the pair as hreflang alternates with x-default on
 * English. The Hindi entry keeps the English one's lastModified: same
 * content, same day. Sitemaps have no metadataBase, so URLs are absolute.
 */
function withHindiTwins(entries: MetadataRoute.Sitemap): MetadataRoute.Sitemap {
  return entries.flatMap((entry) => {
    const path = new URL(entry.url).pathname;
    if (!hasHindiTwin(path)) return [entry];
    const alternates = { languages: languageAlternates(path, absoluteUrl) };
    return [
      { ...entry, alternates },
      { ...entry, url: absoluteUrl(toHindiPath(path)), alternates },
    ];
  });
}

/** IST calendar day: the verse of the day rotates at IST midnight. */
function istToday(): string {
  return new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10);
}

/**
 * Only indexable, server-rendered destinations belong here. Per-user shells
 * (favorites, journal, account) and the delete-account form are noindexed.
 * Chart/location tool hubs (horoscope, transits, muhurat, milan, panchang
 * calendar) ship server-rendered intros and are indexed; interactive chart
 * shells still load client-side below the fold.
 *
 * `lastModified` is a real content date, never `new Date()`: stamping every
 * URL with the regeneration time taught crawlers to ignore the field.
 * changefreq/priority are omitted — Google ignores both.
 *
 * Hindi twins (/hi/…) are listed beside their English pages; see
 * withHindiTwins.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const today = istToday();

  const daily = ["/", "/verse-of-the-day", "/panchang"].map((path) => ({
    url: absoluteUrl(path),
    lastModified: today,
  }));

  const hubs = [
    "/explore",
    "/mood",
    "/madhav",
    "/astrology",
    "/astrology/horoscope",
    "/astrology/transits",
    "/astrology/muhurat",
    "/astrology/milan",
    "/panchang/calendar",
    "/paths",
    "/meditation",
    "/meditation/silent",
    "/meditation/library",
    "/meditation/credits",
    "/sadhana",
    "/japa",
    "/pranayama",
    "/wallpapers",
    "/community",
    "/care",
    "/guru",
    "/support",
    "/privacy",
  ].map((path) => ({ url: absoluteUrl(path), lastModified: CONTENT_LAST_MODIFIED }));

  // Gita Jayanti's copy changes only when the next year's date takes over,
  // so it is not "daily" even though the date is recomputed every day. Its
  // Hindi twin is added by withHindiTwins.
  const festivals = [
    { url: absoluteUrl("/gita-jayanti"), lastModified: GITA_JAYANTI_LAST_MODIFIED },
    // The Ekadashi list and one page per year it links (this year and next;
    // app/ekadashi/[year] also prerenders the year after); Hindi twins added
    // below.
    ...["/ekadashi", ...ekadashiPageYears().map((year) => `/ekadashi/${year}`)].map(
      (path) => ({ url: absoluteUrl(path), lastModified: EKADASHI_LAST_MODIFIED })
    ),
  ];

  // One page per verse tag plus the index (data/themes.json).
  const themes = ["/theme", ...THEMES.map((theme) => `/theme/${theme.slug}`)].map(
    (path) => ({ url: absoluteUrl(path), lastModified: THEMES_LAST_MODIFIED })
  );

  const paths = listJourneysByKind("scripture").map((journey) => ({
    url: absoluteUrl(`/paths/${journey.id}`),
    lastModified: CONTENT_LAST_MODIFIED,
  }));

  const chapters = (await getChapters()).map((n) => ({
    url: absoluteUrl(`/explore/${n}`),
    lastModified: CONTENT_LAST_MODIFIED,
  }));

  const moods = (await getAllMoods()).map((m) => ({
    url: absoluteUrl(`/mood/${m.id}`),
    lastModified: CONTENT_LAST_MODIFIED,
  }));

  const slokas = (await getAllSlokas()).map((s) => ({
    url: absoluteUrl(`/sloka/${s.id}`),
    lastModified: CONTENT_LAST_MODIFIED,
  }));

  return withHindiTwins([
    ...daily,
    ...hubs,
    ...festivals,
    ...themes,
    ...paths,
    ...chapters,
    ...moods,
    ...slokas,
  ]);
}
