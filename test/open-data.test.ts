import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import plainWords from "@/data/plain-words.json";
import slokas from "@/data/slokas.json";
import themes from "@/data/themes.json";
import { twinPath } from "@/lib/i18n-routes";
import { moods } from "@/lib/moods-data";
import { PRODUCTION_ORIGIN } from "@/lib/site";
import { THEME_GROUPS, themePath } from "@/lib/themes";
import type { Sloka } from "@/lib/types";
import { VERSE_POPULAR_NAMES } from "@/lib/verse-names";
import {
  buildOpenData,
  CARD_TEMPLATE,
  loadSources,
  OUT_DIR,
  screenParaphrase,
  words,
} from "../scripts/build-open-data.mjs";

/**
 * open-data/ is generated, never edited: these tests rebuild it in memory
 * from the app's real modules and fail when the committed files differ.
 * Fix a failure with `npm run open-data`, then commit the result.
 */

const ROOT = path.resolve(__dirname, "..");
const DIR = path.join(ROOT, OUT_DIR);
const corpus = slokas as unknown as Sloka[];

const sources = {
  origin: PRODUCTION_ORIGIN,
  slokas: corpus,
  themes,
  themeGroups: THEME_GROUPS,
  moods,
  plainWords,
  popularNames: VERSE_POPULAR_NAMES,
  cardTemplate: fs.readFileSync(path.join(ROOT, CARD_TEMPLATE), "utf8"),
};
const { files } = buildOpenData(sources);
const names = Object.keys(files);
const fileText = (name: string): string => (files as Record<string, string>)[name];

describe("open-data/", () => {
  it("holds exactly the files the build makes", () => {
    expect(fs.readdirSync(DIR).sort()).toEqual([...names].sort());
  });

  it.each(names)("%s is up to date with its sources (run `npm run open-data`)", (name) => {
    // A Windows checkout may have turned LF into CRLF; the content is what counts.
    const onDisk = fs.readFileSync(path.join(DIR, name), "utf8").replace(/\r\n/g, "\n");
    expect(onDisk === fileText(name), `${OUT_DIR}/${name} is stale: run npm run open-data`).toBe(
      true
    );
  });

  // `npm run open-data` reads the .ts constants without the app's bundler; the
  // files above are only right if it reads what the app itself sees.
  it("is built by the command line from the same sources the app uses", async () => {
    const loaded = await loadSources(ROOT);
    expect(loaded.origin).toBe(PRODUCTION_ORIGIN);
    expect(loaded.moods).toEqual(moods);
    expect(loaded.popularNames).toEqual(VERSE_POPULAR_NAMES);
    expect(loaded.themeGroups).toEqual(THEME_GROUPS);
    expect(buildOpenData(loaded).files).toEqual(files);
  });
});

describe("open-data/ third-party text", () => {
  // Long enough that a shared run is copying, not a literal phrase every
  // rendering shares ("a leaf, a flower, a fruit or a little water" is 10).
  const RUN = 12;

  it(`shares no run of ${RUN} words with any Sanskrit, translation, commentary or word meaning`, () => {
    const runs = new Set<string>();
    for (const name of names) {
      const w = words(fileText(name));
      for (let i = 0; i + RUN <= w.length; i++) runs.add(w.slice(i, i + RUN).join(" "));
    }
    const copied: string[] = [];
    for (const s of corpus) {
      const fields = {
        sanskrit_devanagari: s.sanskrit_devanagari,
        transliteration_iast: s.transliteration_iast,
        english_translation: s.english_translation,
        hindi_translation: s.hindi_translation,
        english_meaning: s.english_meaning ?? "",
        hindi_meaning: s.hindi_meaning ?? "",
        word_meanings: Object.entries(s.word_meanings ?? {}).flat().join(" "),
      };
      for (const [field, text] of Object.entries(fields)) {
        const w = words(text);
        for (let i = 0; i + RUN <= w.length; i++) {
          if (runs.has(w.slice(i, i + RUN).join(" "))) {
            copied.push(`${s.chapter}.${s.verse_number} ${field}`);
            break;
          }
        }
      }
    }
    expect(copied).toEqual([]);
  });

  it("holds back a paraphrase that repeats its verse's translation", () => {
    const s = corpus.find((v) => v.chapter === 2 && v.verse_number === 47)!;
    const copy = { en: s.english_translation, hi: s.hindi_translation };
    expect(screenParaphrase(copy, s).held).toBe(true);
    const own = (plainWords as unknown as Record<string, { en: string; hi: string }>)["2-47"];
    expect(screenParaphrase(own, s).held).toBe(false);
  });

  it("publishes verse records with keys, tags and names only", () => {
    const verses = JSON.parse(fileText("verses.json")) as Record<string, unknown>[];
    for (const v of verses) {
      expect(Object.keys(v)).toEqual([
        "id",
        "chapter",
        "verse",
        "ref",
        "popular_name",
        "tags",
        "url",
        "url_hi",
      ]);
    }
  });
});

describe("open-data/ links", () => {
  const verses = JSON.parse(fileText("verses.json")) as { id: number; url: string; url_hi: string }[];
  const themeFile = JSON.parse(fileText("themes.json")) as {
    themes: { slug: string; url: string; url_hi: string }[];
  };
  const moodFile = JSON.parse(fileText("moods.json")) as { id: string; url: string; url_hi: string }[];

  it("point at the app's verse, theme and mood pages and their Hindi twins", () => {
    const page = (url: string) => url.slice(PRODUCTION_ORIGIN.length);
    for (const v of verses) expect(page(v.url)).toBe(`/sloka/${v.id}`);
    for (const t of themeFile.themes) expect(page(t.url)).toBe(themePath(t.slug));
    for (const m of moodFile) expect(page(m.url)).toBe(`/mood/${m.id}`);
    for (const record of [...verses, ...themeFile.themes, ...moodFile]) {
      expect(record.url.startsWith(PRODUCTION_ORIGIN)).toBe(true);
      expect(page(record.url_hi)).toBe(twinPath(page(record.url), "hi"));
    }
  });

  it("use routes that exist in app/", () => {
    for (const route of ["sloka/[id]", "mood/[id]", "theme/[slug]"]) {
      expect(fs.existsSync(path.join(ROOT, "app", route, "page.tsx")), route).toBe(true);
      expect(fs.existsSync(path.join(ROOT, "app/hi", route, "page.tsx")), `hi/${route}`).toBe(true);
    }
  });
});
