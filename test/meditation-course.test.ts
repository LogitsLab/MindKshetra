import { afterAll, beforeEach, describe, expect, it } from "vitest";
import {
  COURSE_EPISODES,
  COURSE_PLAYLIST_URL,
  COURSE_TICKS_KEY,
  courseEmbedUrl,
  courseWatchUrl,
  getWatchedEpisodes,
  toggleWatchedEpisode,
} from "@/lib/meditation-course";

describe("meditation course catalogue", () => {
  it("lists eleven episodes numbered 1 to 11 with no gaps", () => {
    expect(COURSE_EPISODES).toHaveLength(11);
    expect(COURSE_EPISODES.map((e) => e.n)).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11,
    ]);
  });

  it("gives every episode a distinct, well-formed video id and a title", () => {
    const ids = COURSE_EPISODES.map((e) => e.videoId);
    expect(new Set(ids).size).toBe(ids.length);
    for (const e of COURSE_EPISODES) {
      expect(e.videoId).toMatch(/^[A-Za-z0-9_-]{11}$/);
      expect(e.title.trim().length).toBeGreaterThan(5);
      expect(e.minutes).toBeGreaterThan(0);
      expect(e.minutes).toBeLessThan(90);
    }
  });

  it("embeds through the no-cookie host and links out canonically", () => {
    const first = COURSE_EPISODES[0];
    expect(courseEmbedUrl(first)).toContain(
      "https://www.youtube-nocookie.com/embed/"
    );
    expect(courseEmbedUrl(first)).toContain("autoplay=1");
    expect(courseWatchUrl(first)).toBe(
      `https://www.youtube.com/watch?v=${first.videoId}`
    );
    expect(COURSE_PLAYLIST_URL).toMatch(
      /^https:\/\/www\.youtube\.com\/playlist\?list=/
    );
  });
});

/**
 * The suite runs in vitest's "node" environment and the project ships no DOM
 * shim, so stub just enough of one: the module gates on `window` and reads
 * `localStorage` at call time. A real jsdom dependency would buy nothing here —
 * these helpers touch no DOM beyond storage.
 */
function installStorage(): void {
  const map = new Map<string, string>();
  const stub = {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, String(v)),
    removeItem: (k: string) => void map.delete(k),
    clear: () => map.clear(),
  };
  (globalThis as Record<string, unknown>).window = globalThis;
  (globalThis as Record<string, unknown>).localStorage = stub;
}

describe("meditation course ticks", () => {
  beforeEach(() => {
    installStorage();
  });

  afterAll(() => {
    delete (globalThis as Record<string, unknown>).window;
    delete (globalThis as Record<string, unknown>).localStorage;
  });

  it("starts empty and records a tick", () => {
    expect(getWatchedEpisodes()).toEqual([]);
    expect(toggleWatchedEpisode(3)).toEqual([3]);
    expect(getWatchedEpisodes()).toEqual([3]);
  });

  it("keeps the list sorted however it is ticked", () => {
    toggleWatchedEpisode(7);
    toggleWatchedEpisode(2);
    toggleWatchedEpisode(11);
    expect(getWatchedEpisodes()).toEqual([2, 7, 11]);
  });

  it("unticks on a second toggle", () => {
    toggleWatchedEpisode(5);
    expect(toggleWatchedEpisode(5)).toEqual([]);
    expect(getWatchedEpisodes()).toEqual([]);
  });

  it("ignores stored numbers that are not real episodes", () => {
    // The key outlives a release that renumbers or drops episodes. A stale 99
    // would otherwise count toward "x of 11 watched" forever.
    localStorage.setItem(COURSE_TICKS_KEY, JSON.stringify([2, 99, 0, -1, 4]));
    expect(getWatchedEpisodes()).toEqual([2, 4]);
  });

  it("survives junk in storage rather than throwing on the page", () => {
    localStorage.setItem(COURSE_TICKS_KEY, "not json at all");
    expect(getWatchedEpisodes()).toEqual([]);
    localStorage.setItem(COURSE_TICKS_KEY, JSON.stringify({ a: 1 }));
    expect(getWatchedEpisodes()).toEqual([]);
  });

  it("de-duplicates a list that somehow holds the same episode twice", () => {
    localStorage.setItem(COURSE_TICKS_KEY, JSON.stringify([6, 6, 6]));
    expect(getWatchedEpisodes()).toEqual([6]);
  });
});
