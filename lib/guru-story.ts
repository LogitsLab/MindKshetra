/**
 * The Om Swami story: four slides, and the "has it been seen" flag behind
 * the dot on the header button.
 *
 * The slide list is data rather than JSX so a test can assert the shape
 * without rendering, and so the app can share the same ordering.
 */
import type { DictKey } from "@/lib/i18n/dictionary";

export type GuruSlide = {
  /** Stable id — used for keys and for the analytics event name. */
  id: "bow" | "monk" | "return" | "offering";
  titleKey?: DictKey;
  bodyKey?: DictKey;
  /** Slide 1 is the mantra, which has its own three-part layout. */
  mantra?: boolean;
  /** Slide 4 carries the one brass element and the disclaimer. */
  closing?: boolean;
};

export const GURU_SLIDES: readonly GuruSlide[] = [
  { id: "bow", mantra: true },
  { id: "monk", titleKey: "guruSlide2Title", bodyKey: "guruSlide2Body" },
  { id: "return", titleKey: "guruSlide3Title", bodyKey: "guruSlide3Body" },
  { id: "offering", titleKey: "guruSlide4Title", bodyKey: "guruSlide4Body", closing: true },
] as const;

export const GURU_SLIDE_COUNT = GURU_SLIDES.length;

/** Where his own writing lives. The app links out rather than reproducing it. */
/**
 * Sanskrit, identical in both languages. GuruClient imports this rather
 * than keeping its own copy: the slides and the page it opens must show the
 * same invocation, and two constants is how they stop doing so.
 */
export const INVOCATION = "ॐ गुरुवे नमः";

export const OM_SWAMI_URL = "https://os.me";

export const GURU_SEEN_KEY = "mindkshetra-guru-seen";

/**
 * The dot on the header button is shown until the slides have been watched
 * through to the end. It is deliberately one-shot: a badge that comes back
 * would be nagging, and this is a dedication, not a feature to drive.
 */
export function readGuruSeen(): boolean {
  try {
    return localStorage.getItem(GURU_SEEN_KEY) === "1";
  } catch {
    // Private mode, or storage disabled. Treat as seen rather than showing a
    // dot on every single visit that can never be cleared.
    return true;
  }
}

export function writeGuruSeen(): void {
  try {
    localStorage.setItem(GURU_SEEN_KEY, "1");
  } catch {
    /* nothing to do: the dot simply stays until storage works */
  }
}

/** Clamp a slide index into range, so a stray key press cannot escape it. */
export function clampSlide(i: number): number {
  // NaN means "no idea", which is the first slide. Infinity means "past the
  // end", which is the last one -- so the clamp has to come before the
  // finiteness check, not instead of it.
  if (Number.isNaN(i)) return 0;
  return Math.trunc(Math.max(0, Math.min(GURU_SLIDE_COUNT - 1, i)));
}
