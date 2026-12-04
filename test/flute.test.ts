import { existsSync, statSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  FLUTE_COPY,
  FLUTE_DEFAULTS,
  FLUTE_LEVELS,
  FLUTE_NOTED_KEY,
  FLUTE_PREFS_KEY,
  FLUTE_SRC,
  FLUTE_VOLUME,
  fluteFirstVisit,
  fluteQuietOn,
  markFluteAsked,
  readFlutePrefs,
  writeFlutePrefs,
} from "@/lib/audio/flute";

function fakeStorage() {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => (m.has(k) ? (m.get(k) as string) : null),
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
    clear: () => m.clear(),
  };
}

describe("background flute", () => {
  afterEach(() => {
    delete (globalThis as { localStorage?: unknown }).localStorage;
  });

  it("never plays on Care, sittings or players with their own sound", () => {
    for (const p of [
      "/care",
      "/care/helplines",
      "/sadhana",
      "/japa",
      "/japa/om-namah-shivaya",
      "/pranayama",
      "/meditation/silent",
      "/meditation/sleep",
      "/meditation/daily",
      "/meditation/3",
      "/delete-account",
      "/admin/flags",
      "/auth/callback",
    ]) {
      expect(fluteQuietOn(p), p).toBe(true);
    }
  });

  it("plays on reading pages", () => {
    for (const p of ["/", "/today", "/sloka/47", "/gita", "/madhav", "/practice", "/meditation", "/careers"]) {
      expect(fluteQuietOn(p), p).toBe(false);
    }
  });

  it("defaults to on, at medium, when nothing is saved", () => {
    expect(FLUTE_DEFAULTS).toEqual({ autoplay: true, level: "medium" });
    expect(readFlutePrefs()).toEqual(FLUTE_DEFAULTS);
  });

  it("keeps a saved choice and ignores a broken one", () => {
    (globalThis as { localStorage?: unknown }).localStorage = fakeStorage();
    writeFlutePrefs({ autoplay: false, level: "low" });
    expect(readFlutePrefs()).toEqual({ autoplay: false, level: "low" });
    localStorage.setItem(FLUTE_PREFS_KEY, JSON.stringify({ autoplay: "yes", level: "loud" }));
    expect(readFlutePrefs()).toEqual(FLUTE_DEFAULTS);
    localStorage.setItem(FLUTE_PREFS_KEY, "{not json");
    expect(readFlutePrefs()).toEqual(FLUTE_DEFAULTS);
  });

  it("asks only a browser that is new to the flute", () => {
    const s = fakeStorage();
    (globalThis as { localStorage?: unknown }).localStorage = s;
    expect(fluteFirstVisit()).toBe(true);
    markFluteAsked();
    expect(fluteFirstVisit()).toBe(false);
    s.clear();
    s.setItem(FLUTE_NOTED_KEY, "1"); // it has played here before
    expect(fluteFirstVisit()).toBe(false);
    s.clear();
    writeFlutePrefs({ autoplay: true, level: "low" }); // its settings were changed
    expect(fluteFirstVisit()).toBe(false);
  });

  it("never asks where storage is unavailable", () => {
    expect(fluteFirstVisit()).toBe(false);
    expect(() => markFluteAsked()).not.toThrow();
  });

  it("stays soft at every level", () => {
    for (const l of FLUTE_LEVELS) {
      expect(FLUTE_VOLUME[l]).toBeGreaterThan(0);
      expect(FLUTE_VOLUME[l]).toBeLessThanOrEqual(0.5);
    }
    expect(FLUTE_VOLUME.low).toBeLessThan(FLUTE_VOLUME.medium);
    expect(FLUTE_VOLUME.medium).toBeLessThan(FLUTE_VOLUME.high);
  });

  it("is written in English and Hindi together", () => {
    expect(Object.keys(FLUTE_COPY.hi).sort()).toEqual(Object.keys(FLUTE_COPY.en).sort());
    for (const v of Object.values(FLUTE_COPY.hi)) expect(v.trim().length).toBeGreaterThan(0);
  });

  it("ships the loop it points at", () => {
    const file = join(process.cwd(), "public", FLUTE_SRC);
    expect(existsSync(file)).toBe(true);
    // A soft loop, not a full track: keep it light for phones.
    expect(statSync(file).size).toBeLessThan(2_500_000);
  });
});
