import type { MetadataRoute } from "next";
import { listJourneysByKind } from "@/lib/journeys/content";
import { getAllMoods } from "@/lib/moods";
import { CONTENT_LAST_MODIFIED } from "@/lib/seo";
import { absoluteUrl } from "@/lib/site";
import { getAllSlokas, getChapters } from "@/lib/slokas";

// Enumerates all 701 verse URLs; without revalidate every crawler hit
// reloaded the full corpus. force-static because the content layer's DB
// fetches are no-store, which would otherwise keep this dynamic.
export const dynamic = "force-static";
export const revalidate = 86400;

/** Date the Gita Jayanti page's copy last changed; bump with it. */
const GITA_JAYANTI_LAST_MODIFIED = "2026-12-06";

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
    "/support",
    "/privacy",
  ].map((path) => ({ url: absoluteUrl(path), lastModified: CONTENT_LAST_MODIFIED }));

  // Gita Jayanti: one page per language, paired so engines serve each
  // searcher their own. The page's date is recomputed daily, but its content
  // only changes when the next year's date takes over, so it is not "daily".
  const gitaJayantiAlternates = {
    languages: {
      en: absoluteUrl("/gita-jayanti"),
      hi: absoluteUrl("/hi/gita-jayanti"),
      "x-default": absoluteUrl("/gita-jayanti"),
    },
  };
  const festivals = ["/gita-jayanti", "/hi/gita-jayanti"].map((path) => ({
    url: absoluteUrl(path),
    lastModified: GITA_JAYANTI_LAST_MODIFIED,
    alternates: gitaJayantiAlternates,
  }));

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

  return [...daily, ...hubs, ...festivals, ...paths, ...chapters, ...moods, ...slokas];
}
