import { afterEach, beforeEach, describe, expect, it } from "vitest";
import chapters from "@/data/chapters.json";
import slokas from "@/data/slokas.json";
import type { ChapterMeta } from "@/lib/chapters";
import { MOOD_SEO } from "@/lib/mood-seo";
import { moods } from "@/lib/moods-data";
import {
  chapterSeoDescriptionHi,
  chapterSeoTitleHi,
  pageMetadata,
  verseSeoDescriptionHi,
  verseSeoTitleHi,
} from "@/lib/seo";
import type { Sloka } from "@/lib/types";

const BRAND_SUFFIX = " · MindKshetra".length;
const corpus = slokas as unknown as Sloka[];
const DEVANAGARI = /[ऀ-ॿ]/;

describe("pageMetadata on pages with a Hindi twin", () => {
  it("lists both languages, x-default English, on the English page", () => {
    const meta = pageMetadata({ title: "t", description: "d", path: "/sloka/94" });
    expect(meta.alternates).toEqual({
      canonical: "/sloka/94",
      languages: { en: "/sloka/94", hi: "/hi/sloka/94", "x-default": "/sloka/94" },
    });
    expect(meta.openGraph).toMatchObject({
      url: "/sloka/94",
      locale: "en_IN",
      alternateLocale: ["hi_IN"],
    });
  });

  it("canonicalises the Hindi page to itself with the same alternates", () => {
    const meta = pageMetadata({ title: "t", description: "d", path: "/sloka/94", lang: "hi" });
    expect(meta.alternates).toEqual({
      canonical: "/hi/sloka/94",
      languages: { en: "/sloka/94", hi: "/hi/sloka/94", "x-default": "/sloka/94" },
    });
    expect(meta.openGraph).toMatchObject({
      url: "/hi/sloka/94",
      locale: "hi_IN",
      alternateLocale: ["en_IN"],
    });
  });

  it("maps the home page to /hi", () => {
    const meta = pageMetadata({
      title: "t",
      description: "d",
      path: "/",
      lang: "hi",
      absoluteTitle: true,
    });
    expect(meta.alternates?.canonical).toBe("/hi");
    expect(meta.alternates?.languages).toEqual({ en: "/", hi: "/hi", "x-default": "/" });
  });

  it("adds no alternates to pages without a twin", () => {
    const meta = pageMetadata({ title: "t", description: "d", path: "/madhav" });
    expect(meta.alternates).toEqual({ canonical: "/madhav" });
    expect(meta.openGraph).toMatchObject({ locale: "en_IN" });
    expect(meta.openGraph).not.toHaveProperty("alternateLocale");
  });
});

describe("Hindi verse titles and descriptions", () => {
  it("spells out chapter and verse", () => {
    expect(verseSeoTitleHi(2, 47)).toBe("भगवद्गीता अध्याय 2 श्लोक 47: अर्थ और व्याख्या");
  });

  it("keeps every Hindi verse title and description in bounds", () => {
    for (const s of corpus) {
      const ref = `${s.chapter}.${s.verse_number}`;
      const title = verseSeoTitleHi(s.chapter, s.verse_number);
      expect(title.length + BRAND_SUFFIX, title).toBeLessThanOrEqual(72);
      const d = verseSeoDescriptionHi(ref, s.hindi_translation);
      expect(d.length, d).toBeLessThanOrEqual(160);
      expect(d.startsWith(`भगवद्गीता ${ref} का अर्थ: “`), d).toBe(true);
      expect(d.endsWith("” संस्कृत श्लोक, हिंदी अनुवाद, शब्दार्थ और व्याख्या सहित।"), d).toBe(true);
    }
  });

  it("quotes the Hindi translation itself", () => {
    const verse = corpus.find((s) => s.chapter === 2 && s.verse_number === 47)!;
    const d = verseSeoDescriptionHi("2.47", verse.hindi_translation);
    expect(d).toContain(verse.hindi_translation.replace(/\s+/g, " ").trim().slice(0, 20));
  });
});

describe("Hindi chapter titles and descriptions", () => {
  it("lead with the Sanskrit name and stay in bounds", () => {
    expect(chapterSeoTitleHi(2, "सांख्ययोग")).toBe("भगवद्गीता अध्याय 2: सांख्ययोग");
    for (const c of chapters as ChapterMeta[]) {
      const title = chapterSeoTitleHi(c.number, c.name_sanskrit);
      expect(title.length + BRAND_SUFFIX, title).toBeLessThanOrEqual(72);
      const d = chapterSeoDescriptionHi({
        chapter: c.number,
        sanskritName: c.name_sanskrit,
        nameHi: c.name_hi,
        versesCount: c.verses_count,
        moralHi: c.moral_hi,
      });
      expect(d.length, d).toBeLessThanOrEqual(160);
      expect(d.startsWith(`भगवद्गीता का अध्याय ${c.number}, ${c.name_sanskrit}`), d).toBe(true);
    }
  });
});

describe("Hindi mood page copy", () => {
  it("covers every mood in Hindi, in bounds", () => {
    for (const mood of moods) {
      const seo = MOOD_SEO[mood.id];
      expect(seo, mood.id).toBeDefined();
      expect(seo.titleHi, mood.id).toMatch(DEVANAGARI);
      expect(seo.titleHi).toContain("भगवद्गीता");
      expect(seo.titleHi.length + BRAND_SUFFIX, seo.titleHi).toBeLessThanOrEqual(72);
      expect(seo.descriptionHi, mood.id).toMatch(DEVANAGARI);
      expect(seo.descriptionHi.length, seo.descriptionHi).toBeLessThanOrEqual(160);
      expect(seo.descriptionHi.length, seo.descriptionHi).toBeGreaterThan(70);
    }
  });
});

describe("sitemap", () => {
  const env = {
    site: process.env.NEXT_PUBLIC_SITE_URL,
    source: process.env.CONTENT_SOURCE,
  };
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

  it("lists Hindi twins beside their English pages, both with alternates", async () => {
    const { default: sitemap } = await import("@/app/sitemap");
    const entries = await sitemap();
    const byUrl = new Map(entries.map((e) => [e.url, e]));
    const languages = {
      en: "https://mindkshetra.in/sloka/94",
      hi: "https://mindkshetra.in/hi/sloka/94",
      "x-default": "https://mindkshetra.in/sloka/94",
    };

    const hi = byUrl.get("https://mindkshetra.in/hi/sloka/94");
    const en = byUrl.get("https://mindkshetra.in/sloka/94");
    expect(hi?.alternates?.languages).toEqual(languages);
    expect(en?.alternates?.languages).toEqual(languages);
    expect(hi?.lastModified).toBe(en?.lastModified);

    expect(byUrl.get("https://mindkshetra.in/hi")?.alternates?.languages).toEqual({
      en: "https://mindkshetra.in",
      hi: "https://mindkshetra.in/hi",
      "x-default": "https://mindkshetra.in",
    });
    for (const path of ["/hi/explore", "/hi/explore/18", "/hi/mood", "/hi/mood/anxious", "/hi/panchang", "/hi/verse-of-the-day"]) {
      expect(byUrl.has(`https://mindkshetra.in${path}`), path).toBe(true);
    }

    // Pages without a twin stay single and carry no alternates.
    const madhav = byUrl.get("https://mindkshetra.in/madhav");
    expect(madhav).toBeDefined();
    expect(madhav?.alternates).toBeUndefined();
    expect(byUrl.has("https://mindkshetra.in/hi/madhav")).toBe(false);

    // 701 verses, each in two languages.
    expect(entries.filter((e) => /\/sloka\/\d+$/.test(e.url))).toHaveLength(1402);
  });
});
