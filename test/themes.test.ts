import { describe, expect, it } from "vitest";
import slokas from "@/data/slokas.json";
import { moods } from "@/lib/moods-data";
import { formatVerseRef } from "@/lib/sloka-utils";
import {
  featuredVerses,
  getThemeBySlug,
  moodsForTag,
  parseVerseRef,
  stripPassageMarker,
  THEME_GROUPS,
  THEMES,
  themeHeading,
  themeSlug,
  themeVerses,
  verseOpening,
} from "@/lib/themes";
import type { Sloka } from "@/lib/types";

const corpus = slokas as unknown as Sloka[];
const byRef = new Map(corpus.map((s) => [formatVerseRef(s), s]));
const corpusTags = Array.from(new Set(corpus.flatMap((s) => s.tags))).sort();
const LANGS = ["en", "hi"] as const;
const BILINGUAL_FIELDS = [
  "name",
  "seoTitle",
  "description",
  "summary",
  "intro",
] as const;

function words(text: string): number {
  return text.trim().split(/\s+/).length;
}

function introRefs(text: string): string[] {
  return Array.from(new Set(text.match(/\b\d{1,2}\.\d{1,3}\b/g) ?? []));
}

describe("theme coverage", () => {
  it("has exactly one theme per tag in the corpus", () => {
    expect(THEMES.map((t) => t.tag).sort()).toEqual(corpusTags);
    for (const tag of corpusTags) {
      expect(THEMES.filter((t) => t.tag === tag), tag).toHaveLength(1);
    }
  });

  it("puts every theme in a known index group", () => {
    const groupIds = new Set(THEME_GROUPS.map((g) => g.id));
    for (const theme of THEMES) expect(groupIds.has(theme.group), theme.tag).toBe(true);
  });
});

describe("theme slugs", () => {
  it("are unique and URL-safe", () => {
    const slugs = THEMES.map((t) => t.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const slug of slugs) expect(slug).toMatch(/^[a-z]+(?:-[a-z]+)*$/);
  });

  // The verse page links tag chips as /theme/<tag with hyphens> without
  // loading lib/themes.ts; a slug that broke the rule would be a dead link.
  it("follow the tag → kebab-case rule the verse page relies on", () => {
    for (const theme of THEMES) expect(theme.slug).toBe(themeSlug(theme.tag));
  });

  it("resolve back to their theme", () => {
    for (const theme of THEMES) expect(getThemeBySlug(theme.slug)).toBe(theme);
    expect(getThemeBySlug("not-a-theme")).toBeUndefined();
  });
});

describe("theme copy", () => {
  it("has non-empty English and Hindi for every field", () => {
    for (const theme of THEMES) {
      for (const field of BILINGUAL_FIELDS) {
        for (const lang of LANGS) {
          expect(theme[field][lang].trim(), `${theme.tag}.${field}.${lang}`).not.toBe("");
        }
        // Hindi is authored, not left as an English placeholder.
        expect(theme[field].hi, `${theme.tag}.${field}.hi`).toMatch(/[ऀ-ॿ]/);
      }
    }
  });

  it("keeps meta descriptions within 160 characters", () => {
    for (const theme of THEMES) {
      for (const lang of LANGS) {
        expect(
          theme.description[lang].length,
          `${theme.tag}.description.${lang}`
        ).toBeLessThanOrEqual(160);
      }
    }
  });

  it("keeps intros between 90 and 150 words", () => {
    for (const theme of THEMES) {
      for (const lang of LANGS) {
        const n = words(theme.intro[lang]);
        expect(n, `${theme.tag}.intro.${lang}`).toBeGreaterThanOrEqual(90);
        expect(n, `${theme.tag}.intro.${lang}`).toBeLessThanOrEqual(150);
      }
    }
  });

  it("cites 2–4 on-theme verses, the same ones in both languages", () => {
    for (const theme of THEMES) {
      const en = introRefs(theme.intro.en);
      expect(en.length, theme.tag).toBeGreaterThanOrEqual(2);
      expect(en.length, theme.tag).toBeLessThanOrEqual(4);
      expect(introRefs(theme.intro.hi).sort(), theme.tag).toEqual([...en].sort());
      for (const ref of en) {
        expect(byRef.get(ref)?.tags, `${theme.tag} cites ${ref}`).toContain(theme.tag);
      }
    }
  });

  it("derives a heading from the search title", () => {
    for (const theme of THEMES) {
      for (const lang of LANGS) {
        expect(theme.seoTitle[lang].split(":"), `${theme.tag}.${lang}`).toHaveLength(2);
        expect(themeHeading(theme, lang).length).toBeGreaterThan(0);
      }
    }
    const anger = getThemeBySlug("anger")!;
    expect(themeHeading(anger, "en")).toBe("Bhagavad Gita on anger");
    expect(themeHeading(anger, "hi")).toBe("क्रोध पर भगवद्गीता");
  });
});

describe("featured verses", () => {
  it("lists 3–5 verses that exist and carry the theme's tag", () => {
    for (const theme of THEMES) {
      expect(theme.featured.length, theme.tag).toBeGreaterThanOrEqual(3);
      expect(theme.featured.length, theme.tag).toBeLessThanOrEqual(5);
      expect(new Set(theme.featured).size, theme.tag).toBe(theme.featured.length);
      for (const ref of theme.featured) {
        expect(parseVerseRef(ref), `${theme.tag} ${ref}`).not.toBeNull();
        const sloka = byRef.get(ref);
        expect(sloka, `${theme.tag} featured ${ref} exists`).toBeDefined();
        expect(sloka!.tags, `${theme.tag} featured ${ref}`).toContain(theme.tag);
      }
    }
  });

  it("resolves to verses in the listed order", () => {
    const theme = getThemeBySlug("action-without-attachment")!;
    const resolved = featuredVerses(theme, corpus);
    expect(resolved.map(formatVerseRef)).toEqual(theme.featured);
    // 2.47 is /sloka/94: verse ids are 1-based positions in chapter order.
    expect(resolved[0].id).toBe(94);
  });
});

describe("themeVerses", () => {
  it("returns every tagged verse in chapter order", () => {
    for (const theme of THEMES) {
      const list = themeVerses(theme.tag, corpus);
      expect(list.length).toBe(corpus.filter((s) => s.tags.includes(theme.tag)).length);
      for (let i = 1; i < list.length; i++) {
        const a = list[i - 1];
        const b = list[i];
        expect(a.chapter * 1000 + a.verse_number).toBeLessThan(
          b.chapter * 1000 + b.verse_number
        );
      }
    }
  });
});

describe("moodsForTag", () => {
  it("lists moods that map to the tag, primary tag first", () => {
    const links = moodsForTag("anxiety_fear", moods);
    expect(links.map((m) => m.id)).toEqual(["anxious", "fearful"]);
    expect(links[0]).toEqual({ id: "anxious", label: "Anxious", labelHi: "चिंतित" });

    // loneliness leads "lonely" but is second in "sad", which comes first in
    // the mood list.
    expect(moodsForTag("loneliness", moods).map((m) => m.id)).toEqual([
      "lonely",
      "sad",
    ]);
  });

  it("returns nothing for a tag no mood uses", () => {
    expect(moodsForTag("attachment_desire", moods)).toEqual([]);
  });
});

describe("stripPassageMarker", () => {
  it("drops a leading passage range from Hindi translations", () => {
    expect(stripPassageMarker("।।2.62 -- 2.63।। विषयोंका चिन्तन")).toBe("विषयोंका चिन्तन");
    expect(stripPassageMarker("।।11.41 -- 11.42।। आपकी महिमा")).toBe("आपकी महिमा");
    expect(stripPassageMarker("कर्तव्य-कर्म करनेमें")).toBe("कर्तव्य-कर्म करनेमें");
  });
});

describe("verseOpening", () => {
  it("drops the speaker label and keeps the verse's own words", () => {
    const opening = (ref: string) => verseOpening(byRef.get(ref)!.sanskrit_devanagari);
    expect(opening("2.4")).toMatch(/^कथं भीष्ममहं/);
    expect(opening("3.37")).toMatch(/^काम एष/);
    expect(opening("2.47")).toMatch(/^कर्मण्येवाधिकारस्ते/);
  });

  it("never comes back empty for a featured verse", () => {
    for (const theme of THEMES) {
      for (const ref of theme.featured) {
        const opening = verseOpening(byRef.get(ref)!.sanskrit_devanagari);
        expect(opening.length, `${theme.tag} ${ref}`).toBeGreaterThan(0);
        expect(opening, `${theme.tag} ${ref}`).not.toMatch(/उवाच/);
      }
    }
  });
});
