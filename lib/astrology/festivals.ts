import { DateTime } from "luxon";
import {
  computeDailyPanchang,
  type DailyPanchang,
} from "@/lib/astrology/daily-panchang";
import { SIGNS } from "@/lib/astrology/signs";
import { calcPlanetLongitude } from "@/lib/astrology/swe";
import festivalsData from "@/data/festivals.json";

/**
 * Month calendar of computed observance days (plan Phase 3):
 * ekadashis (both pakshas), purnima, amavasya, sankrantis (sidereal sun
 * ingress), and a short curated named-festival rule table from
 * `data/festivals.json` keyed by lunar month + paksha + tithi.
 *
 * Lunar months are amanta: new moon to new moon. A civil day belongs to the
 * lunation that holds its sunrise (the same instant its tithi is read at),
 * and that lunation is named from the sidereal sun AT THE NEW MOON that
 * opens it, Meena→Chaitra. Not from the sun at the amavasya day's sunrise:
 * the sun can change sign between that sunrise and the new moon, and then
 * the whole month was mislabelled (Margashirsha 2028 came out Kartika and
 * Gita Jayanti 2028 vanished).
 *
 * Adhika (intercalary) months: a lunation with no sankranti inside it, i.e.
 * the sun is in the same sign at both of its new moons. It takes the next
 * month's name, so two lunations in a row share a name; the first is adhika.
 * The engine flags it (`AmantaLunation.adhika`) and matches no named
 * festival inside it, since festivals are kept in the nija month. Nothing
 * else is adhika-aware yet: no "Adhika" label in the calendar, and no
 * special names for its ekadashis. A kshaya month (two sankrantis in one
 * lunation; very rare, none in 2026–2030) would simply skip a name.
 *
 * Regional purnimanta labels differ for Krishna-paksha festivals (see notes
 * on Janmashtami in the data file). Never hardcode Gregorian festival dates.
 */
export type ObservanceKind =
  | "ekadashi"
  | "purnima"
  | "amavasya"
  | "sankranti"
  | "festival";

export type Observance = {
  date: string;
  kind: ObservanceKind;
  /** e.g. "Shukla Ekadashi", "Makara Sankranti", "Gita Jayanti" */
  label: string;
  festivalId?: string;
  practiceHint?: FestivalPracticeHint;
  verseRef?: string;
};

export type MonthPanchang = {
  month: string;
  ianaTz: string;
  days: Array<
    Pick<
      DailyPanchang,
      | "date"
      | "tithi"
      | "tithiIndex"
      | "nakshatra"
      | "vaar"
      | "isEkadashi"
      | "isPurnima"
      | "isAmavasya"
    >
  >;
  observances: Observance[];
};

export type LunarMonthId =
  | "chaitra"
  | "vaishakha"
  | "jyeshtha"
  | "ashadha"
  | "shravana"
  | "bhadrapada"
  | "ashvina"
  | "kartika"
  | "margashirsha"
  | "pausha"
  | "magha"
  | "phalguna";

export type Paksha = "shukla" | "krishna";
export type FestivalPracticeHint = "japa" | "verse";

export type FestivalRule = {
  id: string;
  labelEn: string;
  labelHi: string;
  lunarMonth: LunarMonthId;
  paksha: Paksha;
  /** 1–15 within the paksha (15 = Purnima / Amavasya). */
  tithi: number;
  practiceHint?: FestivalPracticeHint;
  verseRef?: string;
  notes?: string;
  storyEn?: string;
  storyHi?: string;
};

export type FestivalMatch = {
  id: string;
  labelEn: string;
  labelHi: string;
  practiceHint?: FestivalPracticeHint;
  verseRef?: string;
  storyEn?: string;
  storyHi?: string;
};

const LUNAR_MONTHS: LunarMonthId[] = [
  "chaitra",
  "vaishakha",
  "jyeshtha",
  "ashadha",
  "shravana",
  "bhadrapada",
  "ashvina",
  "kartika",
  "margashirsha",
  "pausha",
  "magha",
  "phalguna",
];

/** Sanskrit sign names for sankranti labels (SIGNS ids are latin zodiac). */
const SANKRANTI_NAME: Record<string, string> = {
  aries: "Mesha",
  taurus: "Vrishabha",
  gemini: "Mithuna",
  cancer: "Karka",
  leo: "Simha",
  virgo: "Kanya",
  libra: "Tula",
  scorpio: "Vrischika",
  sagittarius: "Dhanu",
  capricorn: "Makara",
  aquarius: "Kumbha",
  pisces: "Meena",
};

function normLon(longitude: number): number {
  return ((longitude % 360) + 360) % 360;
}

function signOf(longitude: number): string {
  return SIGNS[Math.floor(normLon(longitude) / 30)];
}

/**
 * Amanta month that begins at a new moon, from the sidereal sun longitude AT
 * THAT NEW MOON (the end of tithi 30). Meena→Chaitra, Mesha→Vaishakha, …
 * Kumbha→Phalguna. Pass the new-moon longitude, not a sunrise one: see the
 * note at the top of this file.
 */
export function amantaMonthAfterAmavasya(newMoonSunLongitude: number): LunarMonthId {
  const sunSign = Math.floor(normLon(newMoonSunLongitude) / 30);
  return LUNAR_MONTHS[(sunSign + 1) % 12];
}

/** One amanta lunation: new moon to new moon. */
export type AmantaLunation = {
  month: LunarMonthId;
  /**
   * True when no sankranti falls inside the lunation (the sun is in the same
   * sign at both new moons): the adhika month, ahead of the nija month of
   * the same name. Named festivals are never matched inside it.
   */
  adhika: boolean;
  /** The new moons that open and close it, ISO UTC, to within a minute. */
  startsAt: string;
  endsAt: string;
};

const JD_UNIX_EPOCH = 2_440_587.5;
const DAY_MS = 86_400_000;

function sunLongitudeAt(jdUt: number): number {
  return calcPlanetLongitude(jdUt, "sun").longitude;
}

function elongationAt(jdUt: number): number {
  return normLon(calcPlanetLongitude(jdUt, "moon").longitude - sunLongitudeAt(jdUt));
}

/**
 * The nearest new moon (Moon–Sun elongation wrapping 360°→0°) before
 * (`dir` -1) or after (+1) `jdUt`. The elongation only ever grows (the Moon
 * always outruns the Sun), so stepping a day at a time it wraps exactly once
 * per lunation: down when walking forward, up when walking back. Inside that
 * one-day bracket it sits near 350°–360° before the new moon and 0°–15°
 * after, so "above 180°" says which side a moment is on, and 12 halvings of
 * a day leave ~20 seconds.
 */
function newMoonFrom(jdUt: number, dir: 1 | -1): number {
  let a = jdUt;
  let ea = elongationAt(a);
  for (let i = 0; i < 32; i++) {
    const b = a + dir;
    const eb = elongationAt(b);
    if (dir > 0 ? eb < ea : eb > ea) {
      let lo = Math.min(a, b);
      let hi = Math.max(a, b);
      for (let iter = 0; iter < 12; iter++) {
        const mid = (lo + hi) / 2;
        if (elongationAt(mid) > 180) lo = mid;
        else hi = mid;
      }
      // `hi` is the first moment found after the new moon. Walking back, the
      // bracket never reaches past jdUt, so the opening new moon cannot land
      // after the moment asked about.
      return hi;
    }
    a = b;
    ea = eb;
  }
  throw new Error("No new moon within 32 days");
}

function jdToIso(jdUt: number): string {
  return new Date(Math.round((jdUt - JD_UNIX_EPOCH) * DAY_MS)).toISOString();
}

/** The lunation holding the instant `jdUt`. */
function lunationAt(jdUt: number): AmantaLunation {
  const start = newMoonFrom(jdUt, -1);
  const end = newMoonFrom(jdUt, 1);
  const startSun = sunLongitudeAt(start);
  const endSun = sunLongitudeAt(end);
  return {
    month: amantaMonthAfterAmavasya(startSun),
    adhika: signOf(startSun) === signOf(endSun),
    startsAt: jdToIso(start),
    endsAt: jdToIso(end),
  };
}

/** The lunation holding a day's sunrise: the instant its tithi is read at. */
function lunationAtSunrise(p: Pick<DailyPanchang, "date" | "sunrise">): AmantaLunation {
  if (!p.sunrise) throw new Error(`No sunrise for ${p.date}`);
  return lunationAt(DateTime.fromISO(p.sunrise).toMillis() / DAY_MS + JD_UNIX_EPOCH);
}

export function pakshaOf(tithiIndex: number): Paksha {
  return tithiIndex < 15 ? "shukla" : "krishna";
}

/** 1–15 within the current paksha. */
export function tithiNumberOf(tithiIndex: number): number {
  return (tithiIndex % 15) + 1;
}

export function loadFestivalRules(): FestivalRule[] {
  const raw = (festivalsData as { festivals?: FestivalRule[] }).festivals;
  return Array.isArray(raw) ? raw : [];
}

export function matchFestivalRules(
  lunarMonth: LunarMonthId,
  paksha: Paksha,
  tithiNumber: number,
  rules: FestivalRule[] = loadFestivalRules()
): FestivalMatch[] {
  return rules
    .filter(
      (r) =>
        r.lunarMonth === lunarMonth &&
        r.paksha === paksha &&
        r.tithi === tithiNumber
    )
    .map((r) => ({
      id: r.id,
      labelEn: r.labelEn,
      labelHi: r.labelHi,
      practiceHint: r.practiceHint,
      verseRef: r.verseRef,
      storyEn: r.storyEn,
      storyHi: r.storyHi,
    }));
}

/**
 * The amanta lunation a civil date belongs to at the location: the one
 * holding that day's sunrise, so an amavasya day still belongs to the month
 * it ends. Finds the bounding new moons directly, so a kshaya amavasya (one
 * that never holds a sunrise) cannot hide a month change.
 */
export function resolveAmantaLunation(
  dateISO: string,
  lat: number,
  lng: number,
  ianaTz: string
): AmantaLunation {
  return lunationAtSunrise(computeDailyPanchang(dateISO, lat, lng, ianaTz));
}

/** The amanta lunar month for a civil date; see resolveAmantaLunation. */
export function resolveAmantaMonth(
  dateISO: string,
  lat: number,
  lng: number,
  ianaTz: string
): LunarMonthId {
  return resolveAmantaLunation(dateISO, lat, lng, ianaTz).month;
}

/**
 * Named festivals matching today's lunar month + paksha + tithi. None in an
 * adhika month: they are kept in the nija month that follows it.
 * (`lat`/`lng` are already folded into `p.sunrise`; kept for callers.)
 */
export function festivalsForDailyPanchang(
  p: DailyPanchang,
  _lat: number,
  _lng: number
): FestivalMatch[] {
  const lunation = lunationAtSunrise(p);
  if (lunation.adhika) return [];
  return matchFestivalRules(
    lunation.month,
    pakshaOf(p.tithiIndex),
    tithiNumberOf(p.tithiIndex)
  );
}

export function computeMonthPanchang(
  month: string,
  lat: number,
  lng: number,
  ianaTz: string
): MonthPanchang {
  const start = DateTime.fromISO(`${month}-01`, { zone: ianaTz });
  if (!start.isValid) {
    throw new Error(`Invalid month: ${month}`);
  }

  const days: MonthPanchang["days"] = [];
  const observances: Observance[] = [];
  const rules = loadFestivalRules();

  // Seed the ingress detector from the PREVIOUS month's final sunrise. With a
  // null seed, an ingress falling between that sunrise and the 1st's sunrise
  // was invisible to both months: the prior month's loop ended before it, and
  // this month's first iteration only recorded the sign without comparing.
  const seedDate = start.minus({ days: 1 }).toISODate()!;
  let prevSunSign: string = signOf(
    computeDailyPanchang(seedDate, lat, lng, ianaTz).sunLongitude
  );

  let lunation: AmantaLunation | null = null;
  let prevTithiIndex = -1;

  for (let d = 0; d < start.daysInMonth!; d++) {
    const date = start.plus({ days: d }).toISODate()!;
    const p = computeDailyPanchang(date, lat, lng, ianaTz);

    // A new lunation starts at the first sunrise after a new moon, which is
    // where the sunrise tithi wraps back (29 → 0, or 28 → 0 when amavasya is
    // kshaya and holds no sunrise). Keying on the tithi rather than on the
    // amavasya day keeps the month and the tithi read at the same sunrise.
    if (!lunation || p.tithiIndex < prevTithiIndex) {
      lunation = lunationAtSunrise(p);
    }
    prevTithiIndex = p.tithiIndex;

    days.push({
      date: p.date,
      tithi: p.tithi,
      tithiIndex: p.tithiIndex,
      nakshatra: p.nakshatra,
      vaar: p.vaar,
      isEkadashi: p.isEkadashi,
      isPurnima: p.isPurnima,
      isAmavasya: p.isAmavasya,
    });

    if (p.isEkadashi) {
      observances.push({ date: p.date, kind: "ekadashi", label: p.tithi });
    }
    if (p.isPurnima) {
      observances.push({ date: p.date, kind: "purnima", label: "Purnima" });
    }
    if (p.isAmavasya) {
      observances.push({ date: p.date, kind: "amavasya", label: "Amavasya" });
    }

    // Festivals are kept in the nija month, never the adhika one before it.
    const fests = lunation.adhika
      ? []
      : matchFestivalRules(
          lunation.month,
          pakshaOf(p.tithiIndex),
          tithiNumberOf(p.tithiIndex),
          rules
        );
    for (const fest of fests) {
      observances.push({
        date: p.date,
        kind: "festival",
        label: fest.labelEn,
        festivalId: fest.id,
        practiceHint: fest.practiceHint,
        verseRef: fest.verseRef,
      });
    }

    const sunSign = signOf(p.sunLongitude);
    if (sunSign !== prevSunSign) {
      observances.push({
        date: p.date,
        kind: "sankranti",
        label: `${SANKRANTI_NAME[sunSign] ?? sunSign} Sankranti`,
      });
    }
    prevSunSign = sunSign;
  }

  return { month, ianaTz, days, observances };
}
