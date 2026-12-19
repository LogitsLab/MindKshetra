import { describe, expect, it } from "vitest";
import {
  CHAPTER_AUDIO_CREDIT,
  chapterAudioEmbedUrl,
  chapterAudioPlaylistUrl,
  chapterAudioTrack,
  chapterAudioWatchUrl,
  chaptersWithAudio,
} from "@/lib/chapter-audio";

const LANGS = ["en", "hi"] as const;
const SPOKEN = [1, 2, 3, 4];
const CHANTED = [5, 6, 7, 8, 9, 10];
const RECORDED = [...SPOKEN, ...CHANTED];

describe("chapter audio", () => {
  it("covers the same chapters in both languages", () => {
    // A Hindi reader and an English reader must find the same chapters
    // listenable, or the "coming soon" copy lies to one of them.
    expect(chaptersWithAudio("en")).toEqual(RECORDED);
    expect(chaptersWithAudio("hi")).toEqual(RECORDED);
  });

  it("labels each chapter with the series it came from", () => {
    // `kind` drives the blurb and the credit, so a wrong one promises a
    // 26-minute spoken reading and plays a 10-minute chant.
    for (const lang of LANGS) {
      for (const n of SPOKEN) {
        expect(chapterAudioTrack(n, lang)!.kind).toBe("spoken");
      }
      for (const n of CHANTED) {
        expect(chapterAudioTrack(n, lang)!.kind).toBe("chanting");
      }
    }
  });

  it("gives every chapter a distinct, well-formed video id", () => {
    for (const lang of LANGS) {
      const ids = RECORDED.map((n) => chapterAudioTrack(n, lang)!.videoId);
      expect(new Set(ids).size).toBe(RECORDED.length);
      for (const id of ids) expect(id).toMatch(/^[A-Za-z0-9_-]{11}$/);
    }
  });

  it("keeps the spoken readings language-specific", () => {
    // Chapters 1-4 exist in both languages, so an English listener must never
    // be dropped into the Hindi reading, or the reverse.
    const en = new Set(SPOKEN.map((n) => chapterAudioTrack(n, "en")!.videoId));
    for (const n of SPOKEN) {
      expect(en.has(chapterAudioTrack(n, "hi")!.videoId)).toBe(false);
    }
  });

  it("shares the chanting recordings across languages deliberately", () => {
    // The chanting series has no Hindi edition. Both languages point at the
    // same video on purpose; the Hindi blurb says the translation is English
    // rather than pretending otherwise. If these ever diverge, someone edited
    // one language's table by hand and the other needs the same change.
    for (const n of CHANTED) {
      expect(chapterAudioTrack(n, "hi")!.videoId).toBe(
        chapterAudioTrack(n, "en")!.videoId
      );
    }
  });

  it("reports unrecorded chapters as absent rather than guessing", () => {
    for (const lang of LANGS) {
      for (let n = 11; n <= 18; n += 1) {
        expect(chapterAudioTrack(n, lang)).toBeNull();
      }
      // Out-of-range input must not throw on a route that takes a URL segment.
      expect(chapterAudioTrack(0, lang)).toBeNull();
      expect(chapterAudioTrack(19, lang)).toBeNull();
      expect(chapterAudioTrack(Number.NaN, lang)).toBeNull();
    }
  });

  it("carries a plausible runtime, matching the series' length", () => {
    for (const lang of LANGS) {
      for (const n of SPOKEN) {
        expect(chapterAudioTrack(n, lang)!.minutes).toBeGreaterThanOrEqual(20);
      }
      for (const n of CHANTED) {
        const m = chapterAudioTrack(n, lang)!.minutes;
        expect(m).toBeGreaterThan(0);
        expect(m).toBeLessThan(20);
      }
    }
  });

  it("credits both series, naming the chanting performers", () => {
    expect(CHAPTER_AUDIO_CREDIT.spoken).toContain("Om Swami");
    expect(CHAPTER_AUDIO_CREDIT.chanting).toContain("Chetan Ghodeshwar");
    expect(CHAPTER_AUDIO_CREDIT.chanting).toContain("Sonal Dutta");
  });

  it("embeds through the no-cookie host and autoplays once asked", () => {
    // The embed is only ever built after a press, so autoplay is what the
    // reader just asked for — and nocookie keeps the chapter page clean.
    const url = chapterAudioEmbedUrl(chapterAudioTrack(2, "en")!);
    expect(url).toContain("https://www.youtube-nocookie.com/embed/");
    expect(url).toContain("autoplay=1");
    expect(url).not.toContain("youtube.com/embed");
  });

  it("links out to the canonical watch and playlist URLs", () => {
    expect(chapterAudioWatchUrl(chapterAudioTrack(1, "hi")!)).toBe(
      "https://www.youtube.com/watch?v=j-DTc6Epmhg"
    );
    expect(chapterAudioWatchUrl(chapterAudioTrack(7, "en")!)).toBe(
      "https://www.youtube.com/watch?v=gxDCWcrGUGA"
    );
    for (const lang of LANGS) {
      expect(chapterAudioPlaylistUrl(lang)).toMatch(
        /^https:\/\/www\.youtube\.com\/playlist\?list=PL[A-Za-z0-9_-]+$/
      );
    }
    expect(chapterAudioPlaylistUrl("en")).not.toBe(
      chapterAudioPlaylistUrl("hi")
    );
  });
});
