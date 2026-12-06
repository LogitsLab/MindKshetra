import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import namesData from "@/data/ekadashi-names.json";
import slokas from "@/data/slokas.json";
import {
  EKADASHI_COPY,
  ekadashiMonthLine,
  ekText,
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
import { ekadashiFor, masaFrom, type EkadashiName } from "@/lib/astrology/masa";
import { getEphemerisMode } from "@/lib/astrology/swe";
import {
  EKADASHI_PLACE,
  ekadashisForYear,
  ekadashiYear,
  isUpcomingEkadashi,
  upcomingEkadashis,
  type EkadashiDay,
} from "@/lib/ekadashi";
import { EKADASHI_DETAILS, ekadashiDetails } from "@/lib/ekadashi-names";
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

/**
 * Every Ekadashi the engine can name, through its public API: both pakshas
 * of each of the 12 months, and of an adhika month (Padmini, Parama).
 */
function engineEkadashis(): EkadashiName[] {
  const out: EkadashiName[] = [];
  for (let amanta = 0; amanta < 12; amanta++) {
    for (const adhika of [false, true]) {
      for (const tithi of [10, 25]) {
        const e = ekadashiFor(masaFrom(amanta, amanta, adhika), tithi);
        if (e && !out.some((o) => o.id === e.id)) out.push(e);
      }
    }
  }
  return out;
}

describe("Ekadashi names: one source, the engine", () => {
  const engine = engineEkadashis();

  it("has exactly one details entry per engine Ekadashi id, Padmini and Parama included", () => {
    expect(engine).toHaveLength(26);
    expect(engine.map((e) => e.id)).toEqual(expect.arrayContaining(["padmini", "parama"]));
    expect(Object.keys(EKADASHI_DETAILS).sort()).toEqual(engine.map((e) => e.id).sort());
    for (const e of engine) expect(ekadashiDetails(e.id), e.id).toBeDefined();
    expect(ekadashiDetails("toString")).toBeUndefined();
  });

  it("keeps no name, month or date in data/ekadashi-names.json", () => {
    const allowed = new Set(["alsoKnownAsEn", "alsoKnownAsHi", "noteEn", "noteHi", "verseRef"]);
    for (const [id, entry] of Object.entries(namesData.ekadashis)) {
      for (const key of Object.keys(entry)) expect(allowed.has(key), `${id}.${key}`).toBe(true);
    }
    expect(JSON.stringify(namesData)).not.toMatch(/\d{4}-\d{2}-\d{2}/);
    expect(namesData._comment).toMatch(/cultural review/i);
  });

  it("names every Ekadashi in English and Hindi, each name once", () => {
    for (const e of engine) {
      expect(e.nameEn).toMatch(/^[A-Z][A-Za-z ]+ Ekadashi$/);
      expect(e.nameHi).toMatch(/^[ऀ-ॿ ]+ एकादशी$/);
    }
    expect(new Set(engine.map((e) => e.nameEn)).size).toBe(26);
    expect(new Set(engine.map((e) => e.nameHi)).size).toBe(26);
  });

  it("authors each entry's other names and note in both languages", () => {
    for (const e of engine) {
      const d = ekadashiDetails(e.id)!;
      expect(d.alsoKnownAsHi, e.id).toHaveLength(d.alsoKnownAsEn.length);
      for (const aka of d.alsoKnownAsHi) expect(aka).toMatch(DEVANAGARI);
      for (const aka of d.alsoKnownAsEn) expect(DEVANAGARI.test(aka)).toBe(false);
      // Other names, never the engine's own name in that language.
      expect(d.alsoKnownAsEn, e.id).not.toContain(e.nameEn);
      expect(d.alsoKnownAsHi, e.id).not.toContain(e.nameHi);
      // A note is written in both languages or not at all.
      expect(d.noteEn === null, e.id).toBe(d.noteHi === null);
      if (d.noteHi) expect(d.noteHi).toMatch(DEVANAGARI);
    }
  });

  it("pairs every Ekadashi with a valid verse, looked up by position in data/slokas.json", () => {
    for (const [id, d] of Object.entries(EKADASHI_DETAILS)) {
      const [chapter, verse] = d.verseRef.split(".").map(Number);
      const index = corpus.findIndex((s) => s.chapter === chapter && s.verse_number === verse);
      expect(index, `${id} ${d.verseRef}`).toBeGreaterThanOrEqual(0);
      // Ids are 1-based positions: /sloka/<id>.
      expect(corpus[index].id).toBe(index + 1);
      // A shared passage translation would preview a neighbouring verse.
      expect(corpus[index].hindi_translation, d.verseRef).not.toMatch(/^\s*[।|]{1,2}\s*\d+\.\d+/);
    }
    expect(ekadashiDetails("saphala")?.verseRef).toBe("2.47");
    const day = ekadashisForYear(2027).find((d) => d.id === "saphala");
    expect(day?.verse).toMatchObject({ id: 94, ref: "2.47" });
  }, 30_000);
});

/** [date, engine id, English name, Hindi name, purnimanta month, sunrises in the tithi]. */
type Row = [string, string, string, string, string, EkadashiDay["sunrise"]];

const row = (d: EkadashiDay): Row => [d.date, d.id, d.nameEn, d.nameHi, d.monthEn, d.sunrise];

// A Gregorian year holds 24 or 25 Ekadashis (rarely 26) whether or not it
// has an adhika month: the adhika month renames two of them. 2026's adhika
// Jyeshtha brings Padmini and Parama; Pausha Putrada and Saphala fall on
// 2025-12-30 and 2027-01-03 instead. 2027 has Saphala at both ends.
// "none": a kshaya Ekadashi, kept on the day it runs; "two": kept on the
// first of its two sunrises. Months are purnimanta, as /panchang names them.
const EXPECTED_2026: Row[] = [
  ["2026-01-14", "shattila", "Shattila Ekadashi", "षटतिला एकादशी", "Magha", "one"],
  ["2026-01-29", "jaya", "Jaya Ekadashi", "जया एकादशी", "Magha", "one"],
  ["2026-02-13", "vijaya", "Vijaya Ekadashi", "विजया एकादशी", "Phalguna", "one"],
  ["2026-02-27", "amalaki", "Amalaki Ekadashi", "आमलकी एकादशी", "Phalguna", "one"],
  ["2026-03-15", "papmochani", "Papmochani Ekadashi", "पापमोचनी एकादशी", "Chaitra", "one"],
  ["2026-03-29", "kamada", "Kamada Ekadashi", "कामदा एकादशी", "Chaitra", "one"],
  ["2026-04-13", "varuthini", "Varuthini Ekadashi", "वरूथिनी एकादशी", "Vaishakha", "one"],
  ["2026-04-27", "mohini", "Mohini Ekadashi", "मोहिनी एकादशी", "Vaishakha", "one"],
  ["2026-05-13", "apara", "Apara Ekadashi", "अपरा एकादशी", "Jyeshtha", "one"],
  ["2026-05-26", "padmini", "Padmini Ekadashi", "पद्मिनी एकादशी", "Adhika Jyeshtha", "two"],
  ["2026-06-11", "parama", "Parama Ekadashi", "परमा एकादशी", "Adhika Jyeshtha", "one"],
  ["2026-06-25", "nirjala", "Nirjala Ekadashi", "निर्जला एकादशी", "Jyeshtha", "one"],
  ["2026-07-10", "yogini", "Yogini Ekadashi", "योगिनी एकादशी", "Ashadha", "none"],
  ["2026-07-25", "devshayani", "Devshayani Ekadashi", "देवशयनी एकादशी", "Ashadha", "one"],
  ["2026-08-09", "kamika", "Kamika Ekadashi", "कामिका एकादशी", "Shravana", "one"],
  [
    "2026-08-23",
    "shravana-putrada",
    "Shravana Putrada Ekadashi",
    "श्रावण पुत्रदा एकादशी",
    "Shravana",
    "one",
  ],
  ["2026-09-07", "aja", "Aja Ekadashi", "अजा एकादशी", "Bhadrapada", "one"],
  ["2026-09-22", "parivartini", "Parivartini Ekadashi", "परिवर्तिनी एकादशी", "Bhadrapada", "one"],
  ["2026-10-06", "indira", "Indira Ekadashi", "इंदिरा एकादशी", "Ashvina", "one"],
  ["2026-10-22", "papankusha", "Papankusha Ekadashi", "पापांकुशा एकादशी", "Ashvina", "one"],
  ["2026-11-05", "rama", "Rama Ekadashi", "रमा एकादशी", "Kartika", "one"],
  ["2026-11-20", "devutthana", "Devutthana Ekadashi", "देवउठनी एकादशी", "Kartika", "none"],
  ["2026-12-04", "utpanna", "Utpanna Ekadashi", "उत्पन्ना एकादशी", "Margashirsha", "one"],
  ["2026-12-20", "mokshada", "Mokshada Ekadashi", "मोक्षदा एकादशी", "Margashirsha", "one"],
];

const EXPECTED_2027: Row[] = [
  ["2027-01-03", "saphala", "Saphala Ekadashi", "सफला एकादशी", "Pausha", "one"],
  [
    "2027-01-19",
    "pausha-putrada",
    "Pausha Putrada Ekadashi",
    "पौष पुत्रदा एकादशी",
    "Pausha",
    "one",
  ],
  ["2027-02-02", "shattila", "Shattila Ekadashi", "षटतिला एकादशी", "Magha", "one"],
  ["2027-02-17", "jaya", "Jaya Ekadashi", "जया एकादशी", "Magha", "one"],
  ["2027-03-03", "vijaya", "Vijaya Ekadashi", "विजया एकादशी", "Phalguna", "two"],
  ["2027-03-18", "amalaki", "Amalaki Ekadashi", "आमलकी एकादशी", "Phalguna", "one"],
  ["2027-04-02", "papmochani", "Papmochani Ekadashi", "पापमोचनी एकादशी", "Chaitra", "one"],
  ["2027-04-17", "kamada", "Kamada Ekadashi", "कामदा एकादशी", "Chaitra", "one"],
  ["2027-05-02", "varuthini", "Varuthini Ekadashi", "वरूथिनी एकादशी", "Vaishakha", "one"],
  ["2027-05-16", "mohini", "Mohini Ekadashi", "मोहिनी एकादशी", "Vaishakha", "one"],
  ["2027-06-01", "apara", "Apara Ekadashi", "अपरा एकादशी", "Jyeshtha", "one"],
  ["2027-06-14", "nirjala", "Nirjala Ekadashi", "निर्जला एकादशी", "Jyeshtha", "one"],
  ["2027-06-30", "yogini", "Yogini Ekadashi", "योगिनी एकादशी", "Ashadha", "one"],
  ["2027-07-14", "devshayani", "Devshayani Ekadashi", "देवशयनी एकादशी", "Ashadha", "one"],
  ["2027-07-29", "kamika", "Kamika Ekadashi", "कामिका एकादशी", "Shravana", "none"],
  [
    "2027-08-12",
    "shravana-putrada",
    "Shravana Putrada Ekadashi",
    "श्रावण पुत्रदा एकादशी",
    "Shravana",
    "one",
  ],
  ["2027-08-28", "aja", "Aja Ekadashi", "अजा एकादशी", "Bhadrapada", "one"],
  ["2027-09-11", "parivartini", "Parivartini Ekadashi", "परिवर्तिनी एकादशी", "Bhadrapada", "one"],
  ["2027-09-26", "indira", "Indira Ekadashi", "इंदिरा एकादशी", "Ashvina", "one"],
  ["2027-10-11", "papankusha", "Papankusha Ekadashi", "पापांकुशा एकादशी", "Ashvina", "one"],
  ["2027-10-25", "rama", "Rama Ekadashi", "रमा एकादशी", "Kartika", "one"],
  ["2027-11-10", "devutthana", "Devutthana Ekadashi", "देवउठनी एकादशी", "Kartika", "one"],
  ["2027-11-24", "utpanna", "Utpanna Ekadashi", "उत्पन्ना एकादशी", "Margashirsha", "one"],
  ["2027-12-09", "mokshada", "Mokshada Ekadashi", "मोक्षदा एकादशी", "Margashirsha", "one"],
  ["2027-12-23", "saphala", "Saphala Ekadashi", "सफला एकादशी", "Pausha", "one"],
];

describe("Ekadashis for a year (panchang engine, New Delhi)", () => {
  const { lat, lng } = EKADASHI_PLACE;
  const isoDay = (date: string, delta: number) =>
    new Date(Date.parse(`${date}T12:00:00Z`) + delta * 86_400_000).toISOString().slice(0, 10);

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
      for (let i = 1; i < days.length; i++) {
        expect(days[i].date > days[i - 1].date, days[i].date).toBe(true);
        // Every Ekadashi tithi is accounted for: the pakshas alternate.
        expect(days[i].paksha).not.toBe(days[i - 1].paksha);
      }
      for (const d of days) expect(d.date.startsWith(`${year}-`)).toBe(true);
    }, 30_000);
  }

  it("prerenders 2028 too: 25 Ekadashis, Mokshada on Gita Jayanti 2028-11-27", () => {
    const days = ekadashisForYear(2028);
    expect(days).toHaveLength(25);
    const mokshada = days.filter((d) => d.id === "mokshada");
    expect(mokshada.map((d) => [d.date, d.gitaJayanti])).toEqual([["2028-11-27", true]]);
  }, 30_000);

  it("names the adhika Jyeshtha of 2026 Padmini and Parama, and only it", () => {
    const adhika = [...ekadashisForYear(2026), ...ekadashisForYear(2027)].filter((d) => d.adhika);
    expect(adhika.map((d) => [d.date, d.id, d.monthEn, d.monthHi])).toEqual([
      ["2026-05-26", "padmini", "Adhika Jyeshtha", "अधिक ज्येष्ठ"],
      ["2026-06-11", "parama", "Adhika Jyeshtha", "अधिक ज्येष्ठ"],
    ]);
  }, 30_000);

  it("puts Mokshada on Gita Jayanti: 2026-12-20 and 2027-12-09", () => {
    for (const year of [2026, 2027]) {
      const mokshada = ekadashisForYear(year).filter((d) => d.id === "mokshada");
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

  it("lists exactly the panchang calendar's Ekadashis: same days, ids and labels", () => {
    for (const year of [2026, 2027]) {
      const calendar: string[][] = [];
      for (let m = 1; m <= 12; m++) {
        const month = `${year}-${String(m).padStart(2, "0")}`;
        const cal = computeMonthPanchang(month, lat, lng, EKADASHI_TZ);
        for (const o of cal.observances) {
          if (o.kind === "ekadashi") calendar.push([o.date, o.ekadashiId!, o.label, o.labelHi]);
        }
      }
      const ours = ekadashisForYear(year).map((d) => [d.date, d.id, d.nameEn, d.nameHi]);
      expect(ours).toEqual(calendar);
    }
  }, 120_000);

  it("agrees with the daily panchang (/panchang) on the day, and on the days around it", () => {
    for (const d of [...ekadashisForYear(2026), ...ekadashisForYear(2027)]) {
      const p = computeDailyPanchang(d.date, lat, lng, EKADASHI_TZ);
      const next = computeDailyPanchang(isoDay(d.date, 1), lat, lng, EKADASHI_TZ);
      expect(p.ekadashi, d.date).toEqual({ id: d.id, nameEn: d.nameEn, nameHi: d.nameHi });
      // Kept on one day only, even when the tithi holds at the next sunrise.
      expect(next.ekadashi, d.date).toBeNull();
      if (d.sunrise === "none") {
        // Dashami at sunrise, Dwadashi at the next: the tithi runs in between.
        expect(p.tithiIndex % 15, d.date).toBe(9);
        expect(next.tithiIndex % 15, d.date).toBe(11);
        expect(d.tithiStartsAt?.startsWith(d.date)).toBe(true);
        expect(d.tithiStartsAt!).toBe(p.tithiEndsAt);
        expect(d.tithiEndsAt).toBeNull();
      } else {
        expect(p.isEkadashi, d.date).toBe(true);
        expect(d.tithiEndsAt).toBe(p.tithiEndsAt);
        if (d.tithiStartsAt) {
          expect(Date.parse(d.tithiStartsAt)).toBeLessThan(Date.parse(p.sunrise!));
        }
        expect(Date.parse(d.tithiEndsAt!)).toBeGreaterThan(Date.parse(p.sunrise!));
        // "two": the next sunrise is still in the tithi; "one": it is not.
        expect(next.tithiIndex === p.tithiIndex, d.date).toBe(d.sunrise === "two");
        if (d.sunrise === "two") {
          expect(Date.parse(d.tithiEndsAt!)).toBeGreaterThan(Date.parse(next.sunrise!));
        }
      }
    }
  }, 120_000);

  it("keeps the kshaya Devutthana of 2026 on 2026-11-20, the day it runs", () => {
    const devutthana = ekadashisForYear(2026).find((d) => d.id === "devutthana")!;
    expect(devutthana.date).toBe("2026-11-20");
    expect(devutthana.sunrise).toBe("none");
    const p = computeDailyPanchang("2026-11-20", lat, lng, EKADASHI_TZ);
    expect(p.isEkadashi).toBe(false);
    expect(p.ekadashi?.id).toBe("devutthana");
  }, 30_000);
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

  it("moves on the day after a two-sunrise Ekadashi, as /panchang does", () => {
    const vijaya = ekadashisForYear(2027).find((d) => d.date === "2027-03-03")!;
    expect(vijaya.sunrise).toBe("two");
    expect(isUpcomingEkadashi(vijaya, "2027-03-03")).toBe(true);
    expect(isUpcomingEkadashi(vijaya, "2027-03-04")).toBe(false);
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
  });

  it("names the month as /panchang does (purnimanta), with the amanta name for a krishna paksha", () => {
    const days = ekadashisForYear(2026);
    const utpanna = days.find((d) => d.id === "utpanna")!;
    expect(ekadashiMonthLine(utpanna, "en")).toBe(
      "Krishna paksha of Margashirsha (Kartika in amanta calendars)"
    );
    expect(ekadashiMonthLine(utpanna, "hi")).toBe("मार्गशीर्ष कृष्ण पक्ष (अमांत पंचांग में कार्तिक)");
    const mokshada = days.find((d) => d.id === "mokshada")!;
    expect(ekadashiMonthLine(mokshada, "en")).toBe("Shukla paksha of Margashirsha");
    expect(ekadashiMonthLine(mokshada, "hi")).toBe("मार्गशीर्ष शुक्ल पक्ष");
    const parama = days.find((d) => d.id === "parama")!;
    expect(ekadashiMonthLine(parama, "en")).toBe(
      "Krishna paksha of Adhika Jyeshtha, the extra lunar month"
    );
    expect(ekadashiMonthLine(parama, "hi")).toBe(
      "अधिक ज्येष्ठ (अतिरिक्त चंद्र मास), कृष्ण पक्ष"
    );
    expect(ekText("hi", "ctaVerse", { name: "सफला एकादशी" })).toBe("सफला एकादशी का श्लोक पढ़ें");
  }, 30_000);

  it("says where traditions differ instead of prescribing", () => {
    const all = [...Object.values(en), ...Object.values(hi)].join(" ");
    expect(en.placeNote).toMatch(/Vaishnava/);
    expect(en.mayDiffer).toMatch(/differ by a day/);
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
    // A kshaya Ekadashi is listed like any other, on the day it runs.
    const kamika = list.itemListElement.find((i) => i.url.endsWith("2027-07-29"));
    expect(kamika?.name).toBe("कामिका एकादशी, गुरुवार, 29 जुलाई 2027");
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
