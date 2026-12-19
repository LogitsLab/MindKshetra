import { describe, it, expect, beforeEach, afterEach } from "vitest";
import {
  GURU_SLIDES,
  GURU_SLIDE_COUNT,
  GURU_SEEN_KEY,
  clampSlide,
  readGuruSeen,
  writeGuruSeen,
} from "@/lib/guru-story";
import { dictionary } from "@/lib/i18n/dictionary";

describe("guru slides", () => {
  it("has four slides, in the order the dedication is told", () => {
    expect(GURU_SLIDE_COUNT).toBe(4);
    expect(GURU_SLIDES.map((s) => s.id)).toEqual(["bow", "monk", "return", "offering"]);
  });

  it("opens on the mantra and closes on the offering", () => {
    expect(GURU_SLIDES[0].mantra).toBe(true);
    expect(GURU_SLIDES[GURU_SLIDE_COUNT - 1].closing).toBe(true);
  });

  it("carries exactly one closing slide, so there is one brass element", () => {
    expect(GURU_SLIDES.filter((s) => s.closing)).toHaveLength(1);
  });

  it("names a real string for every key it points at", () => {
    for (const s of GURU_SLIDES) {
      for (const k of [s.titleKey, s.bodyKey]) {
        if (!k) continue;
        expect(dictionary.en[k], `en.${k}`).toBeTruthy();
        expect(dictionary.hi[k], `hi.${k}`).toBeTruthy();
      }
    }
  });
});

describe("the disclaimer", () => {
  it("is reused from the guru page rather than restated here", () => {
    // Shared with /guru via support.ts, so the two cannot drift.
    expect(dictionary.en.guruDisclaimer).toMatch(/not affiliated/i);
    expect(dictionary.hi.guruDisclaimer).toBeTruthy();
  });

  it("shares the name and the bow with the page too", () => {
    expect(dictionary.en.guruTitle).toBe("Om Swami");
    expect(dictionary.hi.guruTitle).toBeTruthy();
    expect(dictionary.en.guruGloss).toBeTruthy();
    expect(dictionary.hi.guruGloss).toBeTruthy();
  });
});

describe("clampSlide", () => {
  it("keeps an index inside the deck", () => {
    expect(clampSlide(-3)).toBe(0);
    expect(clampSlide(0)).toBe(0);
    expect(clampSlide(2)).toBe(2);
    expect(clampSlide(99)).toBe(GURU_SLIDE_COUNT - 1);
  });

  it("survives nonsense rather than escaping the deck", () => {
    expect(clampSlide(NaN)).toBe(0);
    expect(clampSlide(Infinity)).toBe(GURU_SLIDE_COUNT - 1);
    expect(clampSlide(1.9)).toBe(1);
  });
});

describe("the unseen dot", () => {
  const store: Record<string, string> = {};
  let failGet = false;
  let failSet = false;

  beforeEach(() => {
    for (const k of Object.keys(store)) delete store[k];
    failGet = false;
    failSet = false;
    Object.defineProperty(globalThis, "localStorage", {
      configurable: true,
      value: {
        getItem: (k: string) => {
          if (failGet) throw new Error("private mode");
          return store[k] ?? null;
        },
        setItem: (k: string, v: string) => {
          if (failSet) throw new Error("quota");
          store[k] = String(v);
        },
        removeItem: (k: string) => {
          delete store[k];
        },
      },
    });
  });

  afterEach(() => {
    delete (globalThis as { localStorage?: unknown }).localStorage;
  });

  it("shows until the story has been watched, then never again", () => {
    expect(readGuruSeen()).toBe(false);
    writeGuruSeen();
    expect(readGuruSeen()).toBe(true);
    expect(store[GURU_SEEN_KEY]).toBe("1");
  });

  it("counts as seen when storage throws, rather than nagging forever", () => {
    failGet = true;
    // A dot that can never be cleared is worse than no dot at all.
    expect(readGuruSeen()).toBe(true);
  });

  it("does not throw when storage refuses the write", () => {
    failSet = true;
    expect(() => writeGuruSeen()).not.toThrow();
  });
});
