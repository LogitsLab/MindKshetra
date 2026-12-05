import "server-only";
import type { FeaturedVerse } from "@/components/HomePageClient";
import { getVerseOfTheDaySelection } from "@/lib/day-seed";
import { formatVerseRef, getSlokaByRef } from "@/lib/slokas";
import { splitVerseLines } from "@/lib/verseDisplay";

async function toFeatured(offsetDays: number): Promise<FeaturedVerse | null> {
  const when = new Date(Date.now() + offsetDays * 86_400_000);
  const selection = await getVerseOfTheDaySelection(when);
  const sloka =
    selection?.sloka ?? (offsetDays === 0 ? await getSlokaByRef(2, 47) : null);
  if (!sloka) return null;

  return {
    id: sloka.id,
    chapter: sloka.chapter,
    verseNumber: sloka.verse_number,
    ref: formatVerseRef(sloka),
    sanskritLines: splitVerseLines(sloka.sanskrit_devanagari).slice(0, 2),
    english: sloka.english_translation,
    hindi: sloka.hindi_translation,
    nakshatra: selection?.nakshatra?.name ?? null,
  };
}

/**
 * Today's verse for "/" and /today: the verse of the day (2.47 if today has
 * none), else the most recent of the two days before.
 */
export async function getFeaturedVerse(): Promise<FeaturedVerse> {
  const candidates = await Promise.all([0, -1, -2].map(toFeatured));
  const verse = candidates.find((v): v is FeaturedVerse => v !== null);
  if (!verse) {
    throw new Error("Featured verse missing from dataset");
  }
  return verse;
}
