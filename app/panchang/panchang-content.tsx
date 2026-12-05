import type { Metadata } from "next";
import PanchangView, {
  type DailyPanchang,
  type VotdPayload,
} from "@/components/PanchangView";
import { computeDailyPanchang } from "@/lib/astrology/daily-panchang";
import { festivalsForDailyPanchang } from "@/lib/astrology/festivals";
import { resolveIanaTz } from "@/lib/astrology/geo";
import { getVerseOfTheDaySelection } from "@/lib/day-seed";
import type { AppLang } from "@/lib/i18n/dictionary";
import { localDayString } from "@/lib/practice-streaks";
import { pageMetadata } from "@/lib/seo";
import { formatVerseRef } from "@/lib/sloka-utils";

/**
 * Today's panchang, shared by /panchang and its Hindi twin /hi/panchang.
 *
 * It is rendered on the server for the same default sky as /api/panchang
 * (New Delhi). The page used to ship a heading and a loading skeleton and
 * fetch everything after hydration, so "today's panchang" had no tithi or
 * nakshatra in its HTML. Needs ./ephemeris traced for both routes
 * (next.config.mjs), or it would silently compute under Moshier.
 */

const DEFAULT_LAT = 28.6139;
const DEFAULT_LNG = 77.209;

const COPY = {
  en: {
    title: "Today's Panchang (Aaj Ka Panchang): tithi, nakshatra, yoga",
    description:
      "Today's tithi, nakshatra, yoga, karana and vaar with sunrise and sunset, computed from the Swiss Ephemeris at local sunrise.",
  },
  hi: {
    title: "आज का पंचांग: तिथि, नक्षत्र, योग और करण",
    description:
      "आज की तिथि, नक्षत्र, योग, करण और वार, सूर्योदय और सूर्यास्त के समय के साथ। स्थानीय सूर्योदय पर स्विस एफ़ेमेरिस से गणना।",
  },
} as const;

export function panchangMetadata(lang: AppLang): Metadata {
  return pageMetadata({ ...COPY[lang], path: "/panchang", lang });
}

function todaysPanchang(): DailyPanchang | null {
  try {
    const ianaTz = resolveIanaTz(DEFAULT_LAT, DEFAULT_LNG);
    const date = localDayString(ianaTz, new Date());
    const panchang = computeDailyPanchang(date, DEFAULT_LAT, DEFAULT_LNG, ianaTz);
    return {
      ...panchang,
      festivals: festivalsForDailyPanchang(panchang, DEFAULT_LAT, DEFAULT_LNG),
    };
  } catch (err) {
    console.warn(
      "[panchang] server render failed, client will fetch:",
      err instanceof Error ? err.message : err
    );
    return null;
  }
}

async function todaysVerse(): Promise<VotdPayload | null> {
  try {
    const selection = await getVerseOfTheDaySelection();
    if (!selection) return null;
    const { sloka } = selection;
    return {
      id: sloka.id,
      ref: formatVerseRef(sloka),
      // Only what the verse card renders; the full row carries commentary.
      sloka: {
        chapter: sloka.chapter,
        verse_number: sloka.verse_number,
        sanskrit_devanagari: sloka.sanskrit_devanagari,
        english_translation: sloka.english_translation,
        hindi_translation: sloka.hindi_translation,
      },
    };
  } catch {
    return null;
  }
}

export async function PanchangContent() {
  const [initialPanchang, initialVotd] = await Promise.all([
    Promise.resolve(todaysPanchang()),
    todaysVerse(),
  ]);
  return (
    <div className="animate-fade">
      <PanchangView initialPanchang={initialPanchang} initialVotd={initialVotd} />
    </div>
  );
}
