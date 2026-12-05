import type { ThemeLang } from "@/components/theme/types";

/**
 * UI strings for the theme views, authored in English and Hindi together.
 * Kept beside the views rather than in lib/i18n because the Hindi routes force
 * a language that may differ from the reader's UI language, so the views pick
 * strings by their resolved `lang`, not through `useLanguage().t`.
 */
export const THEME_COPY = {
  breadcrumbThemes: { en: "Themes", hi: "विषय" },
  indexTitle: {
    en: "The Bhagavad Gita, theme by theme",
    hi: "विषय के अनुसार भगवद्गीता",
  },
  indexIntro: {
    en: "Every verse carries one or more themes. Choose one for a short introduction, its key verses, and every verse on it in chapter order.",
    hi: "हर श्लोक एक या अधिक विषयों से जुड़ा है। कोई विषय चुनिए: एक छोटा परिचय, उसके प्रमुख श्लोक, और उस विषय के सभी श्लोक अध्याय-क्रम में।",
  },
  keyVerses: { en: "Key verses", hi: "प्रमुख श्लोक" },
  allVerses: { en: "Every verse on this theme", hi: "इस विषय के सभी श्लोक" },
  moodsTitle: { en: "Feeling this right now?", hi: "अभी ऐसा महसूस हो रहा है?" },
  moodsBody: {
    en: "These pages gather verses for how you feel.",
    hi: "ये पृष्ठ आपकी मनःस्थिति के लिए चुने हुए श्लोक देते हैं।",
  },
  allThemes: { en: "All themes", hi: "सभी विषय" },
} as const;

export function verseCountLabel(n: number, lang: ThemeLang): string {
  if (lang === "hi") return `${n} श्लोक`;
  return n === 1 ? "1 verse" : `${n} verses`;
}

export function verseSpanLabel(
  verses: number,
  chapters: number,
  lang: ThemeLang
): string {
  if (lang === "hi") return `${chapters} अध्यायों में ${verses} श्लोक`;
  return `${verseCountLabel(verses, lang)} across ${chapters} ${
    chapters === 1 ? "chapter" : "chapters"
  }`;
}

export function inChapterOrderLabel(n: number, lang: ThemeLang): string {
  return lang === "hi"
    ? `${n} श्लोक, अध्याय-क्रम में`
    : `${verseCountLabel(n, lang)}, in chapter order`;
}

export function readVerseLabel(ref: string, lang: ThemeLang): string {
  return lang === "hi" ? `श्लोक ${ref} पढ़ें` : `Read verse ${ref}`;
}

/** The other-language twin, labelled in its own language. */
export function otherLanguageLabel(lang: ThemeLang): string {
  return lang === "hi" ? "Read in English" : "हिंदी में पढ़ें";
}
