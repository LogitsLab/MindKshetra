import type { MoodLink } from "@/lib/sloka-utils";

/**
 * Props for the theme views. Built on the server (components/theme/routes.tsx)
 * so the client never loads data/themes.json or full verse rows: list rows are
 * trimmed previews, the way list pages elsewhere trim theirs.
 *
 * Bilingual fields carry both languages on the English routes (the reader can
 * switch language in place) and Hindi only on the /hi routes.
 */

export type ThemeLang = "en" | "hi";
export type Bilingual = { en: string; hi: string };

export type ThemeFeaturedVerse = {
  id: number;
  ref: string;
  /** Opening pāda of the Sanskrit verse, Devanagari. */
  sanskrit: string;
  translation: Bilingual;
};

export type ThemeVerseRow = {
  id: number;
  ref: string;
  preview: Bilingual;
};

export type ThemeChapterGroup = {
  chapter: number;
  label: Bilingual;
  verses: ThemeVerseRow[];
};

export type ThemeDetailData = {
  slug: string;
  name: Bilingual;
  heading: Bilingual;
  intro: Bilingual;
  care: boolean;
  verseCount: number;
  featured: ThemeFeaturedVerse[];
  chapters: ThemeChapterGroup[];
  moods: MoodLink[];
};

export type ThemeIndexEntry = {
  slug: string;
  name: Bilingual;
  summary: Bilingual;
  count: number;
};

export type ThemeIndexGroup = {
  id: string;
  name: Bilingual;
  themes: ThemeIndexEntry[];
};
