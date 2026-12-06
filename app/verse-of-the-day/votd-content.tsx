import type { Metadata } from "next";
import LocalizedEmptyState from "@/components/LocalizedEmptyState";
import SlokaPageClient from "@/components/SlokaPageClient";
import VerseOfTheDayHeader from "@/components/VerseOfTheDayHeader";
import { getChapterMeta } from "@/lib/chapters";
import { verseCredits } from "@/lib/commentary-sources";
import { getVerseOfTheDaySelection } from "@/lib/day-seed";
import type { AppLang } from "@/lib/i18n/dictionary";
import { pageMetadata } from "@/lib/seo";
import {
  formatVerseRef,
  getAdjacentSlokas,
  getTeachingPassage,
} from "@/lib/slokas";
import { versePopularName } from "@/lib/verse-names";
import { votdReelPublicUrl } from "@/lib/votd-community";
import { istDayKey } from "@/lib/votd-reel-layout";
import { splitVerseLines } from "@/lib/verseDisplay";

/**
 * The verse of the day, shared by /verse-of-the-day and its Hindi twin.
 *
 * Its own intent ("bhagavad gita verse of the day", "today's shloka",
 * "आज का गीता श्लोक"), so its own title and canonical rather than the root
 * defaults. The share card is today's verse card.
 */
export async function votdMetadata(lang: AppLang): Promise<Metadata> {
  const sloka = (await getVerseOfTheDaySelection())?.sloka;
  const ref = sloka ? formatVerseRef(sloka) : null;
  const hi = lang === "hi";
  return pageMetadata({
    title: hi
      ? "आज का गीता श्लोक"
      : "Bhagavad Gita verse of the day (today's shloka)",
    description: hi
      ? `${
          ref ? `आज का भगवद्गीता श्लोक ${ref} है: ` : "आज का भगवद्गीता श्लोक: "
        }संस्कृत, लिप्यंतरण, हिंदी और अंग्रेज़ी अर्थ सहित, आज के चंद्र नक्षत्र के अनुसार चुना गया। हर दिन एक नया श्लोक।`
      : `${
          ref ? `Today's Bhagavad Gita shloka is ${ref}: ` : "Today's Bhagavad Gita shloka: "
        }Sanskrit, transliteration, Hindi and English meaning, chosen for today's Moon. A new verse every day.`,
    path: "/verse-of-the-day",
    lang,
    image: sloka
      ? {
          url: `/api/og/verse/${sloka.id}`,
          alt: hi ? `भगवद्गीता ${ref}` : `Bhagavad Gita ${ref}`,
        }
      : undefined,
  });
}

export async function VotdContent() {
  const selection = await getVerseOfTheDaySelection();
  const sloka = selection?.sloka ?? null;

  if (!sloka) {
    return (
      <div className="mx-auto max-w-lg py-12">
        <LocalizedEmptyState
          titleKey="votdUnavailable"
          bodyKey="votdUnavailableBody"
        />
      </div>
    );
  }

  const [{ prev, next }, passage] = await Promise.all([
    getAdjacentSlokas(sloka.id),
    getTeachingPassage(sloka.id),
  ]);

  const ref = formatVerseRef(sloka);
  const preview = splitVerseLines(sloka.sanskrit_devanagari).slice(0, 2);

  return (
    <div className="animate-fade">
      <VerseOfTheDayHeader
        verseRef={ref}
        preview={preview}
        nakshatra={selection?.nakshatra?.name ?? null}
        reelUrl={votdReelPublicUrl(istDayKey())}
      />
      {/* The header above carries this page's H1, so the verse heading
          steps down to an H2 — the page used to ship two H1s. */}
      <SlokaPageClient
        sloka={sloka}
        chapterMeta={getChapterMeta(sloka.chapter)}
        prev={prev}
        next={next}
        passage={passage}
        popularName={versePopularName(sloka.chapter, sloka.verse_number)}
        credits={verseCredits(sloka.chapter, sloka.verse_number)}
        headingLevel="h2"
      />
    </div>
  );
}
