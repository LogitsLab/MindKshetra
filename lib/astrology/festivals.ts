import { DateTime } from "luxon";
import {
  computeDailyPanchang,
  type DailyPanchang,
} from "@/lib/astrology/daily-panchang";
import {
  ekadashiFor,
  LUNAR_MONTH_IDS,
  type LunarMonthId,
  type Masa,
} from "@/lib/astrology/masa";
import { SIGN_LABELS, SIGNS } from "@/lib/astrology/signs";
import type { SignId } from "@/lib/astrology/types";
import festivalsData from "@/data/festivals.json";

/**
 * Month calendar of computed observance days (plan Phase 3):
 * ekadashis (both pakshas), purnima, amavasya, sankrantis (sidereal sun
 * ingress), and a short curated named-festival rule table from
 * `data/festivals.json` keyed by lunar month + paksha + tithi.
 *
 * Lunar months come from the ephemeris (lib/astrology/masa.ts): new moon to
 * new moon, named Meena→Chaitra, with adhika months found where no sankranti
 * falls inside the month. Festival rules are keyed on the amanta month and
 * never match inside an adhika month, where festivals are not kept. Labels
 * for Purnima, Amavasya and Ekadashi use the purnimanta (North Indian) month
 * names. Never hardcode Gregorian festival dates.
 *
 * A day is read by its sunrise tithi. When a tithi touches two sunrises its
 * observance is listed on the first; when it touches none (kshaya) it is
 * listed on the day it runs. Both are the usual Smarta reading; Vaishnava
 * calendars can differ by a day around Ekadashi.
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
  /** e.g. "Mokshada Ekadashi", "Makara Sankranti", "Gita Jayanti" */
  label: string;
  /** The same label in Hindi. */
  labelHi: string;
  /** Named Ekadashi id ("mokshada"), on kind "ekadashi" only. */
  ekadashiId?: string;
  festivalId?: string;
  practiceHint?: FestivalPracticeHint;
  verseRef?: string;
};

/** A lunar month as it appears in a calendar month, from its first day. */
export type CalendarLunarMonth = {
  from: string;
  nameEn: string;
  nameHi: string;
  adhika: boolean;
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
  /** Purnimanta months that touch this calendar month, in order. */
  lunarMonths: CalendarLunarMonth[];
};

export type { LunarMonthId };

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

const LUNAR_MONTHS: readonly LunarMonthId[] = LUNAR_MONTH_IDS;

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
 * The amanta lunar month for a civil date, read at the location's sunrise.
 * The new moons come from the ephemeris, so a kshaya Amavasya (one that
 * touches no sunrise) no longer leaves the month a step behind.
 */
export function resolveAmantaMonth(
  dateISO: string,
  lat: number,
  lng: number,
  ianaTz: string
): LunarMonthId {
  const p = computeDailyPanchang(dateISO, lat, lng, ianaTz, { detail: false });
  return LUNAR_MONTHS[p.masa.amanta];
}

/** Named festivals for a lunar day. None in an adhika month. */
function festivalsFor(
  masa: Pick<Masa, "amanta" | "adhika">,
  tithiIndex: number,
  rules?: FestivalRule[]
): FestivalMatch[] {
  if (masa.adhika) return [];
  return matchFestivalRules(
    LUNAR_MONTHS[masa.amanta],
    pakshaOf(tithiIndex),
    tithiNumberOf(tithiIndex),
    rules
  );
}

/** Named festivals kept today (see DailyPanchang.observes). */
export function festivalsForDailyPanchang(p: DailyPanchang): FestivalMatch[] {
  const rules = loadFestivalRules();
  return p.observes.flatMap((o) => festivalsFor(o.masa, o.tithiIndex, rules));
}

/** Observances that a lunar day (one tithi) carries. */
function lunarObservances(
  date: string,
  tithiIndex: number,
  masa: Masa,
  rules: FestivalRule[]
): Observance[] {
  const out: Observance[] = [];
  const ekadashi = ekadashiFor(masa, tithiIndex);
  if (ekadashi) {
    out.push({
      date,
      kind: "ekadashi",
      label: ekadashi.nameEn,
      labelHi: ekadashi.nameHi,
      ekadashiId: ekadashi.id,
    });
  }
  if (tithiIndex === 14) {
    out.push({
      date,
      kind: "purnima",
      label: `${masa.nameEn} Purnima`,
      labelHi: `${masa.nameHi} पूर्णिमा`,
    });
  }
  if (tithiIndex === 29) {
    out.push({
      date,
      kind: "amavasya",
      label: `${masa.nameEn} Amavasya`,
      labelHi: `${masa.nameHi} अमावस्या`,
    });
  }
  for (const fest of festivalsFor(masa, tithiIndex, rules)) {
    out.push({
      date,
      kind: "festival",
      label: fest.labelEn,
      labelHi: fest.labelHi,
      festivalId: fest.id,
      practiceHint: fest.practiceHint,
      verseRef: fest.verseRef,
    });
  }
  return out;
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

  const dayCount = start.daysInMonth!;
  // The day before the 1st seeds the sankranti check: an ingress between its
  // sunrise and the 1st's belongs to the 1st.
  const scan = Array.from({ length: dayCount + 1 }, (_, i) =>
    computeDailyPanchang(
      start.plus({ days: i - 1 }).toISODate()!,
      lat,
      lng,
      ianaTz,
      { detail: false }
    )
  );

  const days: MonthPanchang["days"] = [];
  const observances: Observance[] = [];
  const lunarMonths: CalendarLunarMonth[] = [];
  const rules = loadFestivalRules();

  for (let i = 1; i <= dayCount; i++) {
    const prev = scan[i - 1];
    const p = scan[i];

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

    const last = lunarMonths[lunarMonths.length - 1];
    if (!last || last.nameEn !== p.masa.nameEn) {
      lunarMonths.push({
        from: p.date,
        nameEn: p.masa.nameEn,
        nameHi: p.masa.nameHi,
        adhika: p.masa.adhika,
      });
    }

    for (const o of p.observes) {
      observances.push(...lunarObservances(p.date, o.tithiIndex, o.masa, rules));
    }

    const sunSign = signOf(p.sunLongitude);
    if (sunSign !== signOf(prev.sunLongitude)) {
      observances.push({
        date: p.date,
        kind: "sankranti",
        label: `${SANKRANTI_NAME[sunSign] ?? sunSign} Sankranti`,
        labelHi: `${SIGN_LABELS[sunSign as SignId]?.hi ?? sunSign} संक्रांति`,
      });
    }
  }

  return { month, ianaTz, days, observances, lunarMonths };
}
