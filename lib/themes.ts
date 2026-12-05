import "server-only";
import themesData from "@/data/themes.json";
import { formatVerseRef, type MoodLink } from "@/lib/sloka-utils";
import type { Mood, Sloka } from "@/lib/types";
import { splitVerseLines } from "@/lib/verseDisplay";

/**
 * Theme pages: one reference page per verse tag (/theme/anger,
 * /hi/theme/anger). Every verse in data/slokas.json carries 1–6 of 26 theme
 * tags, but nothing rendered a page per theme, so a search for "bhagavad gita
 * on anger" or "गीता में कर्तव्य" had nowhere to land.
 *
 * Mood pages (/mood/[id]) are curated guidance for a feeling; theme pages are
 * the reference view: an authored introduction, a few key verses, then every
 * verse carrying the tag in chapter order.
 *
 * Copy lives in data/themes.json and is authored in English and Hindi
 * together. Server-only because the JSON carries every intro in both
 * languages: client views receive only the slice they render, as props.
 */

export type ThemeLang = "en" | "hi";
export type Bilingual = { en: string; hi: string };
export type ThemeGroupId = "action" | "mind" | "hard" | "steady";

export type Theme = {
  /** Tag id as stored on verses, e.g. "anxiety_fear". */
  tag: string;
  /** URL segment: the tag in kebab case, e.g. "anxiety-fear". */
  slug: string;
  group: ThemeGroupId;
  name: Bilingual;
  /** Page title ("Bhagavad Gita on anger: verses and meaning"). */
  seoTitle: Bilingual;
  /** Meta description, ≤ 160 characters. */
  description: Bilingual;
  /** One line for the /theme index. */
  summary: Bilingual;
  /** Authored introduction, 90–150 words, citing 2–4 verses. */
  intro: Bilingual;
  /** Key verses as "chapter.verse" refs; each carries this theme's tag. */
  featured: string[];
  /** Show the helplines link (themes someone may arrive at while struggling). */
  care?: boolean;
};

export const THEMES: readonly Theme[] = themesData as Theme[];

/** Index sections, in display order. Themes keep their file order within each. */
export const THEME_GROUPS: readonly { id: ThemeGroupId; name: Bilingual }[] = [
  { id: "action", name: { en: "Action and duty", hi: "कर्म और कर्तव्य" } },
  { id: "mind", name: { en: "The mind and its pulls", hi: "मन और उसके खिंचाव" } },
  { id: "hard", name: { en: "Hard seasons", hi: "कठिन समय" } },
  { id: "steady", name: { en: "Steadiness and devotion", hi: "स्थिरता और भक्ति" } },
];

/**
 * The URL segment for a tag. Kept as a pure rule (underscores → hyphens) so
 * the verse page can link a tag chip without loading this module; the theme
 * tests assert every entry's slug follows it.
 */
export function themeSlug(tag: string): string {
  return tag.replace(/_/g, "-");
}

export function themePath(slug: string, lang: ThemeLang = "en"): string {
  return lang === "hi" ? `/hi/theme/${slug}` : `/theme/${slug}`;
}

export function themeIndexPath(lang: ThemeLang = "en"): string {
  return lang === "hi" ? "/hi/theme" : "/theme";
}

export function getThemeBySlug(slug: string): Theme | undefined {
  return THEMES.find((t) => t.slug === slug);
}

export function getThemeByTag(tag: string): Theme | undefined {
  return THEMES.find((t) => t.tag === tag);
}

/** H1: the search phrase before the colon ("Bhagavad Gita on anger"). */
export function themeHeading(theme: Theme, lang: ThemeLang): string {
  return theme.seoTitle[lang].split(":")[0].trim();
}

/** "2.47" → { chapter: 2, verse: 47 }; null for anything else. */
export function parseVerseRef(
  ref: string
): { chapter: number; verse: number } | null {
  const m = ref.trim().match(/^(\d{1,2})\.(\d{1,3})$/);
  if (!m) return null;
  return { chapter: Number(m[1]), verse: Number(m[2]) };
}

/** Every verse carrying `tag`, in chapter order. */
export function themeVerses(tag: string, slokas: Sloka[]): Sloka[] {
  return slokas
    .filter((s) => s.tags.includes(tag))
    .sort((a, b) => a.chapter - b.chapter || a.verse_number - b.verse_number);
}

/** Resolve featured refs against the corpus, skipping any that do not resolve. */
export function featuredVerses(theme: Theme, slokas: Sloka[]): Sloka[] {
  const byRef = new Map(slokas.map((s) => [formatVerseRef(s), s]));
  const out: Sloka[] = [];
  for (const ref of theme.featured) {
    const sloka = byRef.get(ref);
    if (sloka) out.push(sloka);
  }
  return out;
}

/**
 * Mood pages whose mood maps to this tag. A tag a mood lists first is that
 * mood's main subject, so those come first; ties keep the moods' own order.
 */
export function moodsForTag(tag: string, moods: Mood[]): MoodLink[] {
  return moods
    .map((mood, order) => ({ mood, order, rank: mood.tags.indexOf(tag) }))
    .filter(({ rank }) => rank >= 0)
    .sort((a, b) => a.rank - b.rank || a.order - b.order)
    .map(({ mood }) => ({
      id: mood.id,
      label: mood.label,
      labelHi: mood.labelHi,
    }));
}

/**
 * Some Hindi translations cover a passage and open with its range
 * ("।।2.62 -- 2.63।। …"). The marker is noise in a list preview.
 */
export function stripPassageMarker(text: string): string {
  return text
    .replace(/^\s*[।|]{1,2}\s*\d+\.\d+(?:\s*[-–—]+\s*\d+\.\d+)?\s*[।|]{1,2}\s*/, "")
    .trim();
}

/** "अर्जुन उवाच", "सञ्जय उवाच", "श्री भगवानुवाच": who speaks, not the verse. */
const SPEAKER_LABEL = /^\s*(?:श्री\s*भगवानुवाच|[^\s।|]+\s+उवाच)\s*/;

/**
 * The verse's opening pāda for a preview card, without the speaker label some
 * verses begin with: the label is not part of the verse's metre, and it would
 * take the first words of a one-line preview (2.4, 18.73).
 */
export function verseOpening(sanskrit: string): string {
  const lines = splitVerseLines(sanskrit);
  const first = (lines[0] ?? "").replace(SPEAKER_LABEL, "").trim();
  return first || (lines[1] ?? "").trim();
}
