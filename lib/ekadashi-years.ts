import { DateTime } from "luxon";

/**
 * Which years have an Ekadashi page, and today's date in the place the dates
 * are for. Engine-free, so the sitemap can ask without loading the ephemeris.
 */

/** New Delhi's zone; test/ekadashi.test.ts checks the engine resolves the same. */
export const EKADASHI_TZ = "Asia/Kolkata";

/** Today's civil date in New Delhi, YYYY-MM-DD. */
export function ekadashiToday(now: Date = new Date()): string {
  return DateTime.fromJSDate(now, { zone: EKADASHI_TZ }).toISODate()!;
}

/**
 * The years with a page (/ekadashi/[year]) and on /ekadashi: this year and
 * the next, in New Delhi.
 */
export function ekadashiPageYears(now: Date = new Date()): [number, number] {
  const year = Number(ekadashiToday(now).slice(0, 4));
  return [year, year + 1];
}
