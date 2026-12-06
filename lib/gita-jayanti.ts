import "server-only";
import { DateTime } from "luxon";
import { computeDailyPanchang } from "@/lib/astrology/daily-panchang";
import {
  festivalsForDailyPanchang,
  loadFestivalRules,
  pakshaOf,
  tithiNumberOf,
  type FestivalRule,
} from "@/lib/astrology/festivals";
import { resolveIanaTz } from "@/lib/astrology/geo";
import { getEphemerisMode } from "@/lib/astrology/swe";
import { chapterRomanizedName, getChapterMetas } from "@/lib/chapters";
import { jsonGetSlokaByRef } from "@/lib/content/json";
import { truncatePreview } from "@/lib/sloka-utils";
import { versePopularName } from "@/lib/verse-names";

/**
 * Gita Jayanti: the next date, computed, and the 18-day reading plan.
 *
 * The date comes from the same festival engine as /panchang and the panchang
 * calendar: the `gita-jayanti` rule in data/festivals.json (a lunar month,
 * paksha and tithi, never a Gregorian date) matched against the sunrise
 * panchang. The sky is New Delhi, the same default as /panchang. Other places
 * can land a day apart, which the page says and links to the calendar for.
 */

export const GITA_JAYANTI_ID = "gita-jayanti";

/** The default sky of /panchang and /api/panchang. */
export const NEW_DELHI = { lat: 28.6139, lng: 77.209 } as const;

export type GitaJayantiDate = {
  /** Civil date at the place, YYYY-MM-DD. */
  date: string;
  year: number;
  ianaTz: string;
  /** "engine": computed now. "fallback": a recorded engine result, used when the engine threw. */
  source: "engine" | "fallback";
  /**
   * When the Ekadashi tithi begins and ends, ISO in the place's zone. Both
   * come from the engine's own tithi end times; null when it cannot say
   * (fallback, or a skipped Dashami that leaves the start unexposed).
   */
  tithiStartsAt: string | null;
  tithiEndsAt: string | null;
};

/**
 * Engine results recorded for the fallback, for New Delhi. Used only when the
 * engine throws (an ephemeris failure); never in place of a working engine.
 * test/gita-jayanti.test.ts checks every entry against the engine.
 */
export const GITA_JAYANTI_FALLBACK_DATES: readonly string[] = [
  "2026-12-20",
  "2027-12-09",
  "2028-11-27",
];

/** Long enough to reach the next year's Margashirsha from any day. */
const SEARCH_HORIZON_DAYS = 400;

function gitaJayantiRule(): FestivalRule | undefined {
  return loadFestivalRules().find((r) => r.id === GITA_JAYANTI_ID);
}

/**
 * The first day from `from` (that civil day at the place, inclusive) whose
 * sunrise panchang the festival engine labels Gita Jayanti. Throws if the
 * engine fails or finds nothing within the horizon.
 */
export function computeNextGitaJayanti(
  from: Date = new Date(),
  place: { lat: number; lng: number } = NEW_DELHI
): GitaJayantiDate {
  const rule = gitaJayantiRule();
  if (!rule) throw new Error("gita-jayanti rule missing from data/festivals.json");

  const ianaTz = resolveIanaTz(place.lat, place.lng);
  const start = DateTime.fromJSDate(from, { zone: ianaTz }).startOf("day");
  if (!start.isValid) throw new Error("Invalid start date");

  for (let i = 0; i < SEARCH_HORIZON_DAYS; i++) {
    const date = start.plus({ days: i }).toISODate()!;
    const p = computeDailyPanchang(date, place.lat, place.lng, ianaTz);
    // A day keeps the tithis in `observes`: its sunrise tithi, plus one that
    // starts and ends before the next sunrise. Filter on those before asking
    // the festival matcher, which reads the lunar month of each.
    const onRuleTithi = p.observes.some(
      (o) =>
        pakshaOf(o.tithiIndex) === rule.paksha &&
        tithiNumberOf(o.tithiIndex) === rule.tithi
    );
    if (!onRuleTithi) continue;
    const hit = festivalsForDailyPanchang(p).some((f) => f.id === GITA_JAYANTI_ID);
    if (!hit) continue;

    // Times are shown only when the Ekadashi is this day's sunrise tithi. It
    // began when the day before's sunrise tithi ended, provided that tithi was
    // the one just before it (a skipped Dashami would make that end time the
    // end of Navami instead). A tithi that touches no sunrise gets no times
    // rather than the neighbouring tithi's.
    const atSunrise =
      pakshaOf(p.tithiIndex) === rule.paksha &&
      tithiNumberOf(p.tithiIndex) === rule.tithi;
    const prevDate = start.plus({ days: i - 1 }).toISODate()!;
    const prev = computeDailyPanchang(prevDate, place.lat, place.lng, ianaTz);
    const tithiStartsAt =
      atSunrise && (prev.tithiIndex + 1) % 30 === p.tithiIndex
        ? prev.tithiEndsAt
        : null;

    return {
      date: p.date,
      year: Number(p.date.slice(0, 4)),
      ianaTz,
      source: "engine",
      tithiStartsAt,
      tithiEndsAt: atSunrise ? p.tithiEndsAt : null,
    };
  }
  throw new Error(`No Gita Jayanti within ${SEARCH_HORIZON_DAYS} days`);
}

/**
 * The next Gita Jayanti for New Delhi, today included. Never throws: if the
 * engine fails it logs and returns the next recorded date, without times, and
 * null when no recorded date is still ahead (the page then shows no date
 * rather than a past one).
 */
export function nextGitaJayanti(from: Date = new Date()): GitaJayantiDate | null {
  try {
    const result = computeNextGitaJayanti(from, NEW_DELHI);
    if (getEphemerisMode() !== "swiss") {
      // Moshier is a fallback, not a feature: the date is very likely still
      // right, but say so loudly (the route must trace ./ephemeris).
      console.warn("[gita-jayanti] computed under Moshier, not Swiss Ephemeris");
    }
    return result;
  } catch (err) {
    const ianaTz = "Asia/Kolkata";
    const today = DateTime.fromJSDate(from, { zone: ianaTz }).toISODate()!;
    const date = GITA_JAYANTI_FALLBACK_DATES.find((d) => d >= today);
    console.error(
      `[gita-jayanti] engine failed (${
        err instanceof Error ? err.message : String(err)
      }); ${date ? `using recorded date ${date}` : "no recorded date ahead, showing none"}`
    );
    if (!date) return null;
    return {
      date,
      year: Number(date.slice(0, 4)),
      ianaTz,
      source: "fallback",
      tithiStartsAt: null,
      tithiEndsAt: null,
    };
  }
}

/* ------------------------------------------------------------------ */
/* The 18-day reading plan                                             */
/* ------------------------------------------------------------------ */

/**
 * One widely known verse per chapter, by reference. Ids are looked up from
 * data/slokas.json, never written here (test/gita-jayanti.test.ts checks
 * each resolves inside its chapter).
 */
export const KEY_VERSE_REFS: readonly string[] = [
  "1.1",
  "2.47",
  "3.21",
  "4.7",
  "5.18",
  "6.5",
  "7.7",
  "8.7",
  "9.26",
  "10.20",
  "11.32",
  "12.13",
  "13.2",
  "14.5",
  "15.7",
  "16.1",
  "17.3",
  "18.66",
];

export type ReadingPlanDay = {
  day: number;
  chapter: number;
  /** "Sankhya Yoga" */
  nameRomanized: string;
  /** "सांख्ययोग" */
  nameSanskrit: string;
  /** "Transcendental Knowledge" */
  nameEn: string;
  /** "सांख्य का ज्ञान" */
  nameHi: string;
  versesCount: number;
  keyVerse: {
    /** /sloka/<id> */
    id: number;
    /** "2.47" */
    ref: string;
    popularName?: string;
    previewEn: string;
    previewHi: string;
  };
};

/** Day N is chapter N, with one key verse linked to its page. */
export function gitaReadingPlan(): ReadingPlanDay[] {
  const metas = getChapterMetas();
  return KEY_VERSE_REFS.map((ref, i) => {
    const day = i + 1;
    const [chapter, verse] = ref.split(".").map(Number);
    const meta = metas.find((m) => m.number === day);
    const sloka = jsonGetSlokaByRef(chapter, verse);
    if (!meta || !sloka || chapter !== day) {
      throw new Error(`Reading plan day ${day}: cannot resolve chapter or verse ${ref}`);
    }
    return {
      day,
      chapter: meta.number,
      nameRomanized: chapterRomanizedName(meta),
      nameSanskrit: meta.name_sanskrit,
      nameEn: meta.name,
      nameHi: meta.name_hi?.trim() || meta.name_sanskrit,
      versesCount: meta.verses_count,
      keyVerse: {
        id: sloka.id,
        ref,
        popularName: versePopularName(chapter, verse),
        previewEn: truncatePreview(sloka.english_translation, 110),
        previewHi: truncatePreview(sloka.hindi_translation, 110),
      },
    };
  });
}
