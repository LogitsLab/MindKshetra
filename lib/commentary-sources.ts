import sources from "@/data/commentary-sources.json";

/**
 * Who actually wrote each verse text field.
 *
 * Every English commentary used to carry one static credit, "After Swami
 * Sivananda", and every Hindi commentary "based on Swami Ramsukhdas" — but
 * the corpus mixes sources (the QA script falls back to Prabhupada's purports
 * where Sivananda's text was unusable, and the Hindi commentary is
 * Chinmayananda's). On a scripture site a wrong credit is a factual error,
 * and for copyrighted texts it is also a licensing one. data/commentary-
 * sources.json records the verified source per field; this turns it into
 * credit lines.
 *
 * "mindkshetra" marks text written for MindKshetra itself, where no published
 * commentary covers the verse (mostly the lists of warriors in Chapter 1). It
 * is not a person and the text is not "after" anyone, so it gets its own
 * credit line and is never named as an author or translator.
 */
export type SourceId =
  | "sivananda"
  | "prabhupada"
  | "chinmayananda"
  | "ramsukhdas"
  | "tejomayananda"
  | "mindkshetra"
  | "unknown";

type Field =
  | "english_meaning"
  | "hindi_meaning"
  | "english_translation"
  | "hindi_translation";

type SourcesFile = {
  defaults: Partial<Record<Field, SourceId | null>>;
  overrides: Record<string, Partial<Record<Field, SourceId | null>>>;
};

const data = sources as SourcesFile;

const AUTHOR: Record<
  Exclude<SourceId, "unknown" | "mindkshetra">,
  { en: string; hi: string }
> = {
  sivananda: { en: "Swami Sivananda", hi: "स्वामी शिवानन्द" },
  prabhupada: {
    en: "A.C. Bhaktivedanta Swami Prabhupada",
    hi: "ए.सी. भक्तिवेदान्त स्वामी प्रभुपाद",
  },
  chinmayananda: { en: "Swami Chinmayananda", hi: "स्वामी चिन्मयानन्द" },
  ramsukhdas: { en: "Swami Ramsukhdas", hi: "स्वामी रामसुखदास" },
  tejomayananda: { en: "Swami Tejomayananda", hi: "स्वामी तेजोमयानन्द" },
};

/** Credit line for text written for MindKshetra (see SourceId). */
const OWN_TEXT = {
  en: "Written for MindKshetra",
  hi: "MindKshetra के लिए लिखित",
};

export function verseSource(
  chapter: number,
  verse: number,
  field: Field
): SourceId {
  const override = data.overrides[`${chapter}.${verse}`]?.[field];
  return override ?? data.defaults[field] ?? "unknown";
}

/** The person behind a source, or null when there is no person to name. */
function author(id: SourceId) {
  return id === "unknown" || id === "mindkshetra" ? null : AUTHOR[id];
}

function commentaryCredit(id: SourceId, lang: "en" | "hi"): string {
  if (id === "mindkshetra") return OWN_TEXT[lang];
  const person = author(id);
  if (lang === "en") {
    return person ? `After ${person.en}` : "Traditional commentary";
  }
  return person ? `${person.hi} के भाष्य पर आधारित` : "पारम्परिक भाष्य";
}

export type VerseCredits = {
  /** Shown under the English commentary, in English. */
  englishCommentary: string;
  /** Shown under the Hindi commentary, in Hindi. */
  hindiCommentary: string;
  /** Translator names for structured data; null when unverified. */
  englishTranslation: string | null;
  hindiTranslation: string | null;
};

export function verseCredits(chapter: number, verse: number): VerseCredits {
  return {
    englishCommentary: commentaryCredit(
      verseSource(chapter, verse, "english_meaning"),
      "en"
    ),
    hindiCommentary: commentaryCredit(
      verseSource(chapter, verse, "hindi_meaning"),
      "hi"
    ),
    englishTranslation:
      author(verseSource(chapter, verse, "english_translation"))?.en ?? null,
    hindiTranslation:
      author(verseSource(chapter, verse, "hindi_translation"))?.en ?? null,
  };
}
