import { describe, expect, it } from "vitest";
import {
  ekadashiFor,
  masaAt,
  masaFrom,
  newMoonNear,
  samvatFor,
} from "@/lib/astrology/masa";
import { computeDailyPanchang } from "@/lib/astrology/daily-panchang";
import { utcPartsToJd } from "@/lib/astrology/swe";

/**
 * Lunar months come from the ephemeris: anchors are astronomy (the eclipse
 * new moon of 2026-08-12) and calendar facts that follow from it (the 2026
 * adhika Jyeshtha, Gita Jayanti in Margashirsha), not a copied almanac.
 */
const DELHI = { lat: 28.6139, lng: 77.209, tz: "Asia/Kolkata" };

function jd(iso: string): number {
  const d = new Date(iso);
  return utcPartsToJd(
    d.getUTCFullYear(),
    d.getUTCMonth() + 1,
    d.getUTCDate(),
    d.getUTCHours(),
    d.getUTCMinutes(),
    d.getUTCSeconds()
  ).jdUt;
}

describe("newMoonNear", () => {
  it("lands on the 2026-08-12 eclipse new moon from either side", () => {
    // Conjunction ~17:37 UT; the eclipse maximum is ~17:46 UT.
    const target = jd("2026-08-12T17:37:00Z");
    const before = newMoonNear(jd("2026-08-20T00:00:00Z"), -1);
    const after = newMoonNear(jd("2026-08-01T00:00:00Z"), 1);
    expect(Math.abs(before - target) * 1440).toBeLessThan(20);
    // The same conjunction from either side, to well under a minute.
    expect(Math.abs(after - before) * 1440).toBeLessThan(0.1);
  });

  it("never returns a new moon on the wrong side of the instant", () => {
    const at = jd("2026-08-12T17:00:00Z");
    expect(newMoonNear(at, -1)).toBeLessThan(at);
    expect(newMoonNear(at, 1)).toBeGreaterThan(at);
  });
});

describe("masaAt", () => {
  const at = (date: string) =>
    computeDailyPanchang(date, DELHI.lat, DELHI.lng, DELHI.tz, { detail: false })
      .masa;

  it("names Gita Jayanti's month Margashirsha", () => {
    const m = at("2025-12-01");
    expect(m.amantaNameEn).toBe("Margashirsha");
    expect(m.nameEn).toBe("Margashirsha");
    expect(m.adhika).toBe(false);
  });

  it("finds the 2026 adhika Jyeshtha (no sankranti inside it)", () => {
    for (const date of ["2026-05-20", "2026-06-10"]) {
      const m = at(date);
      expect(m.adhika).toBe(true);
      expect(m.nameEn).toBe("Adhika Jyeshtha");
      expect(m.nameHi).toBe("अधिक ज्येष्ठ");
    }
    const nija = at("2026-06-20");
    expect(nija.adhika).toBe(false);
    expect(nija.nameEn).toBe("Jyeshtha");
  });

  it("gives the dark half the next month's purnimanta name", () => {
    // Janmashtami 2026: amanta Shravana, purnimanta Bhadrapada.
    const m = at("2026-09-04");
    expect(m.amantaNameEn).toBe("Shravana");
    expect(m.nameEn).toBe("Bhadrapada");
  });

  it("reads the instant, not the civil date", () => {
    const m = masaAt(jd("2026-08-12T17:00:00Z"));
    const n = masaAt(jd("2026-08-12T18:30:00Z"));
    expect(n.amanta).toBe((m.amanta + 1) % 12);
  });
});

describe("samvatFor", () => {
  it("turns the year at Chaitra, not January", () => {
    expect(samvatFor(2026, 1, 9)).toEqual({ vikram: 2082, shaka: 1947 });
    expect(samvatFor(2026, 3, 11)).toEqual({ vikram: 2082, shaka: 1947 });
    expect(samvatFor(2026, 4, 0)).toEqual({ vikram: 2083, shaka: 1948 });
    expect(samvatFor(2026, 12, 8)).toEqual({ vikram: 2083, shaka: 1948 });
  });
});

describe("ekadashiFor", () => {
  const plain = (amanta: number) => masaFrom(amanta, amanta, false);

  it("names both Ekadashis of a month in English and Hindi", () => {
    expect(ekadashiFor(plain(8), 10)).toEqual({
      id: "mokshada",
      nameEn: "Mokshada Ekadashi",
      nameHi: "मोक्षदा एकादशी",
    });
    // The dark half after amanta Kartika is purnimanta Margashirsha.
    expect(ekadashiFor(plain(7), 25)?.id).toBe("utpanna");
    expect(ekadashiFor(plain(2), 10)?.id).toBe("nirjala");
  });

  it("uses Padmini and Parama in an adhika month", () => {
    const adhika = masaFrom(2, 2, true);
    expect(ekadashiFor(adhika, 10)?.id).toBe("padmini");
    expect(ekadashiFor(adhika, 25)?.id).toBe("parama");
  });

  it("is null on any other tithi", () => {
    for (const t of [0, 9, 11, 14, 24, 26, 29]) {
      expect(ekadashiFor(plain(0), t)).toBeNull();
    }
  });
});
