import { chapterRomanizedName, getChapterMetas } from "@/lib/chapters";
import { absoluteUrl } from "@/lib/site";

export const dynamic = "force-static";

/**
 * /llms.txt (llmstxt.org): a short markdown map of the site for agents and
 * developers. Search engines ignore it, so it carries no SEO weight; the job
 * is to be accurate and small. Links are absolute on the canonical origin, so
 * an agent never follows a dev host. Built from data/chapters.json so chapter
 * names cannot drift from the pages.
 */
export async function GET() {
  const link = (label: string, path: string, note: string) =>
    `- [${label}](${absoluteUrl(path)}): ${note}`;

  const chapters = getChapterMetas().map((c) =>
    link(
      `Chapter ${c.number}: ${chapterRomanizedName(c)}`,
      `/explore/${c.number}`,
      `${c.name}, ${c.verses_count} verses`
    )
  );

  const body = [
    "# MindKshetra",
    "",
    "> A free, open-source Bhagavad Gita companion: all 701 verses in Sanskrit, Hindi and English, verses for how you feel, today's Panchang, and Madhav, a guide that cites the verses it draws on.",
    "",
    "MindKshetra is nonprofit and free to use, with no ads, paywalls or in-app purchases; it is funded by donations (dāna). The code is open source under AGPL-3.0-or-later. The site is bilingual, English and Hindi. Every verse has Sanskrit (Devanagari), IAST transliteration, Hindi and English translations and word meanings, on its own page at /sloka/<n> (n = 1 to 701, in chapter order); /sitemap.xml lists them all. The Vedic astrology tools are informational only, never medical or financial advice.",
    "",
    "MindKshetra भगवद्गीता का निःशुल्क, मुक्त स्रोत साथी है: सभी 701 श्लोक संस्कृत, हिंदी और अंग्रेज़ी में शब्दार्थ सहित, आपकी मनोदशा से मेल खाते श्लोक, आज का पंचांग, और माधव, जो गीता के श्लोकों का हवाला देकर उत्तर देते हैं।",
    "",
    "## Chapters",
    "",
    ...chapters,
    "",
    "## Daily and guidance",
    "",
    link(
      "Verses for how you feel",
      "/mood",
      "choose a feeling (anxious, sad, angry, lost, grieving and more) and read verses that meet it"
    ),
    link(
      "Verse of the day",
      "/verse-of-the-day",
      "one verse a day, chosen for the day's Moon; changes at midnight IST"
    ),
    link(
      "Today's Panchang",
      "/panchang",
      "tithi, nakshatra, yoga, karana and vaar with sunrise and sunset, computed with the Swiss Ephemeris"
    ),
    link(
      "Ask Madhav",
      "/madhav",
      "questions answered from the Gita with chapter and verse cited, in English or Hindi; not a substitute for professional care"
    ),
    "",
    "## About",
    "",
    link("Support and about", "/support", "why it is free, how dāna funds it, and where the money goes"),
    link("Privacy", "/privacy", "what is collected on web and mobile, and how it is protected"),
    "- [Source code](https://github.com/LogitsLab/MindKshetra): the website and API, AGPL-3.0-or-later",
    "",
  ].join("\n");

  return new Response(body, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
