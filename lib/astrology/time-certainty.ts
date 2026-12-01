import { DateTime } from "luxon";
import { dashaBalanceAtBirth } from "@/lib/astrology/dasha";
import { longitudeToSubLords } from "@/lib/astrology/kp";
import { longitudeToNakshatra, longitudeToSign } from "@/lib/astrology/signs";
import {
  calcPlacidusCusps,
  calcPlanetLongitude,
  utcPartsToJd,
} from "@/lib/astrology/swe";
import type {
  BirthInput,
  FactStatus,
  TimeCertainty,
  TobPrecision,
} from "@/lib/astrology/types";
import { longitudeToDashamsa, longitudeToNavamsa } from "@/lib/astrology/vargas";

/**
 * Which chart facts hold across the possible birth window?
 *
 * A noon guess for an unknown birth time looks exactly as precise as a real
 * time, so nothing downstream can tell them apart. This module samples the
 * whole window the person could have been born in and marks each fact:
 *
 *   fixed   — the same value everywhere in the window (safe to read)
 *   varies  — it changes inside the window (not safe; transition times kept)
 *
 * In the exact tier the window is the given time ±2 minutes; a fact that
 * changes inside it stays `fixed` (we read the given time) but is flagged
 * `borderline`, so KP and navamsa readings can say they are sensitive.
 *
 * Measured with Swiss Ephemeris (see claude/astrology-fusion-plan.md §3): with
 * no time the Moon changes nakshatra on 96% of days, and the KP 7th-cusp sub
 * lord survives only 39% of births even at ±2 minutes.
 */

const EXACT_HALF_MINUTES = 2;
/** Dense sampling step for the ascendant and the Moon. */
const STEP_MINUTES = 4;
const EXACT_STEP_MINUTES = 0.5;
/** Planets other than the Moon move ≤ ~2°/day: five samples are plenty. */
const SLOW_SAMPLES = 5;
/** Dasha dates that move less than this across the window count as fixed. */
const DASHA_FIXED_SPREAD_DAYS = 15;

const SLOW_PLANETS = ["sun", "mars", "mercury", "jupiter", "venus", "saturn", "rahu"] as const;

type Snapshot = Record<string, string>;

function jdOf(local: DateTime): number {
  const u = local.toUTC();
  return utcPartsToJd(
    u.year,
    u.month,
    u.day,
    u.hour,
    u.minute,
    u.second + u.millisecond / 1000
  ).jdUt;
}

function signName(lon: number): string {
  return longitudeToSign(lon).sign;
}

function fastSnapshot(jd: number, lat: number, lng: number, withKp: boolean): Snapshot {
  const { ascmc } = calcPlacidusCusps(jd, lat, lng, "lahiri");
  const asc = ascmc[0];
  const moon = calcPlanetLongitude(jd, "moon", "lahiri").longitude;
  const snap: Snapshot = {
    lagna: signName(asc),
    "d9.lagna": longitudeToNavamsa(asc).sign,
    "d10.lagna": longitudeToDashamsa(asc).sign,
    "moon.sign": signName(moon),
    "moon.nakshatra": longitudeToNakshatra(moon).nakshatra,
    "moon.d9": longitudeToNavamsa(moon).sign,
    // A dashamsa part is 3°: the Moon crosses one every ~5½ hours.
    "moon.d10": longitudeToDashamsa(moon).sign,
    "dasha.lords": longitudeToNakshatra(moon).lord,
  };
  if (withKp) {
    const { cusps } = calcPlacidusCusps(jd, lat, lng, "krishnamurti");
    cusps.forEach((lon, i) => {
      snap[`kp.cusp.${i + 1}`] = longitudeToSubLords(lon).subLord;
    });
  }
  return snap;
}

function slowSnapshot(jd: number): Snapshot {
  const snap: Snapshot = {};
  for (const p of SLOW_PLANETS) {
    const lon = calcPlanetLongitude(jd, p, "lahiri").longitude;
    snap[`planet.sign.${p}`] = signName(lon);
    snap[`planet.d9.${p}`] = longitudeToNavamsa(lon).sign;
    snap[`planet.d10.${p}`] = longitudeToDashamsa(lon).sign;
    if (p === "rahu") {
      const ketu = (lon + 180) % 360;
      snap["planet.sign.ketu"] = signName(ketu);
      snap["planet.d9.ketu"] = longitudeToNavamsa(ketu).sign;
      snap["planet.d10.ketu"] = longitudeToDashamsa(ketu).sign;
    }
  }
  return snap;
}

/** Bisect to the minute where `key` changes between two local times. */
function findTransition(
  a: DateTime,
  b: DateTime,
  key: string,
  probe: (t: DateTime) => Snapshot
): DateTime {
  let lo = a;
  let hi = b;
  const loVal = probe(lo)[key];
  for (let i = 0; i < 12 && hi.diff(lo, "seconds").seconds > 30; i++) {
    const mid = lo.plus({ milliseconds: hi.diff(lo).milliseconds / 2 });
    if (probe(mid)[key] === loVal) lo = mid;
    else hi = mid;
  }
  return hi;
}

export function precisionOf(birth: Pick<BirthInput, "tobPrecision" | "tobUnknown" | "tob">): TobPrecision {
  if (birth.tobPrecision) return birth.tobPrecision;
  return birth.tobUnknown || !birth.tob ? "unknown" : "exact";
}

function timeParts(tob: string): { hour: number; minute: number; second: number } {
  const [h, m, s] = tob.split(":").map(Number);
  return { hour: h || 0, minute: m || 0, second: s || 0 };
}

export function resolveBirthWindow(birth: BirthInput, ianaTz: string): {
  precision: TobPrecision;
  start: DateTime;
  end: DateTime;
  cast: DateTime;
  crossesDate: boolean;
} {
  const precision = precisionOf(birth);
  const day = DateTime.fromISO(birth.dob, { zone: ianaTz }).startOf("day");
  if (precision === "exact" && birth.tob) {
    const cast = day.set(timeParts(birth.tob));
    return {
      precision,
      cast,
      start: cast.minus({ minutes: EXACT_HALF_MINUTES }),
      end: cast.plus({ minutes: EXACT_HALF_MINUTES }),
      crossesDate: false,
    };
  }
  if (precision === "approx" && birth.tob) {
    const cast = day.set(timeParts(birth.tob));
    const half = Math.max(5, birth.tobWindowMinutes ?? 120);
    const start = cast.minus({ minutes: half });
    const end = cast.plus({ minutes: half });
    return {
      precision,
      cast,
      start,
      end,
      crossesDate: !start.hasSame(day, "day") || !end.hasSame(day, "day"),
    };
  }
  return {
    precision: "unknown",
    cast: day.set({ hour: 12 }),
    start: day,
    end: day.plus({ days: 1 }).minus({ minutes: 1 }),
    crossesDate: false,
  };
}

export function computeTimeCertainty(
  birth: BirthInput,
  ianaTz: string
): TimeCertainty {
  const { precision, start, end, cast, crossesDate } = resolveBirthWindow(birth, ianaTz);
  const exact = precision === "exact";
  const { lat, lng } = birth;

  const fastProbe = (t: DateTime) => fastSnapshot(jdOf(t), lat, lng, exact);
  const totalMinutes = Math.max(1, end.diff(start, "minutes").minutes);
  const step = exact ? EXACT_STEP_MINUTES : STEP_MINUTES;
  const n = Math.max(2, Math.ceil(totalMinutes / step));

  const fastTimes: DateTime[] = [];
  for (let i = 0; i <= n; i++) {
    fastTimes.push(start.plus({ milliseconds: (totalMinutes * 60_000 * i) / n }));
  }
  const fastSamples = fastTimes.map(fastProbe);
  const castFast = fastProbe(cast);

  const slowTimes: DateTime[] = [];
  for (let i = 0; i < SLOW_SAMPLES; i++) {
    slowTimes.push(
      start.plus({ milliseconds: (totalMinutes * 60_000 * i) / (SLOW_SAMPLES - 1) })
    );
  }
  const slowSamples = slowTimes.map((t) => slowSnapshot(jdOf(t)));
  const castSlow = slowSnapshot(jdOf(cast));

  const facts: Record<string, FactStatus> = {};

  const judge = (
    key: string,
    samples: Snapshot[],
    times: DateTime[],
    castValue: string,
    probe: (t: DateTime) => Snapshot
  ) => {
    const seen = Array.from(new Set(samples.map((s) => s[key])));
    if (exact) {
      facts[key] = {
        status: "fixed",
        values: [castValue],
        ...(seen.length > 1 || seen[0] !== castValue ? { borderline: true } : {}),
      };
      return;
    }
    if (seen.length === 1 && seen[0] === castValue) {
      facts[key] = { status: "fixed", values: [castValue] };
      return;
    }
    const transitions: NonNullable<FactStatus["transitions"]> = [];
    for (let i = 1; i < samples.length; i++) {
      if (samples[i][key] !== samples[i - 1][key]) {
        const at = findTransition(times[i - 1], times[i], key, probe);
        transitions.push({
          atLocal: at.toFormat("HH:mm"),
          from: samples[i - 1][key],
          to: samples[i][key],
        });
      }
    }
    facts[key] = { status: "varies", values: seen, transitions };
  };

  for (const key of Object.keys(castFast)) {
    judge(key, fastSamples, fastTimes, castFast[key], fastProbe);
  }
  const slowProbe = (t: DateTime) => slowSnapshot(jdOf(t));
  for (const key of Object.keys(castSlow)) {
    judge(key, slowSamples, slowTimes, castSlow[key], slowProbe);
  }

  // Restore Lahiri as the default sidereal mode for any later calcs.
  calcPlanetLongitude(jdOf(cast), "sun", "lahiri");

  // Dasha dates: how far the birth balance moves across the window.
  let dashaDateSpreadDays: number | undefined;
  if (exact) {
    facts["dasha.dates"] = { status: "fixed", values: ["exact"] };
  } else if (facts["dasha.lords"]?.status === "fixed") {
    const moonAt = (t: DateTime) => calcPlanetLongitude(jdOf(t), "moon", "lahiri").longitude;
    const a = dashaBalanceAtBirth(moonAt(start)).balanceDays;
    const b = dashaBalanceAtBirth(moonAt(end)).balanceDays;
    dashaDateSpreadDays = Math.round(Math.abs(a - b));
    facts["dasha.dates"] =
      dashaDateSpreadDays < DASHA_FIXED_SPREAD_DAYS
        ? { status: "fixed", values: ["window"] }
        : { status: "varies", values: ["range"] };
  } else {
    facts["dasha.dates"] = { status: "varies", values: ["unknown"] };
  }

  const missing: TimeCertainty["missing"] = [];
  if (facts.lagna.status !== "fixed") missing.push({ key: "lagna", reason: "needs_time" });
  if (!exact && facts["d9.lagna"].status !== "fixed") {
    missing.push({ key: "d9.lagna", reason: "needs_exact_time" });
  }
  if (!exact) missing.push({ key: "kp.cusps", reason: "needs_exact_time" });
  if (facts["moon.sign"].status !== "fixed") {
    missing.push({ key: "moon.sign", reason: "varies_today" });
  }
  if (facts["dasha.lords"].status !== "fixed") {
    missing.push({ key: "dasha.lords", reason: "varies_today" });
  } else if (facts["dasha.dates"].status !== "fixed") {
    missing.push({ key: "dasha.dates", reason: "needs_exact_time" });
  }

  return {
    precision,
    window: {
      startLocal: start.toFormat("HH:mm"),
      endLocal: end.toFormat("HH:mm"),
      castLocal: cast.toFormat("HH:mm"),
      ...(crossesDate ? { crossesDate: true } : {}),
    },
    facts,
    ...(dashaDateSpreadDays != null ? { dashaDateSpreadDays } : {}),
    missing,
  };
}

/**
 * Charts cached before engine 2.3 have no timeCertainty. Rebuild a
 * conservative one from the flag they do have, without the ephemeris.
 */
export function legacyTimeCertainty(tobUnknown: boolean): TimeCertainty {
  const fixed = (v = "legacy"): FactStatus => ({ status: "fixed", values: [v] });
  const varies: FactStatus = { status: "varies", values: [] };
  const facts: Record<string, FactStatus> = {};
  for (const p of [...SLOW_PLANETS, "ketu"]) {
    facts[`planet.sign.${p}`] = fixed();
  }
  if (!tobUnknown) {
    for (const k of ["lagna", "d9.lagna", "d10.lagna", "moon.sign", "moon.nakshatra", "moon.d9", "moon.d10", "dasha.lords", "dasha.dates"]) {
      facts[k] = fixed();
    }
    for (const p of [...SLOW_PLANETS, "ketu"]) {
      facts[`planet.d9.${p}`] = fixed();
      facts[`planet.d10.${p}`] = fixed();
    }
    for (let i = 1; i <= 12; i++) facts[`kp.cusp.${i}`] = fixed();
    return {
      precision: "exact",
      window: { startLocal: "", endLocal: "", castLocal: "" },
      facts,
      missing: [],
    };
  }
  // Planet D9/D10 signs are left out: a fast planet can cross a 3° part in
  // a day, and a missing fact reads as not known.
  for (const k of ["lagna", "d9.lagna", "d10.lagna", "moon.sign", "moon.nakshatra", "moon.d9", "moon.d10", "dasha.lords", "dasha.dates"]) {
    facts[k] = varies;
  }
  return {
    precision: "unknown",
    window: { startLocal: "00:00", endLocal: "23:59", castLocal: "12:00" },
    facts,
    missing: [
      { key: "lagna", reason: "needs_time" },
      { key: "d9.lagna", reason: "needs_exact_time" },
      { key: "kp.cusps", reason: "needs_exact_time" },
      { key: "dasha.lords", reason: "varies_today" },
    ],
  };
}

export function isFixed(tc: TimeCertainty | undefined, key: string): boolean {
  return tc?.facts[key]?.status === "fixed";
}

export function isBorderline(tc: TimeCertainty | undefined, key: string): boolean {
  return Boolean(tc?.facts[key]?.borderline);
}
