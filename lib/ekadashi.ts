import "server-only";
import { DateTime } from "luxon";
import {
  computeDailyPanchang,
  type DailyPanchang,
} from "@/lib/astrology/daily-panchang";
import {
  matchFestivalRules,
  resolveAmantaLunation,
  type LunarMonthId,
  type Paksha,
} from "@/lib/astrology/festivals";
import { resolveIanaTz } from "@/lib/astrology/geo";
import { getEphemerisMode } from "@/lib/astrology/swe";
import { jsonGetSlokaByRef } from "@/lib/content/json";
import { ekadashiName, purnimantaMonthOf } from "@/lib/ekadashi-names";
import { ekadashiPageYears, ekadashiToday } from "@/lib/ekadashi-years";
import { GITA_JAYANTI_ID, NEW_DELHI } from "@/lib/gita-jayanti";
import { truncatePreview } from "@/lib/sloka-utils";
import { stripPassageMarker } from "@/lib/themes";

/**
 * Every Ekadashi of a year for New Delhi, the same sky as /panchang, read the
 * way the panchang reads every tithi: at local sunrise. Months and adhika
 * months come from the festival engine (resolveAmantaLunation), names from
 * data/ekadashi-names.json.
 *
 * The sunrise rule meets an Ekadashi tithi in one of three ways, and the page
 * says which instead of choosing a day by a rule of its own:
 * - "one": one sunrise falls inside the tithi. That day is the date.
 * - "two": two sunrises do (the tithi outlasts a whole day). The date is the
 *   first, as for Gita Jayanti; `secondDate` is the other.
 * - "none": no sunrise does (the tithi begins after one sunrise and ends
 *   before the next). The date is the day it begins; almanacs settle the
 *   observance by their own rules, which this file does not encode.
 * The panchang calendar lists only days with an Ekadashi sunrise, so it shows
 * "two" twice and "none" not at all.
 */

export const EKADASHI_PLACE = NEW_DELHI;

export { ekadashiPageYears, ekadashiToday };

export type EkadashiSunrise = "one" | "two" | "none";

export type EkadashiDay = {
  /** Civil date in New Delhi, YYYY-MM-DD; see the file comment. */
  date: string;
  sunrise: EkadashiSunrise;
  /** "two" only: the second day whose sunrise is in the tithi. */
  secondDate: string | null;
  paksha: Paksha;
  /** Amanta month, as the festival engine names it. */
  month: LunarMonthId;
  /** The same Ekadashi's month in the purnimanta reckoning. */
  purnimantaMonth: LunarMonthId;
  /** In an adhika (intercalary) month: Padmini or Parama. */
  adhika: boolean;
  /**
   * When the tithi begins and ends, ISO in Asia/Kolkata. The start is null
   * when the Dashami before it held no sunrise (its start is not exposed);
   * the end is null for "none", which ends before the next sunrise.
   */
  tithiStartsAt: string | null;
  tithiEndsAt: string | null;
  nameEn: string;
  nameHi: string;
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

const EKADASHI_INDEXES = new Set([10, 25]);

/**
 * The Ekadashi tithi that began after one sunrise and ended before the next,
 * if any. A tithi lasts about 20 hours or more, so at most one tithi fits
 * between two sunrises: it is the one after yesterday's.
 */
function ekadashiBetween(prevIndex: number, index: number): number | null {
  if ((index - prevIndex + 30) % 30 !== 2) return null;
  const skipped = (prevIndex + 1) % 30;
  return EKADASHI_INDEXES.has(skipped) ? skipped : null;
}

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

function buildDay(input: {
  date: string;
  sunrise: EkadashiSunrise;
  paksha: Paksha;
  tithiStartsAt: string | null;
  tithiEndsAt: string | null;
  ianaTz: string;
}): EkadashiDay {
  const { lat, lng } = EKADASHI_PLACE;
  // Every sunrise from the tithi's first day back to the new moon is in the
  // same lunation, so the day it begins names the month even for "none".
  const lunation = resolveAmantaLunation(input.date, lat, lng, input.ianaTz);
  const name = ekadashiName(lunation.month, input.paksha, lunation.adhika);
  if (!name) {
    throw new Error(
      `No Ekadashi name for ${lunation.adhika ? "adhika " : ""}${lunation.month} ${input.paksha}`
    );
  }
  // Same rule and month as the Gita Jayanti page, which reads only sunrise
  // days; an Ekadashi without one is not claimed for it.
  const gitaJayanti =
    input.sunrise !== "none" &&
    !lunation.adhika &&
    matchFestivalRules(lunation.month, input.paksha, 11).some(
      (f) => f.id === GITA_JAYANTI_ID
    );
  return {
    date: input.date,
    sunrise: input.sunrise,
    secondDate: null,
    paksha: input.paksha,
    month: lunation.month,
    purnimantaMonth: purnimantaMonthOf(lunation.month, input.paksha),
    adhika: lunation.adhika,
    tithiStartsAt: input.tithiStartsAt,
    tithiEndsAt: input.tithiEndsAt,
    nameEn: name.nameEn,
    nameHi: name.nameHi,
    alsoKnownAsEn: name.alsoKnownAsEn,
    alsoKnownAsHi: name.alsoKnownAsHi,
    noteEn: name.noteEn,
    noteHi: name.noteHi,
    verse: resolveVerse(name.verseRef),
    gitaJayanti,
  };
}

/** Computed years, per server instance: the sky does not change. */
const yearCache = new Map<number, readonly EkadashiDay[]>();

/**
 * Every Ekadashi whose date (see EkadashiDay) falls in `year`, in order, for
 * New Delhi. Throws when the engine fails.
 */
export function ekadashisForYear(year: number): readonly EkadashiDay[] {
  if (!Number.isInteger(year) || year < 1900 || year > 2200) {
    throw new Error(`Unsupported Ekadashi year: ${year}`);
  }
  const cached = yearCache.get(year);
  if (cached) return cached;

  const { lat, lng } = EKADASHI_PLACE;
  const ianaTz = resolveIanaTz(lat, lng);
  const inYear = (date: string) => date.startsWith(`${year}-`);
  const first = DateTime.fromObject({ year, month: 1, day: 1 }, { zone: ianaTz });
  // One day past the year finishes a "two" or "none" that begins on 31 Dec.
  const stop = first.plus({ years: 1 });

  const days: EkadashiDay[] = [];
  let prev: DailyPanchang = computeDailyPanchang(
    first.minus({ days: 1 }).toISODate()!,
    lat,
    lng,
    ianaTz
  );
  for (let d = first; d <= stop; d = d.plus({ days: 1 })) {
    const p = computeDailyPanchang(d.toISODate()!, lat, lng, ianaTz);
    if (p.isEkadashi) {
      if (p.tithiIndex === prev.tithiIndex) {
        // A second sunrise in the same tithi.
        const last = days[days.length - 1];
        if (last && last.date === prev.date) {
          last.sunrise = "two";
          last.secondDate = p.date;
        }
      } else if (inYear(p.date)) {
        days.push(
          buildDay({
            date: p.date,
            sunrise: "one",
            paksha: p.tithiIndex < 15 ? "shukla" : "krishna",
            // It began when yesterday's tithi ended, if that was its Dashami.
            tithiStartsAt:
              (prev.tithiIndex + 1) % 30 === p.tithiIndex ? prev.tithiEndsAt : null,
            tithiEndsAt: p.tithiEndsAt,
            ianaTz,
          })
        );
      }
    } else {
      const between = ekadashiBetween(prev.tithiIndex, p.tithiIndex);
      if (between !== null && inYear(prev.date)) {
        days.push(
          buildDay({
            date: prev.date,
            sunrise: "none",
            paksha: between < 15 ? "shukla" : "krishna",
            // Yesterday's sunrise tithi was its Dashami.
            tithiStartsAt: prev.tithiEndsAt,
            tithiEndsAt: null,
            ianaTz,
          })
        );
      }
    }
    prev = p;
  }

  if (getEphemerisMode() !== "swiss") {
    // Moshier is a fallback, not a feature (the route must trace ./ephemeris).
    console.warn(`[ekadashi] ${year} computed under Moshier, not Swiss Ephemeris`);
  }
  yearCache.set(year, days);
  return days;
}

/** Not yet past: its last sunrise day (or its only day) is today or later. */
export function isUpcomingEkadashi(day: EkadashiDay, today: string): boolean {
  return (day.secondDate ?? day.date) >= today;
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
