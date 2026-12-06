import "server-only";
import { DateTime } from "luxon";
import {
  computeDailyPanchang,
  type DailyPanchang,
} from "@/lib/astrology/daily-panchang";
import {
  festivalsForDailyPanchang,
  pakshaOf,
  type Paksha,
} from "@/lib/astrology/festivals";
import { resolveIanaTz } from "@/lib/astrology/geo";
import { getEphemerisMode } from "@/lib/astrology/swe";
import { jsonGetSlokaByRef } from "@/lib/content/json";
import { ekadashiDetails } from "@/lib/ekadashi-names";
import { ekadashiPageYears, ekadashiToday } from "@/lib/ekadashi-years";
import { GITA_JAYANTI_ID, NEW_DELHI } from "@/lib/gita-jayanti";
import { truncatePreview } from "@/lib/sloka-utils";
import { stripPassageMarker } from "@/lib/themes";

/**
 * Every Ekadashi of a year for New Delhi, the same sky as /panchang, taken
 * from the panchang engine rather than worked out here: a day has an
 * Ekadashi when its daily panchang keeps one (`DailyPanchang.ekadashi`, read
 * from `observes`), and the name, id and lunar month are the engine's
 * (lib/astrology/masa.ts). The month calendar reads the same `observes`, so
 * /ekadashi, /panchang and /panchang/calendar always agree on the day.
 *
 * The engine's rule, which this file only describes: a tithi that holds at
 * two sunrises is kept on the first; one that meets no sunrise (kshaya) on
 * the day it runs. `sunrise` says which case a day was, so the page can note
 * that almanacs may differ by a day there.
 *
 * data/ekadashi-names.json adds only what the engine does not say: other
 * names, a short note and a paired verse, keyed by the engine's id.
 */

export const EKADASHI_PLACE = NEW_DELHI;

export { ekadashiPageYears, ekadashiToday };

/** How many sunrises fall inside the Ekadashi tithi in New Delhi. */
export type EkadashiSunrise = "one" | "two" | "none";

export type EkadashiDay = {
  /** Civil date in New Delhi on which the engine keeps it, YYYY-MM-DD. */
  date: string;
  /** The engine's id ("mokshada", "padmini" …). */
  id: string;
  nameEn: string;
  nameHi: string;
  sunrise: EkadashiSunrise;
  paksha: Paksha;
  /** In an adhika (intercalary) month: Padmini or Parama. */
  adhika: boolean;
  /**
   * The engine's month names, "Adhika " included: purnimanta (North Indian,
   * as /panchang prints them) and amanta, which differ in the krishna paksha.
   */
  monthEn: string;
  monthHi: string;
  amantaMonthEn: string;
  amantaMonthHi: string;
  /**
   * When the tithi begins and ends, ISO in Asia/Kolkata, from the engine's
   * tithi end times. The start is null when the tithi before it held no
   * sunrise; the end is null when the Ekadashi holds none ("none").
   */
  tithiStartsAt: string | null;
  tithiEndsAt: string | null;
  alsoKnownAsEn: string[];
  alsoKnownAsHi: string[];
  noteEn: string | null;
  noteHi: string | null;
  verse: {
    /** /sloka/<id> */
    id: number;
    /** "2.47" */
    ref: string;
    previewEn: string;
    previewHi: string;
  };
  /** The festival engine also marks this day Gita Jayanti (Mokshada). */
  gitaJayanti: boolean;
};

function resolveVerse(ref: string): EkadashiDay["verse"] {
  const [chapter, verse] = ref.split(".").map(Number);
  const sloka = jsonGetSlokaByRef(chapter, verse);
  if (!sloka) throw new Error(`Ekadashi verse ${ref} is not in data/slokas.json`);
  return {
    id: sloka.id,
    ref,
    previewEn: truncatePreview(sloka.english_translation, 110),
    previewHi: truncatePreview(stripPassageMarker(sloka.hindi_translation), 110),
  };
}

/** The day's Ekadashi as the engine keeps it, with its neighbours for times. */
function buildDay(
  prev: DailyPanchang,
  p: DailyPanchang,
  next: DailyPanchang
): EkadashiDay | null {
  const name = p.ekadashi;
  if (!name) return null;
  // The kept tithi that is the Ekadashi; its lunar month is the engine's.
  const kept = p.observes.find((o) => o.tithiIndex % 15 === 10);
  if (!kept) throw new Error(`${p.date}: Ekadashi ${name.id} without an observed tithi`);
  const details = ekadashiDetails(name.id);
  if (!details) throw new Error(`No entry for Ekadashi "${name.id}" in data/ekadashi-names.json`);

  const atSunrise = p.tithiIndex === kept.tithiIndex;
  const sunrise: EkadashiSunrise = !atSunrise
    ? "none"
    : next.tithiIndex === p.tithiIndex
      ? "two"
      : "one";
  // A sunrise Ekadashi began when yesterday's tithi ended, if that was its
  // Dashami. One with no sunrise began when today's sunrise tithi, its
  // Dashami, ended; its own end is not exposed by the engine.
  const tithiStartsAt = atSunrise
    ? (prev.tithiIndex + 1) % 30 === p.tithiIndex
      ? prev.tithiEndsAt
      : null
    : p.tithiEndsAt;

  return {
    date: p.date,
    id: name.id,
    nameEn: name.nameEn,
    nameHi: name.nameHi,
    sunrise,
    paksha: pakshaOf(kept.tithiIndex),
    adhika: kept.masa.adhika,
    monthEn: kept.masa.nameEn,
    monthHi: kept.masa.nameHi,
    amantaMonthEn: kept.masa.amantaNameEn,
    amantaMonthHi: kept.masa.amantaNameHi,
    tithiStartsAt,
    tithiEndsAt: atSunrise ? p.tithiEndsAt : null,
    alsoKnownAsEn: details.alsoKnownAsEn,
    alsoKnownAsHi: details.alsoKnownAsHi,
    noteEn: details.noteEn,
    noteHi: details.noteHi,
    verse: resolveVerse(details.verseRef),
    // The same match the Gita Jayanti page and /panchang make.
    gitaJayanti: festivalsForDailyPanchang(p).some((f) => f.id === GITA_JAYANTI_ID),
  };
}

/** Computed years, per server instance: the sky does not change. */
const yearCache = new Map<number, readonly EkadashiDay[]>();

/**
 * Every Ekadashi the engine keeps on a day of `year`, in order, for New Delhi.
 * Throws when the engine fails.
 */
export function ekadashisForYear(year: number): readonly EkadashiDay[] {
  if (!Number.isInteger(year) || year < 1900 || year > 2200) {
    throw new Error(`Unsupported Ekadashi year: ${year}`);
  }
  const cached = yearCache.get(year);
  if (cached) return cached;

  const { lat, lng } = EKADASHI_PLACE;
  const ianaTz = resolveIanaTz(lat, lng);
  const panchangOn = (d: DateTime) =>
    computeDailyPanchang(d.toISODate()!, lat, lng, ianaTz, { detail: false });

  const first = DateTime.fromObject({ year, month: 1, day: 1 }, { zone: ianaTz });
  const days: EkadashiDay[] = [];
  // 31 Dec before and 1 Jan after give the first and last days neighbours.
  let prev = panchangOn(first.minus({ days: 1 }));
  let cur = panchangOn(first);
  for (let d = first; d.year === year; d = d.plus({ days: 1 })) {
    const next = panchangOn(d.plus({ days: 1 }));
    const day = buildDay(prev, cur, next);
    if (day) days.push(day);
    prev = cur;
    cur = next;
  }

  if (getEphemerisMode() !== "swiss") {
    // Moshier is a fallback, not a feature (the route must trace ./ephemeris).
    console.warn(`[ekadashi] ${year} computed under Moshier, not Swiss Ephemeris`);
  }
  yearCache.set(year, days);
  return days;
}

/** Not yet past: kept today or later. */
export function isUpcomingEkadashi(day: EkadashiDay, today: string): boolean {
  return day.date >= today;
}

export type EkadashiYearGroup = { year: number; days: readonly EkadashiDay[] };

export type UpcomingEkadashis = {
  today: string;
  /** The rest of this year, then all of next year; empty years dropped. */
  groups: EkadashiYearGroup[];
  next: EkadashiDay | null;
};

function logFailure(what: string, err: unknown): void {
  console.error(
    `[ekadashi] ${what} failed (${err instanceof Error ? err.message : String(err)}); showing no dates`
  );
}

/**
 * /ekadashi: the Ekadashis still ahead this year and all of next year. Never
 * throws: null when the engine fails, and the page then shows no dates
 * rather than guessed ones.
 */
export function upcomingEkadashis(now: Date = new Date()): UpcomingEkadashis | null {
  try {
    const today = ekadashiToday(now);
    const groups = ekadashiPageYears(now)
      .map((year) => ({
        year,
        days: ekadashisForYear(year).filter((d) => isUpcomingEkadashi(d, today)),
      }))
      .filter((g) => g.days.length > 0);
    return { today, groups, next: groups[0]?.days[0] ?? null };
  } catch (err) {
    logFailure("upcoming list", err);
    return null;
  }
}

export type EkadashiYear = {
  year: number;
  today: string;
  days: readonly EkadashiDay[];
  /** The next Ekadashi, when it falls in this year. */
  next: EkadashiDay | null;
};

/** /ekadashi/[year]. Never throws: null when the engine fails. */
export function ekadashiYear(year: number, now: Date = new Date()): EkadashiYear | null {
  try {
    const today = ekadashiToday(now);
    const days = ekadashisForYear(year);
    return {
      year,
      today,
      days,
      next: days.find((d) => isUpcomingEkadashi(d, today)) ?? null,
    };
  } catch (err) {
    logFailure(`year ${year}`, err);
    return null;
  }
}
