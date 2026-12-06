import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import namesData from "@/data/ekadashi-names.json";
import slokas from "@/data/slokas.json";
import {
  EKADASHI_COPY,
  ekadashiMonthLine,
  ekText,
  LUNAR_MONTH_LABELS,
} from "@/components/festival/ekadashiCopy";
import {
  ekadashiGraph,
  ekadashiIndexDescription,
  ekadashiIndexMetadata,
  ekadashiIndexTitle,
  ekadashiYearDescription,
  ekadashiYearMetadata,
  ekadashiYearTitle,
} from "@/components/festival/ekadashiSeo";
import { computeDailyPanchang } from "@/lib/astrology/daily-panchang";
import { computeMonthPanchang } from "@/lib/astrology/festivals";
import { resolveIanaTz } from "@/lib/astrology/geo";
import { getEphemerisMode } from "@/lib/astrology/swe";
import {
  EKADASHI_PLACE,
  ekadashisForYear,
  ekadashiYear,
  isUpcomingEkadashi,
  upcomingEkadashis,
  type EkadashiDay,
} from "@/lib/ekadashi";
import {
  ADHIKA_EKADASHI_NAMES,
  AMANTA_MONTHS,
  ekadashiName,
  EKADASHI_NAMES,
  purnimantaMonthOf,
} from "@/lib/ekadashi-names";
import { EKADASHI_TZ, ekadashiPageYears, ekadashiToday } from "@/lib/ekadashi-years";
import { computeNextGitaJayanti } from "@/lib/gita-jayanti";
import { HINDI_TWIN_ROUTES, hasHindiTwin, localizeHref } from "@/lib/i18n-routes";

const DEVANAGARI = /[ऀ-ॿ]/;
const BRAND_SUFFIX = " · MindKshetra".length;
const corpus = slokas as Array<{
  id: number;
  chapter: number;
  verse_number: number;
  hindi_translation: string;
}>;
const allNames = [...EKADASHI_NAMES, ...ADHIKA_EKADASHI_NAMES];

describe("Ekadashi names table", () => {
  it("names every amanta month in both pakshas exactly once, in English and Hindi", () => {
    expect(EKADASHI_NAMES).toHaveLength(24);
    for (const month of AMANTA_MONTHS) {
      for (const paksha of ["shukla", "krishna"] as const) {
        const hits = EKADASHI_NAMES.filter((n) => n.month === month && n.paksha === paksha);
        expect(hits, `${month} ${paksha}`).toHaveLength(1);
      }
    }
    for (const n of allNames) {
      expect(n.nameEn).toMatch(/^[A-Z][A-Za-z ]+ Ekadashi$/);
      expect(DEVANAGARI.test(n.nameEn)).toBe(false);
      expect(n.nameHi).toMatch(/^[ऀ-ॿ ]+ एकादशी$/);
      expect(n.alsoKnownAsHi).toHaveLength(n.alsoKnownAsEn.length);
      for (const aka of n.alsoKnownAsHi) expect(aka).toMatch(DEVANAGARI);
      // A note is written in both languages or not at all.
      expect(n.noteEn === null).toBe(n.noteHi === null);
      if (n.noteHi) expect(n.noteHi).toMatch(DEVANAGARI);
    }
    expect(new Set(EKADASHI_NAMES.map((n) => n.nameEn)).size).toBe(24);
    expect(new Set(EKADASHI_NAMES.map((n) => n.nameHi)).size).toBe(24);
  });

  it("keys krishna-paksha names by the amanta month, one before the purnimanta name", () => {
    for (const n of EKADASHI_NAMES) {
      expect(n.purnimantaMonth, n.nameEn).toBe(purnimantaMonthOf(n.month, n.paksha));
    }
    // Quoted purnimanta: Margashirsha Krishna = Utpanna; amanta: Kartika Krishna.
    expect(ekadashiName("kartika", "krishna")?.nameEn).toBe("Utpanna Ekadashi");
    expect(ekadashiName("margashirsha", "shukla")?.nameEn).toBe("Mokshada Ekadashi");
    expect(ekadashiName("margashirsha", "krishna")?.nameEn).toBe("Saphala Ekadashi");
    expect(ekadashiName("phalguna", "krishna")?.nameEn).toBe("Papmochani Ekadashi");
    expect(ekadashiName("jyeshtha", "shukla")?.nameEn).toBe("Nirjala Ekadashi");
    expect(ekadashiName("ashadha", "shukla")?.nameEn).toBe("Devshayani Ekadashi");
    expect(ekadashiName("kartika", "shukla")?.nameEn).toBe("Devutthana Ekadashi");
    expect(purnimantaMonthOf("phalguna", "krishna")).toBe("chaitra");
  });

  it("names the adhika month's Ekadashis Padmini and Parama", () => {
    expect(ekadashiName("jyeshtha", "shukla", true)?.nameEn).toBe("Padmini Ekadashi");
    expect(ekadashiName("chaitra", "krishna", true)?.nameEn).toBe("Parama Ekadashi");
    expect(ADHIKA_EKADASHI_NAMES.map((n) => n.paksha).sort()).toEqual(["krishna", "shukla"]);
  });

  it("asks for cultural review and states its month convention", () => {
    expect(namesData._comment).toMatch(/cultural review/i);
    expect(namesData.convention).toBe("amanta");
    expect(namesData._convention).toMatch(/purnimanta/);
  });

  it("pairs every Ekadashi with a valid verse, looked up by position in data/slokas.json", () => {
    for (const n of allNames) {
      const [chapter, verse] = n.verseRef.split(".").map(Number);
      const index = corpus.findIndex((s) => s.chapter === chapter && s.verse_number === verse);
      expect(index, n.verseRef).toBeGreaterThanOrEqual(0);
      // Ids are 1-based positions: /sloka/<id>.
      expect(corpus[index].id).toBe(index + 1);
      // A shared passage translation would preview a neighbouring verse.
      expect(corpus[index].hindi_translation, n.verseRef).not.toMatch(/^\s*[।|]{1,2}\s*\d+\.\d+/);
    }
    expect(ekadashiName("margashirsha", "krishna")?.verseRef).toBe("2.47");
    const day = ekadashisForYear(2027).find((d) => d.nameEn === "Saphala Ekadashi");
    expect(day?.verse).toMatchObject({ id: 94, ref: "2.47" });
  }, 30_000);
});

/** [date, amanta month, paksha, name, sunrise] as the engine computes them. */
type Row = [string, string, string, string, EkadashiDay["sunrise"]];

const row = (d: EkadashiDay): Row => [d.date, d.month, d.paksha, d.nameEn, d.sunrise];

// A Gregorian year holds 24 or 25 Ekadashi tithis (rarely 26) whether or not
// it has an adhika month: the adhika month renames two of them. 2026's
// adhika Jyeshtha brings Padmini and Parama; Pausha Putrada and Saphala fall
// on 2025-12-30 and 2027-01-03 instead. 2027 has Saphala at both ends.
const EXPECTED_2026: Row[] = [
  ["2026-01-14", "pausha", "krishna", "Shattila Ekadashi", "one"],
  ["2026-01-29", "magha", "shukla", "Jaya Ekadashi", "one"],
  ["2026-02-13", "magha", "krishna", "Vijaya Ekadashi", "one"],
  ["2026-02-27", "phalguna", "shukla", "Amalaki Ekadashi", "one"],
  ["2026-03-15", "phalguna", "krishna", "Papmochani Ekadashi", "one"],
  ["2026-03-29", "chaitra", "shukla", "Kamada Ekadashi", "one"],
  ["2026-04-13", "chaitra", "krishna", "Varuthini Ekadashi", "one"],
  ["2026-04-27", "vaishakha", "shukla", "Mohini Ekadashi", "one"],
  ["2026-05-13", "vaishakha", "krishna", "Apara Ekadashi", "one"],
  ["2026-05-26", "jyeshtha", "shukla", "Padmini Ekadashi", "two"],
  ["2026-06-11", "jyeshtha", "krishna", "Parama Ekadashi", "one"],
  ["2026-06-25", "jyeshtha", "shukla", "Nirjala Ekadashi", "one"],
  ["2026-07-10", "jyeshtha", "krishna", "Yogini Ekadashi", "none"],
  ["2026-07-25", "ashadha", "shukla", "Devshayani Ekadashi", "one"],
  ["2026-08-09", "ashadha", "krishna", "Kamika Ekadashi", "one"],
  ["2026-08-23", "shravana", "shukla", "Shravana Putrada Ekadashi", "one"],
  ["2026-09-07", "shravana", "krishna", "Aja Ekadashi", "one"],
  ["2026-09-22", "bhadrapada", "shukla", "Parivartini Ekadashi", "one"],
  ["2026-10-06", "bhadrapada", "krishna", "Indira Ekadashi", "one"],
  ["2026-10-22", "ashvina", "shukla", "Papankusha Ekadashi", "one"],
  ["2026-11-05", "ashvina", "krishna", "Rama Ekadashi", "one"],
  ["2026-11-20", "kartika", "shukla", "Devutthana Ekadashi", "none"],
  ["2026-12-04", "kartika", "krishna", "Utpanna Ekadashi", "one"],
  ["2026-12-20", "margashirsha", "shukla", "Mokshada Ekadashi", "one"],
];

const EXPECTED_2027: Row[] = [
  ["2027-01-03", "margashirsha", "krishna", "Saphala Ekadashi", "one"],
  ["2027-01-19", "pausha", "shukla", "Pausha Putrada Ekadashi", "one"],
  ["2027-02-02", "pausha", "krishna", "Shattila Ekadashi", "one"],
  ["2027-02-17", "magha", "shukla", "Jaya Ekadashi", "one"],
  ["2027-03-03", "magha", "krishna", "Vijaya Ekadashi", "two"],
  ["2027-03-18", "phalguna", "shukla", "Amalaki Ekadashi", "one"],
  ["2027-04-02", "phalguna", "krishna", "Papmochani Ekadashi", "one"],
  ["2027-04-17", "chaitra", "shukla", "Kamada Ekadashi", "one"],
  ["2027-05-02", "chaitra", "krishna", "Varuthini Ekadashi", "one"],
  ["2027-05-16", "vaishakha", "shukla", "Mohini Ekadashi", "one"],
  ["2027-06-01", "vaishakha", "krishna", "Apara Ekadashi", "one"],
  ["2027-06-14", "jyeshtha", "shukla", "Nirjala Ekadashi", "one"],
  ["2027-06-30", "jyeshtha", "krishna", "Yogini Ekadashi", "one"],
  ["2027-07-14", "ashadha", "shukla", "Devshayani Ekadashi", "one"],
  ["2027-07-29", "ashadha", "krishna", "Kamika Ekadashi", "none"],
  ["2027-08-12", "shravana", "shukla", "Shravana Putrada Ekadashi", "one"],
  ["2027-08-28", "shravana", "krishna", "Aja Ekadashi", "one"],
  ["2027-09-11", "bhadrapada", "shukla", "Parivartini Ekadashi", "one"],
  ["2027-09-26", "bhadrapada", "krishna", "Indira Ekadashi", "one"],
  ["2027-10-11", "ashvina", "shukla", "Papankusha Ekadashi", "one"],
  ["2027-10-25", "ashvina", "krishna", "Rama Ekadashi", "one"],
  ["2027-11-10", "kartika", "shukla", "Devutthana Ekadashi", "one"],
  ["2027-11-24", "kartika", "krishna", "Utpanna Ekadashi", "one"],
  ["2027-12-09", "margashirsha", "shukla", "Mokshada Ekadashi", "one"],
  ["2027-12-23", "margashirsha", "krishna", "Saphala Ekadashi", "one"],
];

describe("Ekadashis for a year (festival engine, New Delhi)", () => {
  const { lat, lng } = EKADASHI_PLACE;

  it("computes under Swiss Ephemeris, for the /panchang sky", () => {
    ekadashisForYear(2026);
    expect(getEphemerisMode()).toBe("swiss");
    expect(EKADASHI_PLACE).toEqual({ lat: 28.6139, lng: 77.209 });
    expect(resolveIanaTz(lat, lng)).toBe(EKADASHI_TZ);
  }, 30_000);

  for (const [year, expected] of [
    [2026, EXPECTED_2026],
    [2027, EXPECTED_2027],
  ] as const) {
    it(`lists ${expected.length} Ekadashis in ${year}, in order, without duplicates`, () => {
      const days = ekadashisForYear(year);
      expect(days.map(row)).toEqual(expected);
      expect(days.length).toBeGreaterThanOrEqual(24);
      expect(days.length).toBeLessThanOrEqual(26);
      for (let i = 1; i < days.length; i++) {
        expect(days[i].date > days[i - 1].date, days[i].date).toBe(true);
        // Every Ekadashi tithi is accounted for: the pakshas alternate.
        expect(days[i].paksha).not.toBe(days[i - 1].paksha);
      }
      expect(new Set(days.map((d) => d.date)).size).toBe(days.length);
      for (const d of days) expect(d.date.startsWith(`${year}-`)).toBe(true);
    }, 30_000);
  }

  it("names the adhika Jyeshtha of 2026 Padmini and Parama, and only it", () => {
    const adhika = [...ekadashisForYear(2026), ...ekadashisForYear(2027)].filter((d) => d.adhika);
    expect(adhika.map((d) => [d.date, d.nameEn])).toEqual([
      ["2026-05-26", "Padmini Ekadashi"],
      ["2026-06-11", "Parama Ekadashi"],
    ]);
  }, 30_000);

  it("puts Mokshada on Gita Jayanti: 2026-12-20 and 2027-12-09", () => {
    for (const year of [2026, 2027]) {
      const mokshada = ekadashisForYear(year).filter((d) => d.nameEn === "Mokshada Ekadashi");
      expect(mokshada).toHaveLength(1);
      expect(mokshada[0].gitaJayanti).toBe(true);
      const gj = computeNextGitaJayanti(new Date(`${year}-11-01T00:00:00Z`));
      expect(mokshada[0].date).toBe(gj.date);
    }
    expect(ekadashisForYear(2026).find((d) => d.gitaJayanti)?.date).toBe("2026-12-20");
    expect(ekadashisForYear(2027).filter((d) => d.gitaJayanti).map((d) => d.date)).toEqual([
      "2027-12-09",
    ]);
  }, 60_000);

  it("agrees with the panchang calendar on every sunrise Ekadashi", () => {
    for (const year of [2026, 2027]) {
      const calendar: string[] = [];
      for (let m = 1; m <= 12; m++) {
        const month = `${year}-${String(m).padStart(2, "0")}`;
        const cal = computeMonthPanchang(month, lat, lng, EKADASHI_TZ);
        calendar.push(...cal.observances.filter((o) => o.kind === "ekadashi").map((o) => o.date));
      }
      // The calendar lists each sunrise; a "two" Ekadashi is there twice and
      // a "none" one not at all.
      const ours = ekadashisForYear(year).flatMap((d) =>
        d.sunrise === "none" ? [] : d.secondDate ? [d.date, d.secondDate] : [d.date]
      );
      expect(ours.filter((d) => d.startsWith(`${year}-`))).toEqual(calendar);
    }
  }, 120_000);

  it("reports the tithi around each date as the daily panchang reads it", () => {
    for (const d of [...ekadashisForYear(2026), ...ekadashisForYear(2027)]) {
      const p = computeDailyPanchang(d.date, lat, lng, EKADASHI_TZ);
      if (d.sunrise === "none") {
        // Dashami at sunrise, Dwadashi at the next: the tithi is in between.
        const next = computeDailyPanchang(
          new Date(Date.parse(`${d.date}T12:00:00Z`) + 86_400_000).toISOString().slice(0, 10),
          lat,
          lng,
          EKADASHI_TZ
        );
        expect(p.tithiIndex % 15, d.date).toBe(9);
        expect(next.tithiIndex % 15, d.date).toBe(11);
        expect(d.tithiStartsAt?.startsWith(d.date)).toBe(true);
        expect(d.tithiStartsAt!).toBe(p.tithiEndsAt);
        expect(d.tithiEndsAt).toBeNull();
        expect(d.gitaJayanti).toBe(false);
      } else {
        expect(p.isEkadashi, d.date).toBe(true);
        expect(d.tithiEndsAt).toBe(p.tithiEndsAt);
        if (d.tithiStartsAt) {
          expect(Date.parse(d.tithiStartsAt)).toBeLessThan(Date.parse(p.sunrise!));
        }
        expect(Date.parse(d.tithiEndsAt!)).toBeGreaterThan(Date.parse(p.sunrise!));
      }
      if (d.sunrise === "two") {
        const second = computeDailyPanchang(d.secondDate!, lat, lng, EKADASHI_TZ);
        expect(second.tithiIndex).toBe(p.tithiIndex);
      } else {
        expect(d.secondDate).toBeNull();
      }
    }
    const padmini = ekadashisForYear(2026).find((d) => d.nameEn === "Padmini Ekadashi")!;
    expect(padmini.secondDate).toBe("2026-05-27");
  }, 120_000);
});

describe("upcoming Ekadashis and year pages", () => {
  it("shows the rest of this year, then all of next, the next one first", () => {
    const now = new Date("2026-12-06T06:30:00Z");
    const data = upcomingEkadashis(now)!;
    expect(data.today).toBe("2026-12-06");
    expect(data.groups.map((g) => [g.year, g.days.length])).toEqual([
      [2026, 1],
      [2027, 25],
    ]);
    expect(data.next?.date).toBe("2026-12-20");
    expect(data.next?.nameEn).toBe("Mokshada Ekadashi");
  }, 60_000);

  it("drops an empty year and moves on the day after", () => {
    // 00:30 IST on 21 December 2026.
    const data = upcomingEkadashis(new Date("2026-12-20T19:00:00Z"))!;
    expect(data.groups.map((g) => g.year)).toEqual([2027]);
    expect(data.next?.date).toBe("2027-01-03");
  }, 60_000);

  it("keeps a two-sunrise Ekadashi upcoming through its second day", () => {
    const vijaya = ekadashisForYear(2027).find((d) => d.date === "2027-03-03")!;
    expect(isUpcomingEkadashi(vijaya, "2027-03-04")).toBe(true);
    expect(isUpcomingEkadashi(vijaya, "2027-03-05")).toBe(false);
  }, 30_000);

  it("finds the next Ekadashi inside a year page's year", () => {
    const now = new Date("2026-12-06T06:30:00Z");
    expect(ekadashiYear(2026, now)?.next?.date).toBe("2026-12-20");
    expect(ekadashiYear(2027, now)?.next?.date).toBe("2027-01-03");
    expect(ekadashiYear(2026, new Date("2026-12-25T00:00:00Z"))?.next).toBeNull();
  }, 60_000);

  it("pages this year and the next, by the New Delhi calendar", () => {
    expect(ekadashiPageYears(new Date("2026-12-06T06:30:00Z"))).toEqual([2026, 2027]);
    // 01:30 IST on 1 January 2027 is already 2027 in New Delhi.
    expect(ekadashiToday(new Date("2026-12-31T20:00:00Z"))).toBe("2027-01-01");
    expect(ekadashiPageYears(new Date("2026-12-31T20:00:00Z"))).toEqual([2027, 2028]);
  });

  it("prerenders one year ahead, so the year linked after 1 January exists", async () => {
    const { ekadashiStaticParams } = await import("@/components/festival/ekadashiRoutes");
    const built = ekadashiStaticParams(new Date("2026-12-06T06:30:00Z")).map((p) => p.year);
    expect(built).toEqual(["2026", "2027", "2028"]);
    // Pages served after New Year, before the next deploy, link these years.
    const linked = ekadashiPageYears(new Date("2026-12-31T20:00:00Z")).map(String);
    for (const year of linked) expect(built).toContain(year);
  });
});

describe("when the engine fails", () => {
  afterEach(() => {
    vi.doUnmock("@/lib/astrology/daily-panchang");
    vi.restoreAllMocks();
    vi.resetModules();
  });

  it("shows no dates rather than guessed ones", async () => {
    vi.resetModules();
    vi.doMock("@/lib/astrology/daily-panchang", () => ({
      computeDailyPanchang: () => {
        throw new Error("ephemeris down");
      },
    }));
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    const mod = await import("@/lib/ekadashi");
    expect(mod.upcomingEkadashis(new Date("2026-12-06T06:30:00Z"))).toBeNull();
    expect(mod.ekadashiYear(2027, new Date("2026-12-06T06:30:00Z"))).toBeNull();
    expect(() => mod.ekadashisForYear(2027)).toThrow();
    expect(errors).toHaveBeenCalled();
  });
});

describe("page copy", () => {
  const { en, hi } = EKADASHI_COPY;
  const placeholders = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort();

  it("authors every string in English and Hindi with the same placeholders", () => {
    expect(Object.keys(hi).sort()).toEqual(Object.keys(en).sort());
    for (const key of Object.keys(en) as Array<keyof typeof en>) {
      expect(en[key].trim()).not.toBe("");
      expect(hi[key], key).toMatch(DEVANAGARI);
      expect(placeholders(hi[key]), key).toEqual(placeholders(en[key]));
    }
    for (const month of AMANTA_MONTHS) {
      expect(LUNAR_MONTH_LABELS.hi[month]).toMatch(DEVANAGARI);
      expect(LUNAR_MONTH_LABELS.en[month]).toMatch(/^[A-Z][a-z]+$/);
    }
  });

  it("states the amanta month and the purnimanta name lists quote", () => {
    const utpanna = {
      month: "kartika",
      purnimantaMonth: "margashirsha",
      paksha: "krishna",
      adhika: false,
    } as const;
    expect(ekadashiMonthLine(utpanna, "en")).toBe(
      "Krishna paksha of Kartika (Margashirsha in the North Indian purnimanta calendar)"
    );
    expect(ekadashiMonthLine(utpanna, "hi")).toBe(
      "कार्तिक कृष्ण पक्ष (उत्तर भारत के पूर्णिमांत पंचांग में मार्गशीर्ष)"
    );
    expect(
      ekadashiMonthLine(
        { month: "jyeshtha", purnimantaMonth: "jyeshtha", paksha: "shukla", adhika: true },
        "en"
      )
    ).toBe("Shukla paksha of Adhika Jyeshtha, the extra lunar month");
    expect(ekText("hi", "ctaVerse", { name: "सफला एकादशी" })).toBe("सफला एकादशी का श्लोक पढ़ें");
  });

  it("says where traditions differ instead of prescribing", () => {
    const all = [...Object.values(en), ...Object.values(hi)].join(" ");
    expect(en.placeNote).toMatch(/Vaishnava/);
    expect(all).not.toMatch(/\bparana\b|\bmust\b|\bshould\b/i);
  });

  it("never uppercases or letter-spaces text in the view", () => {
    const src = readFileSync(
      path.resolve(__dirname, "../components/festival/EkadashiView.tsx"),
      "utf8"
    )
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/^\s*\/\/.*$/gm, "");
    expect(src).not.toMatch(/\buppercase\b/);
    expect(src).not.toMatch(/\btracking-/);
  });
});

describe("metadata and JSON-LD", () => {
  const years = [2026, 2027];

  it("titles each year with its own count, in bounds", () => {
    expect(ekadashiYearTitle("en", 2027, 25)).toBe("Ekadashi 2027: all 25 dates with names");
    expect(ekadashiYearTitle("hi", 2027, 25)).toBe("एकादशी 2027 सूची: सभी 25 तिथियाँ और नाम");
    expect(ekadashiYearTitle("en", 2027, null)).toBe("Ekadashi 2027: dates with names");
    const titles = [
      ekadashiIndexTitle("en", years),
      ekadashiIndexTitle("hi", years),
      ekadashiYearTitle("en", 2026, 24),
      ekadashiYearTitle("hi", 2026, 24),
    ];
    for (const t of titles) expect(t.length + BRAND_SUFFIX, t).toBeLessThanOrEqual(72);
  });

  it("keeps every description within 160 characters, whichever Ekadashi is next", () => {
    const days = [...ekadashisForYear(2026), ...ekadashisForYear(2027)];
    for (const lang of ["en", "hi"] as const) {
      for (const d of [null, ...days]) {
        const text = ekadashiIndexDescription(lang, years, d);
        expect(text.length, text).toBeLessThanOrEqual(160);
        expect(text.endsWith("…"), text).toBe(false);
      }
      expect(ekadashiYearDescription(lang, 2027, 25).length).toBeLessThanOrEqual(160);
    }
    const mokshada = days.find((d) => d.date === "2026-12-20")!;
    expect(ekadashiIndexDescription("en", years, mokshada)).toContain(
      "Next Ekadashi: Mokshada Ekadashi, Sunday, 20 December 2026."
    );
  }, 30_000);

  it("canonicalises each route to itself with the Hindi twin as alternate", () => {
    const languages = {
      en: "/ekadashi/2027",
      hi: "/hi/ekadashi/2027",
      "x-default": "/ekadashi/2027",
    };
    const en = ekadashiYearMetadata("en", 2027, 25);
    expect(en.alternates).toEqual({ canonical: "/ekadashi/2027", languages });
    expect(en.openGraph).toMatchObject({ locale: "en_IN", url: "/ekadashi/2027" });
    const hi = ekadashiYearMetadata("hi", 2027, 25);
    expect(hi.alternates).toEqual({ canonical: "/hi/ekadashi/2027", languages });
    expect(hi.openGraph).toMatchObject({ locale: "hi_IN", url: "/hi/ekadashi/2027" });

    const index = ekadashiIndexMetadata("hi", years, null);
    expect(index.alternates).toEqual({
      canonical: "/hi/ekadashi",
      languages: { en: "/ekadashi", hi: "/hi/ekadashi", "x-default": "/ekadashi" },
    });
  });

  it("describes a WebPage whose main entity lists the Ekadashis, with no Event", () => {
    const days = ekadashisForYear(2027);
    const graph = ekadashiGraph({
      lang: "hi",
      englishPath: "/ekadashi/2027",
      title: ekadashiYearTitle("hi", 2027, days.length),
      description: ekadashiYearDescription("hi", 2027, days.length),
      listName: ekText("hi", "listName", { year: 2027 }),
      days,
      year: 2027,
    }) as Array<Record<string, unknown>>;
    expect(graph.map((n) => n["@type"])).toEqual(["WebPage", "ItemList", "BreadcrumbList"]);
    expect(graph[0]).toMatchObject({
      inLanguage: "hi",
      url: "https://mindkshetra.in/hi/ekadashi/2027",
    });
    const list = graph[1] as {
      numberOfItems: number;
      itemListElement: Array<{ position: number; name: string; url: string }>;
    };
    expect(list.numberOfItems).toBe(25);
    expect(list.itemListElement[0]).toEqual({
      "@type": "ListItem",
      position: 1,
      name: "सफला एकादशी, रविवार, 3 जनवरी 2027",
      url: "https://mindkshetra.in/hi/ekadashi/2027#ekadashi-2027-01-03",
    });
    const kamika = list.itemListElement.find((i) => i.url.endsWith("2027-07-29"));
    expect(kamika?.name).toBe("कामिका एकादशी (तिथि गुरुवार, 29 जुलाई 2027 को आरंभ)");
    const crumbs = graph[2] as { itemListElement: Array<{ name: string; item?: string }> };
    expect(crumbs.itemListElement.map((c) => c.item ?? c.name)).toEqual([
      "https://mindkshetra.in/hi",
      "https://mindkshetra.in/hi/ekadashi",
      "2027",
    ]);
  }, 30_000);
});

describe("routes, sitemap and tracing", () => {
  it("registers both pages as live Hindi twins", () => {
    for (const pattern of ["/ekadashi", "/ekadashi/[year]"]) {
      expect(HINDI_TWIN_ROUTES.find((r) => r.pattern === pattern)?.live, pattern).toBe(true);
    }
    expect(hasHindiTwin("/ekadashi")).toBe(true);
    expect(hasHindiTwin("/ekadashi/2027")).toBe(true);
    expect(hasHindiTwin("/ekadashi/2027/extra")).toBe(false);
    expect(localizeHref("/ekadashi/2027#ekadashi-2027-01-03", "hi")).toBe(
      "/hi/ekadashi/2027#ekadashi-2027-01-03"
    );
  });

  it("traces the ephemeris for all four routes", async () => {
    const { default: config } = (await import("@/next.config.mjs")) as {
      default: { experimental: { outputFileTracingIncludes: Record<string, string[]> } };
    };
    const includes = config.experimental.outputFileTracingIncludes;
    for (const route of ["/ekadashi", "/ekadashi/[year]", "/hi/ekadashi", "/hi/ekadashi/[year]"]) {
      expect(includes[route], route).toContain("./ephemeris/**");
    }
  });

  describe("sitemap", () => {
    const env = { site: process.env.NEXT_PUBLIC_SITE_URL, source: process.env.CONTENT_SOURCE };
    beforeEach(() => {
      delete process.env.NEXT_PUBLIC_SITE_URL;
      process.env.CONTENT_SOURCE = "json";
    });
    afterEach(() => {
      if (env.site === undefined) delete process.env.NEXT_PUBLIC_SITE_URL;
      else process.env.NEXT_PUBLIC_SITE_URL = env.site;
      if (env.source === undefined) delete process.env.CONTENT_SOURCE;
      else process.env.CONTENT_SOURCE = env.source;
    });

    it("lists the list and both year pages, each with its Hindi twin", async () => {
      const { default: sitemap } = await import("@/app/sitemap");
      const urls = new Set((await sitemap()).map((e) => e.url));
      const [a, b] = ekadashiPageYears();
      for (const p of ["/ekadashi", `/ekadashi/${a}`, `/ekadashi/${b}`]) {
        expect(urls.has(`https://mindkshetra.in${p}`), p).toBe(true);
        expect(urls.has(`https://mindkshetra.in/hi${p}`), p).toBe(true);
      }
    }, 30_000);
  });
});
