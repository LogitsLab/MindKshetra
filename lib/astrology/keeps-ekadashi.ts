/**
 * Whether a day keeps an Ekadashi, by the panchang engine's rule (Smarta, by
 * sunrise): a tithi at two sunrises is kept on the first day, and one that
 * meets no sunrise (kshaya) on the day it runs. `/ekadashi`, the month
 * calendar and the Ekadashi push all follow it.
 *
 * `isEkadashi` is only the tithi at sunrise, so it is wrong on both kinds of
 * day: Vijaya Ekadashi 2027 holds at sunrise on 3 and 4 March but is kept on
 * the 3rd, and Kamika Ekadashi 2027 meets no sunrise but is kept on 29 July.
 *
 * `ekadashi` (the kept Ekadashi, or null) is on every daily panchang since
 * cache key `panchang:v3`. A payload without the field falls back to the
 * sunrise tithi.
 *
 * No imports: client components use it too.
 */
export function keepsEkadashi(p: {
  isEkadashi?: boolean;
  ekadashi?: unknown;
}): boolean {
  return p.ekadashi !== undefined ? p.ekadashi !== null : Boolean(p.isEkadashi);
}
