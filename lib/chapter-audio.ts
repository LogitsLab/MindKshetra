import type { AppLang } from "@/lib/i18n/dictionary";

/**
 * Full-chapter recordings: the chapter in Sanskrit with a translation, one
 * recording per chapter per UI language.
 *
 * These are Om Swami's published recordings on YouTube, not MindKshetra's own
 * files: they are *linked and embedded*, never downloaded or re-hosted. That is
 * the only licensing-safe way to offer them, and it is why this table holds
 * video ids rather than bucket paths like `lib/audio/manifest.ts` does.
 *
 * TWO SERIES, which sound nothing alike — hence `kind`, which picks the blurb
 * so nobody presses play on a 10-minute chant expecting a 26-minute reading:
 *
 *  - `spoken` (chapters 1-4): recited, then translated aloud, separately in
 *    English and Hindi. Long: 26-43 minutes.
 *  - `chanting` (chapters 5-10): sung in Sanskrit with English translation,
 *    with Chetan Ghodeshwar and Sonal Dutta. Short: 10-16 minutes.
 *
 * Chapters absent from the table render the "coming soon" state. Adding a
 * chapter is one line — no component change.
 */
export type ChapterAudioKind = "spoken" | "chanting";

export type ChapterAudioTrack = {
  videoId: string;
  /** Runtime as published, rounded to whole minutes, for the duration hint. */
  minutes: number;
  kind: ChapterAudioKind;
};

/** Who recorded each series, shown wherever one is offered. */
export const CHAPTER_AUDIO_CREDIT: Record<ChapterAudioKind, string> = {
  spoken: "Om Swami",
  chanting: "Om Swami, Chetan Ghodeshwar and Sonal Dutta",
};

/** The series still being released chapter by chapter, per language. */
const PLAYLISTS: Record<AppLang, string> = {
  en: "PLr1IjOKSXurQTotIJA8kGkt9gNQszU4x6",
  hi: "PLr1IjOKSXurTZXcoEGoBrUCcSSuj1p-bt",
};

/**
 * Chapters 5-10, shared by both languages ON PURPOSE. The chanting series has
 * no Hindi edition, and a Hindi reader is better served by Sanskrit chanting
 * with an English translation than by an empty card: the chanting is the
 * substance, and only the translation is in the other language. The blurb says
 * so rather than pretending the translation is Hindi — see
 * `chapterTranslationBlurbChanting` in the gita namespace.
 *
 * One object, spread into both languages, so the two can never drift apart.
 */
const CHANTING: Record<number, ChapterAudioTrack> = {
  5: { videoId: "DA3AvWgGi04", minutes: 10, kind: "chanting" },
  6: { videoId: "Bj5yrVzWgsE", minutes: 16, kind: "chanting" },
  7: { videoId: "gxDCWcrGUGA", minutes: 11, kind: "chanting" },
  8: { videoId: "C-8M1YVfz1Q", minutes: 10, kind: "chanting" },
  9: { videoId: "7rG1ZtZDS0k", minutes: 12, kind: "chanting" },
  10: { videoId: "TxLMZOyqCbE", minutes: 14, kind: "chanting" },
};

const TRACKS: Record<AppLang, Record<number, ChapterAudioTrack>> = {
  en: {
    1: { videoId: "I8xpNIKDFNk", minutes: 26, kind: "spoken" },
    2: { videoId: "PVc7nZvRj-4", minutes: 43, kind: "spoken" },
    3: { videoId: "V7NeS85o0NA", minutes: 27, kind: "spoken" },
    4: { videoId: "LwBpbeCi530", minutes: 26, kind: "spoken" },
    ...CHANTING,
  },
  hi: {
    1: { videoId: "j-DTc6Epmhg", minutes: 26, kind: "spoken" },
    2: { videoId: "AguJpKvNj3s", minutes: 39, kind: "spoken" },
    3: { videoId: "NfzNFrqVQ9c", minutes: 28, kind: "spoken" },
    4: { videoId: "HmyDHsZha84", minutes: 28, kind: "spoken" },
    ...CHANTING,
  },
};

/** The recording for this chapter in this language, or null when unpublished. */
export function chapterAudioTrack(
  chapter: number,
  lang: AppLang
): ChapterAudioTrack | null {
  return TRACKS[lang]?.[chapter] ?? null;
}

/** Chapters with a recording in this language, ascending. */
export function chaptersWithAudio(lang: AppLang): number[] {
  return Object.keys(TRACKS[lang] ?? {})
    .map(Number)
    .sort((a, b) => a - b);
}

/**
 * Privacy-preserving embed. `youtube-nocookie.com` holds off on YouTube's
 * tracking cookies, and the component only ever builds this URL after the
 * reader presses play — nothing is requested from Google before that.
 */
export function chapterAudioEmbedUrl(track: ChapterAudioTrack): string {
  const params = new URLSearchParams({
    autoplay: "1",
    rel: "0",
    modestbranding: "1",
    playsinline: "1",
  });
  return `https://www.youtube-nocookie.com/embed/${track.videoId}?${params}`;
}

/** Canonical watch link — for "open on YouTube" and for the mobile handoff. */
export function chapterAudioWatchUrl(track: ChapterAudioTrack): string {
  return `https://www.youtube.com/watch?v=${track.videoId}`;
}

/** The ongoing series in this language, for the "coming soon" state. */
export function chapterAudioPlaylistUrl(lang: AppLang): string {
  return `https://www.youtube.com/playlist?list=${PLAYLISTS[lang]}`;
}
