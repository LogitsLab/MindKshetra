import { describe, expect, it } from "vitest";
import slokas from "@/data/slokas.json";
import type { Sloka } from "@/lib/types";
import { VERSE_POPULAR_NAMES } from "@/lib/verse-names";

const corpus = slokas as unknown as Sloka[];
const byRef = new Map(corpus.map((s) => [`${s.chapter}.${s.verse_number}`, s]));

/**
 * Lowercase ASCII skeleton shared by popular spellings and the corpus IAST:
 * drops diacritics, spaces, hyphens and avagraha marks, and folds the
 * spellings that differ only by convention (chchh/cch/chh → ch, sh → s, w → v,
 * ṛi → r), so "Acchedyo'yam" and "achchhedyo ’yam" compare equal.
 */
function skeleton(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z]/g, "")
    .replace(/c[ch]*h/g, "ch")
    .replace(/sh/g, "s")
    .replace(/w/g, "v")
    .replace(/ri/g, "r");
}

/** Fewest edits that turn `pattern` into some contiguous stretch of `text`. */
function bestWindowDistance(pattern: string, text: string): number {
  let prev: number[] = new Array(text.length + 1).fill(0);
  for (let i = 1; i <= pattern.length; i++) {
    const cur: number[] = [i];
    for (let j = 1; j <= text.length; j++) {
      const swap = prev[j - 1] + (pattern[i - 1] === text[j - 1] ? 0 : 1);
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, swap);
    }
    prev = cur;
  }
  return Math.min(...prev);
}

describe("VERSE_POPULAR_NAMES", () => {
  it("only names verses that exist", () => {
    for (const key of Object.keys(VERSE_POPULAR_NAMES)) {
      expect(byRef.has(key), key).toBe(true);
    }
  });

  it("uses words that really occur in that verse", () => {
    // Popular romanisation drifts from IAST by a letter or two ("Samharate"
    // vs "sanharate"): the worst correct entry is under 0.10. A name put on
    // the wrong verse scores 0.17 or more, unless the phrase genuinely recurs
    // there too (e.g. 3.35 / 18.47).
    for (const [key, name] of Object.entries(VERSE_POPULAR_NAMES)) {
      const verse = byRef.get(key);
      if (!verse) continue;
      const pattern = skeleton(name);
      const distance = bestWindowDistance(pattern, skeleton(verse.transliteration_iast));
      expect(distance / pattern.length, `${key} "${name}"`).toBeLessThanOrEqual(0.12);
    }
  });

  it("lists keys in chapter, then verse order", () => {
    const keys = Object.keys(VERSE_POPULAR_NAMES);
    const order = (k: string) => k.split(".").map(Number);
    const sorted = [...keys].sort((a, b) => {
      const [ca, va] = order(a);
      const [cb, vb] = order(b);
      return ca - cb || va - vb;
    });
    expect(keys).toEqual(sorted);
  });
});
