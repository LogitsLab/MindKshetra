import type { Metadata } from "next";
import type { AppLang } from "@/lib/i18n/dictionary";
import { pageMetadata } from "@/lib/seo";

/**
 * Metadata for the feelings index, shared by /mood and its Hindi twin
 * /hi/mood. Both render MoodPageClient, which takes its language from the URL.
 */

const COPY = {
  en: {
    title: "Bhagavad Gita verses for how you feel",
    description:
      "Choose how you feel (anxious, sad, angry, lost or grieving) and read Bhagavad Gita verses that meet you there, with Sanskrit, Hindi and English meaning.",
  },
  hi: {
    title: "मन के हर भाव के लिए भगवद्गीता के श्लोक",
    description:
      "चुनें कि मन कैसा है (चिंतित, उदास, क्रोधित, उलझन में या शोक में) और उसी भाव के लिए भगवद्गीता के श्लोक पढ़ें, संस्कृत, हिंदी और अंग्रेज़ी अर्थ सहित।",
  },
} as const;

export function moodIndexMetadata(lang: AppLang): Metadata {
  return pageMetadata({ ...COPY[lang], path: "/mood", lang });
}
