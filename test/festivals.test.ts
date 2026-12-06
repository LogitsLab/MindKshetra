import { describe, it, expect } from "vitest";
import {
  computeMonthPanchang,
  festivalsForDailyPanchang,
  loadFestivalRules,
  matchFestivalRules,
  resolveAmantaMonth,
} from "@/lib/astrology/festivals";
import { computeDailyPanchang } from "@/lib/astrology/daily-panchang";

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
