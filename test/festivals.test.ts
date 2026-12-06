import { DateTime } from "luxon";
import { beforeAll, describe, it, expect } from "vitest";
import {
  computeMonthPanchang,
  festivalsForDailyPanchang,
  loadFestivalRules,
  matchFestivalRules,
  resolveAmantaMonth,
} from "@/lib/astrology/festivals";
import { computeDailyPanchang } from "@/lib/astrology/daily-panchang";
import { LUNAR_MONTH_IDS } from "@/lib/astrology/masa";
import {
  calcPlanetLongitude,
  getEphemerisMode,
  utcPartsToJd,
} from "@/lib/astrology/swe";

const DELHI = { lat: 28.6139, lng: 77.209, tz: "Asia/Kolkata" };

describe("named festival rules", () => {
  it("loads a short curated rule table without Gregorian dates", () => {
    const rules = loadFestivalRules();
    expect(rules.length).toBeGreaterThanOrEqual(3);
    expect(rules.length).toBeLessThanOrEqual(5);
    expect(rules.every((r) => r.lunarMonth && r.paksha && r.tithi)).toBe(true);
    expect(JSON.stringify(rules)).not.toMatch(/\d{4}-\d{2}-\d{2}/);
  });

  it("matches Gita Jayanti on Margashirsha Shukla Ekadashi via ephemeris", () => {
    // Civil date is only in the test — the rule table stays lunar-keyed.
    const date = "2025-12-01";
    const p = computeDailyPanchang(date, DELHI.lat, DELHI.lng, DELHI.tz);
    expect(p.tithiIndex).toBe(10);
    const month = resolveAmantaMonth(date, DELHI.lat, DELHI.lng, DELHI.tz);
    expect(month).toBe("margashirsha");
    const hits = matchFestivalRules(month, "shukla", 11);
    expect(hits.map((h) => h.id)).toContain("gita-jayanti");
  }, 30_000);

  it("surfaces named festivals in the month observance list", () => {
    const cal = computeMonthPanchang("2025-12", DELHI.lat, DELHI.lng, DELHI.tz);
    const gita = cal.observances.find(
      (o) => o.kind === "festival" && o.festivalId === "gita-jayanti"
    );
    expect(gita).toBeTruthy();
    expect(gita!.label).toBe("Gita Jayanti");
  }, 60_000);
});

describe("named lunar days", () => {
  it("names Ekadashis, Purnima and Amavasya in English and Hindi", () => {
    const cal = computeMonthPanchang("2025-12", DELHI.lat, DELHI.lng, DELHI.tz);
    const ek = cal.observances.filter((o) => o.kind === "ekadashi");
    expect(ek.map((o) => o.ekadashiId)).toEqual([
      "mokshada",
      "saphala",
      "pausha-putrada",
    ]);
    expect(ek[0].label).toBe("Mokshada Ekadashi");
    expect(ek[0].labelHi).toBe("मोक्षदा एकादशी");
    const purnima = cal.observances.find((o) => o.kind === "purnima")!;
    expect(purnima.label).toBe("Margashirsha Purnima");
    expect(purnima.labelHi).toBe("मार्गशीर्ष पूर्णिमा");
    // Every observance carries a Hindi label.
    expect(cal.observances.every((o) => o.labelHi.length > 0)).toBe(true);
    expect(cal.lunarMonths.map((m) => m.nameEn)).toEqual([
      "Margashirsha",
      "Pausha",
    ]);
  }, 30_000);

  it("keeps two Ekadashis a fortnight apart across a year, none lost", () => {
    // Kshaya Ekadashis (2026-07-10, 2026-11-20) used to vanish; repeated ones
    // (2026-05-26/27) used to be listed twice.
    const dates: string[] = [];
    for (let m = 1; m <= 12; m++) {
      const cal = computeMonthPanchang(
        `2026-${String(m).padStart(2, "0")}`,
        DELHI.lat,
        DELHI.lng,
        DELHI.tz
      );
      for (const o of cal.observances) {
        if (o.kind === "ekadashi") dates.push(o.date);
      }
    }
    // A civil year holds 24 or 25; 2026's include the adhika Padmini and Parama.
    expect(dates).toHaveLength(24);
    for (let i = 1; i < dates.length; i++) {
      const gap = (Date.parse(dates[i]) - Date.parse(dates[i - 1])) / 86_400_000;
      expect(gap).toBeGreaterThanOrEqual(12);
      expect(gap).toBeLessThanOrEqual(17);
    }
    expect(dates).toContain("2026-07-10");
    expect(dates).toContain("2026-11-20");
    expect(dates.filter((d) => d.startsWith("2026-05-2"))).toEqual(["2026-05-26"]);
  }, 60_000);

  it("keeps festivals out of the adhika month", () => {
    const may = computeMonthPanchang("2026-05", DELHI.lat, DELHI.lng, DELHI.tz);
    const june = computeMonthPanchang("2026-06", DELHI.lat, DELHI.lng, DELHI.tz);
    expect(may.lunarMonths.some((m) => m.adhika)).toBe(true);
    const adhikaDays = [...may.observances, ...june.observances].filter(
      (o) => o.date >= "2026-05-17" && o.date <= "2026-06-15"
    );
    expect(adhikaDays.some((o) => o.kind === "festival")).toBe(false);
    expect(
      adhikaDays.filter((o) => o.kind === "ekadashi").map((o) => o.ekadashiId)
    ).toEqual(["padmini", "parama"]);
  }, 30_000);

  it("finds the day's festivals from the same rule as the month", () => {
    const p = computeDailyPanchang("2026-12-20", DELHI.lat, DELHI.lng, DELHI.tz);
    expect(festivalsForDailyPanchang(p).map((f) => f.id)).toEqual(["gita-jayanti"]);
  });
});

describe("computeMonthPanchang", () => {
  it("finds Makara Sankranti in January 2026 on the traditional date", () => {
    const cal = computeMonthPanchang("2026-01", DELHI.lat, DELHI.lng, DELHI.tz);
    const sankranti = cal.observances.filter((o) => o.kind === "sankranti");
    expect(sankranti).toHaveLength(1);
    expect(sankranti[0].label).toBe("Makara Sankranti");
    // Sidereal Capricorn ingress lands Jan 14/15 (the sunrise after ingress).
    expect(["2026-01-14", "2026-01-15"]).toContain(sankranti[0].date);
  }, 30_000);

  it("finds a sane count of lunar observances in a month", () => {
    const cal = computeMonthPanchang("2026-09", DELHI.lat, DELHI.lng, DELHI.tz);
    const kinds = (kind: string) =>
      cal.observances.filter((o) => o.kind === kind);
    expect(kinds("ekadashi").length).toBeGreaterThanOrEqual(1);
    expect(kinds("ekadashi").length).toBeLessThanOrEqual(3);
    expect(kinds("purnima").length).toBeGreaterThanOrEqual(1);
    expect(kinds("purnima").length).toBeLessThanOrEqual(2);
    expect(kinds("amavasya").length).toBeGreaterThanOrEqual(1);
    expect(kinds("amavasya").length).toBeLessThanOrEqual(2);
    expect(cal.days).toHaveLength(30);
  }, 30_000);

  it("pins the eclipse Amavasya of 2026-08-12 in the month view", () => {
    const cal = computeMonthPanchang("2026-08", DELHI.lat, DELHI.lng, DELHI.tz);
    const amavasya = cal.observances.find(
      (o) => o.kind === "amavasya" && o.date === "2026-08-12"
    );
    expect(amavasya).toBeTruthy();
  }, 30_000);

  it("neither loses nor duplicates a sankranti across a month boundary", () => {
    // The ingress detector is seeded from the previous month's last sunrise;
    // an unseeded scan dropped any ingress landing between that sunrise and
    // the 1st's sunrise from BOTH months. Dec 2025 + Jan 2026 must yield
    // exactly Dhanu (mid-Dec) + Makara (mid-Jan) — nothing lost at the seam,
    // nothing double-counted.
    const dec = computeMonthPanchang("2025-12", DELHI.lat, DELHI.lng, DELHI.tz);
    const jan = computeMonthPanchang("2026-01", DELHI.lat, DELHI.lng, DELHI.tz);
    const sankrantis = [...dec.observances, ...jan.observances].filter(
      (o) => o.kind === "sankranti"
    );
    expect(sankrantis).toHaveLength(2);
    expect(sankrantis.map((o) => o.label).sort()).toEqual([
      "Dhanu Sankranti",
      "Makara Sankranti",
    ]);
  }, 90_000);
});

/*
 * 2026–2030 at New Delhi. Months are named from the sidereal sun at the new
 * moon that opens them (lib/astrology/masa.ts); naming them from the sun at
 * the amavasya day's sunrise once lost Gita Jayanti 2028 (16 Nov 2028: the
 * sun enters Vrischika after sunrise, before the new moon) and matched Rama
 * Navami twice in 2029 (adhika Chaitra). These checks read the engine only
 * through its public output and find the new moons independently of it.
 *
 * Swiss, not Moshier: some fixtures sit within minutes of a sign boundary
 * (2029's Mesha sankranti is ~44 min after the 13/14 Apr new moon).
 */
const JD_UNIX_EPOCH = 2_440_587.5;
const DAY_MS = 86_400_000;
const norm = (x: number) => ((x % 360) + 360) % 360;
const sunAt = (jd: number) => calcPlanetLongitude(jd, "sun").longitude;
const signAt = (jd: number) => Math.floor(norm(sunAt(jd)) / 30);
const elongationAt = (jd: number) =>
  norm(calcPlanetLongitude(jd, "moon").longitude - sunAt(jd));
const jdToMs = (jd: number) => (jd - JD_UNIX_EPOCH) * DAY_MS;
const masaOn = (date: string) =>
  computeDailyPanchang(date, DELHI.lat, DELHI.lng, DELHI.tz, { detail: false }).masa;

/**
 * Every new moon in [from, to), independently of the engine: 6-hour steps
 * until the elongation drops (it only grows, so a drop is the 360°→0° wrap),
 * then 30 halvings.
 */
function newMoonsBetween(from: string, to: string): number[] {
  const [fy, fm, fd] = from.split("-").map(Number);
  const [ty, tm, td] = to.split("-").map(Number);
  let jd = utcPartsToJd(fy, fm, fd, 0, 0, 0).jdUt;
  const end = utcPartsToJd(ty, tm, td, 0, 0, 0).jdUt;
  const out: number[] = [];
  let prev = elongationAt(jd);
  while (jd < end) {
    const next = jd + 0.25;
    const e = elongationAt(next);
    if (e < prev) {
      let lo = jd;
      let hi = next;
      for (let i = 0; i < 30; i++) {
        const mid = (lo + hi) / 2;
        if (elongationAt(mid) > 180) lo = mid;
        else hi = mid;
      }
      out.push(hi);
    }
    prev = e;
    jd = next;
  }
  return out;
}

/** The New Delhi civil date of the first sunrise after `jd`. */
function firstSunriseDateAfter(jd: number): string {
  let d = DateTime.fromMillis(jdToMs(jd), { zone: DELHI.tz }).startOf("day");
  for (;;) {
    const p = computeDailyPanchang(d.toISODate()!, DELHI.lat, DELHI.lng, DELHI.tz, {
      detail: false,
    });
    if (DateTime.fromISO(p.sunrise!).toMillis() > jdToMs(jd)) return p.date;
    d = d.plus({ days: 1 });
  }
}

/** Festival dates by id from the month calendar, months inclusive. */
function festivalDates(fromMonth: string, toMonth: string) {
  const byId: Record<string, string[]> = {};
  let m = DateTime.fromISO(`${fromMonth}-01`);
  const end = DateTime.fromISO(`${toMonth}-01`);
  while (m <= end) {
    const cal = computeMonthPanchang(m.toFormat("yyyy-MM"), DELHI.lat, DELHI.lng, DELHI.tz);
    for (const o of cal.observances) {
      if (o.kind === "festival") (byId[o.festivalId!] ??= []).push(o.date);
    }
    m = m.plus({ months: 1 });
  }
  return byId;
}

describe("lunar months and festivals, 2026–2030", () => {
  beforeAll(() => {
    expect(getEphemerisMode()).toBe("swiss");
  });

  it("names every lunation from the sun at its opening new moon, adhika when no sankranti", () => {
    // One lunation either side so the first and last pairs are bounded.
    const nms = newMoonsBetween("2025-12-01", "2031-01-31");
    const adhika: string[] = [];
    let checked = 0;
    for (let i = 1; i < nms.length - 1; i++) {
      const year = DateTime.fromMillis(jdToMs(nms[i]), { zone: DELHI.tz }).year;
      if (year < 2026 || year > 2030) continue;
      const sign = signAt(nms[i]);
      const opens = firstSunriseDateAfter(nms[i]);
      const masa = masaOn(opens);
      expect(`${opens} ${LUNAR_MONTH_IDS[masa.amanta]}`).toBe(
        `${opens} ${LUNAR_MONTH_IDS[(sign + 1) % 12]}`
      );
      expect(`${opens} adhika=${masa.adhika}`).toBe(
        `${opens} adhika=${sign === signAt(nms[i + 1])}`
      );
      if (masa.adhika) adhika.push(`${opens} ${LUNAR_MONTH_IDS[masa.amanta]}`);
      // The day before (its sunrise precedes this new moon) ends the
      // previous lunation, amavasya days included.
      const before = DateTime.fromISO(opens).minus({ days: 1 }).toISODate()!;
      expect(`${before} ${LUNAR_MONTH_IDS[masaOn(before).amanta]}`).toBe(
        `${before} ${LUNAR_MONTH_IDS[(signAt(nms[i - 1]) + 1) % 12]}`
      );
      // No kshaya month in range: the sun moves at most one sign per lunation.
      expect((signAt(nms[i + 1]) - sign + 12) % 12).toBeLessThanOrEqual(1);
      checked++;
    }
    expect(checked).toBeGreaterThanOrEqual(61);
    expect(adhika).toEqual(["2026-05-17 jyeshtha", "2029-03-16 chaitra"]);
    // Last adhika day, then the first nija day, of each.
    expect(masaOn("2026-06-15")).toMatchObject({ amantaNameEn: "Adhika Jyeshtha", adhika: true });
    expect(masaOn("2026-06-16")).toMatchObject({ amantaNameEn: "Jyeshtha", adhika: false });
    expect(masaOn("2029-04-13")).toMatchObject({ amantaNameEn: "Adhika Chaitra", adhika: true });
    expect(masaOn("2029-04-14")).toMatchObject({ amantaNameEn: "Chaitra", adhika: false });
  }, 120_000);

  it("opens Margashirsha 2028 after the 16 Nov new moon, though the sun changed sign before it", () => {
    // Sun enters Vrischika at ~02:31Z, after Delhi sunrise; new moon 13:18Z.
    const nm = newMoonsBetween("2028-11-15", "2028-11-18");
    expect(nm).toHaveLength(1);
    expect(signAt(nm[0])).toBe(7); // Vrischika
    const amavasya = computeDailyPanchang("2028-11-16", DELHI.lat, DELHI.lng, DELHI.tz);
    expect(Math.floor(amavasya.sunLongitude / 30)).toBe(6); // still Tula at sunrise
    expect(amavasya.isAmavasya).toBe(true);
    // The amavasya day still ends Kartika; the next day opens Margashirsha.
    expect(resolveAmantaMonth("2028-11-16", DELHI.lat, DELHI.lng, DELHI.tz)).toBe("kartika");
    expect(resolveAmantaMonth("2028-11-17", DELHI.lat, DELHI.lng, DELHI.tz)).toBe(
      "margashirsha"
    );

    // Published: dekhopanchang.com and vedicmarga.com list 27 Nov 2028.
    const cal = computeMonthPanchang("2028-11", DELHI.lat, DELHI.lng, DELHI.tz);
    const hits = cal.observances.filter((o) => o.festivalId === "gita-jayanti");
    expect(hits.map((o) => o.date)).toEqual(["2028-11-27"]);
    const p = computeDailyPanchang("2028-11-27", DELHI.lat, DELHI.lng, DELHI.tz);
    expect(festivalsForDailyPanchang(p).map((f) => f.id)).toEqual(["gita-jayanti"]);
  }, 30_000);

  it("keeps festivals out of the adhika month: one Rama Navami in 2029, in nija Chaitra", () => {
    // Matching both lunations once gave 2029-03-24 (adhika) and 2029-04-23.
    // Published dates for 2029 are 22/23 April (madhyahna vs sunrise rule).
    const p = computeDailyPanchang("2029-03-24", DELHI.lat, DELHI.lng, DELHI.tz);
    expect(p.masa).toMatchObject({ amantaNameEn: "Adhika Chaitra", adhika: true });
    expect(festivalsForDailyPanchang(p)).toEqual([]);
    expect(festivalDates("2029-03", "2029-04")["rama-navami"]).toEqual(["2029-04-23"]);
  }, 60_000);

  it("puts each named festival exactly once in every year", () => {
    // Holds for the current rules (none in Pausha/Magha, whose lunations
    // straddle 1 January). A rule added there would need lunar-year keys.
    const byId = festivalDates("2026-01", "2030-12");
    for (const id of loadFestivalRules().map((r) => r.id)) {
      const years = (byId[id] ?? []).map((date) => date.slice(0, 4));
      expect(`${id}: ${years.join(",")}`).toBe(`${id}: 2026,2027,2028,2029,2030`);
    }
    expect(byId).toEqual({
      "rama-navami": ["2026-03-27", "2027-04-15", "2028-04-04", "2029-04-23", "2030-04-12"],
      "guru-purnima": ["2026-07-29", "2027-07-18", "2028-07-06", "2029-07-25", "2030-07-15"],
      "krishna-janmashtami": [
        "2026-09-04",
        "2027-08-25",
        "2028-08-13",
        "2029-09-01",
        "2030-08-21",
      ],
      "gita-jayanti": ["2026-12-20", "2027-12-09", "2028-11-27", "2029-12-16", "2030-12-05"],
    });
  }, 120_000);
});
