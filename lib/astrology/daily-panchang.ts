import { DateTime } from "luxon";
import {
  calcMoonTransit,
  calcPlanetLongitude,
  calcSunTransit,
  utcPartsToJd,
} from "@/lib/astrology/swe";
import {
  computeBirthPanchang,
  type BirthPanchang,
} from "@/lib/astrology/panchang";
import {
  ekadashiFor,
  masaAt,
  masaForTithi,
  samvatFor,
  type EkadashiName,
  type Masa,
  type Samvat,
} from "@/lib/astrology/masa";

/**
 * The day's panchang for a place (plan Phase 1). Convention, stated honestly
 * in the UI: elements are read at local sunrise (Hindu rising: disc center,
 * no refraction), Lahiri ayanamsa. Regional almanacs that use other rules
 * (udaya vs midnight attribution) can differ near element boundaries.
 *
 * End times come from stepping+bisection over the existing longitude calls —
 * the ephemeris stays the only source of truth, no approximation tables.
 */
export type DailyPanchang = BirthPanchang & {
  date: string;
  ianaTz: string;
  /** ISO timestamps in the location's zone; null only on engine failure. */
  sunrise: string | null;
  sunset: string | null;
  tithiEndsAt: string | null;
  nakshatraEndsAt: string | null;
  isEkadashi: boolean;
  isPurnima: boolean;
  isAmavasya: boolean;
  /** Sidereal (Lahiri) longitudes at sunrise — festival math reads these. */
  sunLongitude: number;
  moonLongitude: number;
  /**
   * Moonrise and moonset inside this civil day (local midnight to midnight),
   * upper limb with refraction. Null when the Moon does not rise (or set) on
   * this date, which happens about once a month, or with `detail: false`.
   */
  moonrise: string | null;
  moonset: string | null;
  /** When the sunrise yoga and karana end; null with `detail: false`. */
  yogaEndsAt: string | null;
  karanaEndsAt: string | null;
  /** Lunar month at sunrise (purnimanta name, with the amanta one). */
  masa: Masa;
  samvat: Samvat;
  /**
   * The lunar days kept on this date: the sunrise tithi, unless it already
   * held at yesterday's sunrise (it is kept on the first day), and a kshaya
   * tithi that begins and ends before the next sunrise. Festivals, Ekadashi
   * and the month calendar all read this one list.
   */
  observes: ObservedTithi[];
  /** The named Ekadashi kept today, by the same rule. */
  ekadashi: EkadashiName | null;
};

export type ObservedTithi = { tithiIndex: number; masa: Masa };

export type DailyPanchangOptions = {
  /**
   * Moonrise, moonset and the yoga and karana end times. On by default; a
   * month scan turns it off because it reads only the sunrise elements.
   */
  detail?: boolean;
};

const DAY_MS = 86_400_000;
const JD_UNIX_EPOCH = 2_440_587.5;

function jdToDate(jdUt: number): Date {
  return new Date(Math.round((jdUt - JD_UNIX_EPOCH) * DAY_MS));
}

function dateToJd(date: Date): number {
  const { jdUt } = utcPartsToJd(
    date.getUTCFullYear(),
    date.getUTCMonth() + 1,
    date.getUTCDate(),
    date.getUTCHours(),
    date.getUTCMinutes(),
    date.getUTCSeconds()
  );
  return jdUt;
}

function norm(lon: number): number {
  return ((lon % 360) + 360) % 360;
}

function elongationAt(jdUt: number): number {
  const sun = calcPlanetLongitude(jdUt, "sun").longitude;
  const moon = calcPlanetLongitude(jdUt, "moon").longitude;
  return norm(moon - sun);
}

function moonLongitudeAt(jdUt: number): number {
  return calcPlanetLongitude(jdUt, "moon").longitude;
}

/**
 * First jd after `fromJd` where `indexOf(value)` leaves `startIndex`.
 * Steps hourly (both cycles move ~0.5°/hour against ~6–13° bins), then
 * bisects to ~30 seconds. Returns null when no change within `horizonDays`.
 */
function findBoundary(
  fromJd: number,
  startIndex: number,
  indexAt: (jd: number) => number,
  horizonDays = 2
): number | null {
  const stepJd = 1 / 24;
  let prev = fromJd;
  for (let i = 1; i <= horizonDays * 24; i++) {
    const next = fromJd + i * stepJd;
    if (indexAt(next) !== startIndex) {
      let lo = prev;
      let hi = next;
      for (let iter = 0; iter < 18; iter++) {
        const mid = (lo + hi) / 2;
        if (indexAt(mid) === startIndex) lo = mid;
        else hi = mid;
      }
      return hi;
    }
    prev = next;
  }
  return null;
}

function isoInZone(jdUt: number, ianaTz: string): string | null {
  const iso = DateTime.fromJSDate(jdToDate(jdUt), { zone: "utc" })
    .setZone(ianaTz)
    .toISO({ suppressMilliseconds: true });
  return iso ?? null;
}

/** The moon event inside [fromJd, toJd), else null. */
function moonEventWithin(
  fromJd: number,
  toJd: number,
  kind: "rise" | "set",
  lat: number,
  lng: number
): number | null {
  const jd = calcMoonTransit(fromJd, kind, lat, lng);
  return jd != null && jd < toJd ? jd : null;
}

export function computeDailyPanchang(
  dateISO: string,
  lat: number,
  lng: number,
  ianaTz: string,
  options: DailyPanchangOptions = {}
): DailyPanchang {
  const detail = options.detail ?? true;
  const localMidnight = DateTime.fromISO(dateISO, { zone: ianaTz }).startOf(
    "day"
  );
  if (!localMidnight.isValid) {
    throw new Error(`Invalid date: ${dateISO}`);
  }
  const midnightJd = dateToJd(localMidnight.toUTC().toJSDate());

  const sunriseJd = calcSunTransit(midnightJd, "rise", lat, lng);
  const sunsetJd = calcSunTransit(sunriseJd, "set", lat, lng);

  const sunAtRise = calcPlanetLongitude(sunriseJd, "sun").longitude;
  const moonAtRise = calcPlanetLongitude(sunriseJd, "moon").longitude;
  const sunriseIsoUtc = jdToDate(sunriseJd).toISOString();

  const base = computeBirthPanchang(sunAtRise, moonAtRise, sunriseIsoUtc, ianaTz);

  const tithiEndJd = findBoundary(sunriseJd, base.tithiIndex, (jd) =>
    Math.floor(elongationAt(jd) / 12)
  );
  const nakshatraEndJd = findBoundary(
    sunriseJd,
    Math.min(26, Math.floor(norm(moonAtRise) / (360 / 27))),
    (jd) => Math.min(26, Math.floor(norm(moonLongitudeAt(jd)) / (360 / 27)))
  );

  let yogaEndJd: number | null = null;
  let karanaEndJd: number | null = null;
  let moonriseJd: number | null = null;
  let moonsetJd: number | null = null;
  if (detail) {
    yogaEndJd = findBoundary(sunriseJd, base.yogaIndex, (jd) => {
      const sun = calcPlanetLongitude(jd, "sun").longitude;
      const moon = calcPlanetLongitude(jd, "moon").longitude;
      return Math.floor(norm(sun + moon) / (360 / 27)) % 27;
    });
    karanaEndJd = findBoundary(
      sunriseJd,
      Math.floor(norm(moonAtRise - sunAtRise) / 6),
      (jd) => Math.floor(elongationAt(jd) / 6)
    );
    const nextMidnightJd = dateToJd(
      localMidnight.plus({ days: 1 }).toUTC().toJSDate()
    );
    moonriseJd = moonEventWithin(midnightJd, nextMidnightJd, "rise", lat, lng);
    moonsetJd = moonEventWithin(midnightJd, nextMidnightJd, "set", lat, lng);
  }

  const masa = masaAt(sunriseJd);

  // Yesterday's and tomorrow's sunrise tithi: a tithi that repeats is kept
  // on its first day; one that never meets a sunrise is kept on its own day.
  const tithiAt = (jd: number) => Math.floor(elongationAt(jd) / 12);
  const prevSunriseJd = calcSunTransit(midnightJd - 1, "rise", lat, lng);
  const nextSunriseJd = calcSunTransit(sunsetJd, "rise", lat, lng);
  const observes: ObservedTithi[] = [];
  if (tithiAt(prevSunriseJd) !== base.tithiIndex) {
    observes.push({ tithiIndex: base.tithiIndex, masa });
  }
  if (tithiAt(nextSunriseJd) === (base.tithiIndex + 2) % 30) {
    const skipped = (base.tithiIndex + 1) % 30;
    // A skipped Pratipada opens the next month; any other stays in this one.
    const home = skipped === 0 ? masaAt(nextSunriseJd) : masa;
    observes.push({
      tithiIndex: skipped,
      masa: masaForTithi(home.amanta, home.adhika, skipped),
    });
  }
  const ekadashi =
    observes
      .map((o) => ekadashiFor(o.masa, o.tithiIndex))
      .find((e) => e != null) ?? null;

  return {
    ...base,
    date: localMidnight.toISODate()!,
    ianaTz,
    sunrise: isoInZone(sunriseJd, ianaTz),
    sunset: isoInZone(sunsetJd, ianaTz),
    tithiEndsAt: tithiEndJd ? isoInZone(tithiEndJd, ianaTz) : null,
    nakshatraEndsAt: nakshatraEndJd ? isoInZone(nakshatraEndJd, ianaTz) : null,
    isEkadashi: base.tithiIndex % 15 === 10,
    isPurnima: base.tithiIndex === 14,
    isAmavasya: base.tithiIndex === 29,
    sunLongitude: norm(sunAtRise),
    moonLongitude: norm(moonAtRise),
    moonrise: moonriseJd ? isoInZone(moonriseJd, ianaTz) : null,
    moonset: moonsetJd ? isoInZone(moonsetJd, ianaTz) : null,
    yogaEndsAt: yogaEndJd ? isoInZone(yogaEndJd, ianaTz) : null,
    karanaEndsAt: karanaEndJd ? isoInZone(karanaEndJd, ianaTz) : null,
    masa,
    samvat: samvatFor(localMidnight.year, localMidnight.month, masa.amanta),
    observes,
    ekadashi,
  };
}
