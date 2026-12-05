import { describe, expect, it } from "vitest";
import plainWordsData from "@/data/plain-words.json";
import slokas from "@/data/slokas.json";
import { plainWordsFor } from "@/lib/plain-words";
import type { Sloka } from "@/lib/types";

const corpus = slokas as unknown as Sloka[];
const refs = new Set(corpus.map((s) => `${s.chapter}-${s.verse_number}`));
const table = plainWordsData as Record<string, unknown>;
const keys = Object.keys(table).filter((k) => k !== "_comment");
const DEVANAGARI = /[ऀ-ॿ]/;

describe("data/plain-words.json", () => {
  it("only has chapter-verse keys for verses that exist", () => {
    expect(keys.length).toBeGreaterThan(0);
    for (const key of keys) {
      expect(key, key).toMatch(/^\d+-\d+$/);
      expect(refs.has(key), key).toBe(true);
    }
  });

  it("gives every entry both an English and a Hindi paraphrase", () => {
    for (const key of keys) {
      const entry = table[key] as { en?: unknown; hi?: unknown };
      expect(typeof entry, key).toBe("object");
      expect(typeof entry.en, `${key} en`).toBe("string");
      expect(typeof entry.hi, `${key} hi`).toBe("string");
      expect((entry.en as string).trim(), `${key} en`).not.toBe("");
      expect((entry.hi as string).trim(), `${key} hi`).not.toBe("");
      expect(entry.hi as string, `${key} hi is Devanagari`).toMatch(DEVANAGARI);
      expect(entry.en as string, `${key} en is not Hindi`).not.toMatch(DEVANAGARI);
    }
  });

  it("keeps keys in chapter, then verse order", () => {
    const order = (k: string) => k.split("-").map(Number);
    const sorted = [...keys].sort((a, b) => {
      const [ca, va] = order(a);
      const [cb, vb] = order(b);
      return ca - cb || va - vb;
    });
    expect(keys).toEqual(sorted);
  });

  it("serves each entry in both languages through plainWordsFor", () => {
    for (const key of keys) {
      const [chapter, verse] = key.split("-").map(Number);
      expect(plainWordsFor(chapter, verse, "en"), key).not.toBe("");
      expect(plainWordsFor(chapter, verse, "hi"), key).toMatch(DEVANAGARI);
    }
  });
});
