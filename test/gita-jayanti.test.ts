import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import chapters from "@/data/chapters.json";
import slokas from "@/data/slokas.json";
import {
  formatFestivalDate,
  formatTithiMoment,
  GITA_JAYANTI_COPY,
  gjText,
} from "@/components/festival/gitaJayantiCopy";
import {
  gitaJayantiGraph,
  gitaJayantiMetadata,
} from "@/components/festival/gitaJayantiSeo";
import {
  computeMonthPanchang,
  loadFestivalRules,
} from "@/lib/astrology/festivals";
import { getEphemerisMode } from "@/lib/astrology/swe";
import {
  computeNextGitaJayanti,
  GITA_JAYANTI_FALLBACK_DATES,
  gitaReadingPlan,
  KEY_VERSE_REFS,
  NEW_DELHI,
} from "@/lib/gita-jayanti";

const DEVANAGARI = /[ऀ-ॿ]/;
const corpus = slokas as Array<{ id: number; chapter: number; verse_number: number }>;

describe("next Gita Jayanti (festival engine, New Delhi)", () => {
  it("is Sunday 20 December 2026 from a reference date in December 2026", () => {
    const next = computeNextGitaJayanti(new Date("2026-12-06T06:30:00Z"));
    expect(next.date).toBe("2026-12-20");
    expect(next.year).toBe(2026);
    expect(next.source).toBe("engine");
    expect(next.ianaTz).toBe("Asia/Kolkata");
    // Ekadashi begins the evening before and ends on the day, IST.
    expect(next.tithiStartsAt?.startsWith("2026-12-19T")).toBe(true);
    expect(next.tithiEndsAt?.startsWith("2026-12-20T")).toBe(true);
    expect(next.tithiStartsAt! < next.tithiEndsAt!).toBe(true);
  }, 30_000);

  it("counts the day itself, and moves on the day after", () => {
    // 23:00 IST on the day, then 00:30 IST the next morning.
    expect(computeNextGitaJayanti(new Date("2026-12-20T17:30:00Z")).date).toBe(
      "2026-12-20"
    );
    expect(computeNextGitaJayanti(new Date("2026-12-20T19:00:00Z")).date).toBe(
      "2027-12-09"
    );
  }, 60_000);

  it("agrees with the panchang calendar for the month", () => {
    const cal = computeMonthPanchang(
      "2026-12",
      NEW_DELHI.lat,
      NEW_DELHI.lng,
      "Asia/Kolkata"
    );
    const hits = cal.observances.filter((o) => o.festivalId === "gita-jayanti");
    expect(hits.map((o) => o.date)).toEqual(["2026-12-20"]);
  }, 30_000);

  it("records only fallback dates the engine itself computes", () => {
    for (const date of GITA_JAYANTI_FALLBACK_DATES) {
      const monthBefore = new Date(`${date}T00:00:00+05:30`);
      monthBefore.setUTCDate(monthBefore.getUTCDate() - 30);
      expect(computeNextGitaJayanti(monthBefore).date).toBe(date);
    }
  }, 60_000);

  // 16 Nov 2028: the sun enters Vrischika after sunrise but before the new
  // moon. Naming the amanta month from the amavasya day's sunrise sun labelled
  // the Margashirsha lunation Kartika and lost Gita Jayanti 2028; named at the
  // new-moon instant it is 2028-11-27.
  it("finds Gita Jayanti 2028 on 2028-11-27 (month named at the new moon)", () => {
    expect(getEphemerisMode()).toBe("swiss");
    const next = computeNextGitaJayanti(new Date("2028-01-01T00:00:00Z"));
    expect(next.date).toBe("2028-11-27");
    expect(next.year).toBe(2028);
    expect(next.source).toBe("engine");
  }, 60_000);

  it("restates the festival rule the page copy describes", () => {
    const rule = loadFestivalRules().find((r) => r.id === "gita-jayanti");
    expect(rule).toMatchObject({
      lunarMonth: "margashirsha",
      paksha: "shukla",
      tithi: 11,
    });
  });
});

describe("fallback when the engine fails", () => {
  afterEach(() => {
    vi.doUnmock("@/lib/astrology/daily-panchang");
    vi.restoreAllMocks();
    vi.resetModules();
  });

  it("uses the recorded date without times, and shows none once they are past", async () => {
    vi.resetModules();
    vi.doMock("@/lib/astrology/daily-panchang", () => ({
      computeDailyPanchang: () => {
        throw new Error("ephemeris down");
      },
    }));
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    const mod = await import("@/lib/gita-jayanti");

    expect(mod.nextGitaJayanti(new Date("2026-12-06T06:30:00Z"))).toEqual({
      date: "2026-12-20",
      year: 2026,
      ianaTz: "Asia/Kolkata",
      source: "fallback",
      tithiStartsAt: null,
      tithiEndsAt: null,
    });
    expect(mod.nextGitaJayanti(new Date("2027-12-01T00:00:00Z"))?.date).toBe(
      "2027-12-09"
    );
    expect(mod.nextGitaJayanti(new Date("2028-03-01T00:00:00Z"))?.date).toBe(
      "2028-11-27"
    );
    expect(mod.nextGitaJayanti(new Date("2029-03-01T00:00:00Z"))).toBeNull();
    expect(errors).toHaveBeenCalled();
  });
});

describe("18-day reading plan", () => {
  const plan = gitaReadingPlan();

  it("has 18 days, day N reading chapter N with its verse count", () => {
    expect(plan).toHaveLength(18);
    expect(KEY_VERSE_REFS).toHaveLength(18);
    plan.forEach((d, i) => {
      expect(d.day).toBe(i + 1);
      expect(d.chapter).toBe(i + 1);
      const meta = (chapters as Array<{ number: number; verses_count: number }>).find(
        (c) => c.number === d.chapter
      );
      expect(d.versesCount).toBe(meta?.verses_count);
    });
  });

  it("links each key verse to a valid id inside its own chapter", () => {
    for (const d of plan) {
      const [chapter, verse] = d.keyVerse.ref.split(".").map(Number);
      expect(chapter).toBe(d.chapter);
      // Verse ids are 1-based positions in data/slokas.json.
      const row = corpus[d.keyVerse.id - 1];
      expect(row?.id).toBe(d.keyVerse.id);
      expect(row?.chapter).toBe(chapter);
      expect(row?.verse_number).toBe(verse);
    }
    expect(plan.find((d) => d.day === 2)?.keyVerse.id).toBe(94); // 2.47
  });

  it("gives every day English and Hindi text", () => {
    for (const d of plan) {
      expect(d.nameRomanized.trim()).not.toBe("");
      expect(d.nameEn.trim()).not.toBe("");
      expect(d.keyVerse.previewEn.trim()).not.toBe("");
      expect(DEVANAGARI.test(d.keyVerse.previewEn)).toBe(false);
      expect(d.nameHi).toMatch(DEVANAGARI);
      expect(d.nameSanskrit).toMatch(DEVANAGARI);
      expect(d.keyVerse.previewHi).toMatch(DEVANAGARI);
    }
  });
});

describe("page copy", () => {
  const { en, hi } = GITA_JAYANTI_COPY;
  const placeholders = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort();

  it("authors every string in English and Hindi with the same placeholders", () => {
    expect(Object.keys(hi).sort()).toEqual(Object.keys(en).sort());
    for (const key of Object.keys(en) as Array<keyof typeof en>) {
      expect(en[key].trim()).not.toBe("");
      expect(hi[key]).toMatch(DEVANAGARI);
      expect(placeholders(hi[key])).toEqual(placeholders(en[key]));
    }
  });

  it("formats dates by hand in both languages", () => {
    expect(formatFestivalDate("2026-12-20", "en")).toBe("Sunday, 20 December 2026");
    expect(formatFestivalDate("2026-12-20", "hi")).toBe("रविवार, 20 दिसंबर 2026");
    expect(formatTithiMoment("2026-12-19T22:09:52.805+05:30", "en")).toBe(
      "19 December, 22:09"
    );
    expect(formatTithiMoment("2026-12-20T20:15:05.256+05:30", "hi")).toBe(
      "20 दिसंबर, 20:15"
    );
    expect(gjText("en", "titleWithYear", { year: 2026 })).toBe("Gita Jayanti 2026");
  });

  it("never uppercases or letter-spaces text in the view", () => {
    const src = readFileSync(
      path.resolve(__dirname, "../components/festival/GitaJayantiView.tsx"),
      "utf8"
    )
      // Comments may name the rule; only code counts.
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/^\s*\/\/.*$/gm, "");
    expect(src).not.toMatch(/\buppercase\b/);
    expect(src).not.toMatch(/\btracking-/);
  });
});

describe("metadata and JSON-LD", () => {
  const date = {
    date: "2026-12-20",
    year: 2026,
    ianaTz: "Asia/Kolkata",
    source: "engine" as const,
    tithiStartsAt: null,
    tithiEndsAt: null,
  };
  const languages = {
    en: "/gita-jayanti",
    hi: "/hi/gita-jayanti",
    "x-default": "/gita-jayanti",
  };

  it("sets canonical, hreflang alternates and og:locale per route", () => {
    const en = gitaJayantiMetadata("en", date);
    expect(en.title).toBe(
      "Gita Jayanti 2026: date, meaning and an 18-day Gita reading plan"
    );
    expect(en.alternates?.canonical).toBe("/gita-jayanti");
    expect(en.alternates?.languages).toEqual(languages);
    expect(en.openGraph).toMatchObject({ locale: "en_IN", url: "/gita-jayanti" });
    expect(String(en.description).length).toBeLessThanOrEqual(160);
    expect(String(en.description)).toContain("Sunday, 20 December 2026");

    const hi = gitaJayantiMetadata("hi", date);
    expect(hi.title).toBe("गीता जयंती 2026: तिथि, महत्व और 18 दिन की गीता पाठ योजना");
    expect(hi.alternates?.canonical).toBe("/hi/gita-jayanti");
    expect(hi.alternates?.languages).toEqual(languages);
    expect(hi.openGraph).toMatchObject({ locale: "hi_IN", url: "/hi/gita-jayanti" });
    expect(String(hi.description)).toMatch(DEVANAGARI);

    expect(gitaJayantiMetadata("en", null).title).toBe(
      "Gita Jayanti: date, meaning and an 18-day Gita reading plan"
    );
  });

  it("describes a WebPage about the Gita whose main entity is the 18 chapter pages", () => {
    const graph = gitaJayantiGraph("en", date, gitaReadingPlan()) as Array<
      Record<string, unknown>
    >;
    const types = graph.map((n) => n["@type"]);
    expect(types).toEqual(["WebPage", "ItemList", "Book", "BreadcrumbList"]);
    expect(types).not.toContain("Event");
    const list = graph[1] as { itemListElement: Array<{ position: number; url: string }> };
    expect(list.itemListElement).toHaveLength(18);
    list.itemListElement.forEach((item, i) => {
      expect(item.position).toBe(i + 1);
      expect(item.url.endsWith(`/explore/${i + 1}`)).toBe(true);
    });
    expect(graph[0]).toMatchObject({ inLanguage: "en" });
    expect(gitaJayantiGraph("hi", date, gitaReadingPlan())[0]).toMatchObject({
      inLanguage: "hi",
    });
  });
});
