import type { Paksha } from "@/lib/astrology/festivals";
import type { EkadashiDay } from "@/lib/ekadashi";
import type { AppLang } from "@/lib/i18n/dictionary";
import { toHindiPath } from "@/lib/i18n-routes";

/**
 * Copy for /ekadashi, /ekadashi/[year] and their /hi twins, authored EN and
 * HI together. Client-safe: no engine imports.
 *
 * Calendar information only. Nothing here states a fasting rule, a parana
 * time or an obligation: the page says where traditions differ and leaves
 * observance to them.
 */
const en = {
  eyebrow: "Ekadashi calendar",
  indexTitle: "When is Ekadashi?",
  indexIntro:
    "Ekadashi is the eleventh lunar day (tithi) of each fortnight, so it comes twice a month. Many keep it as a day of fasting, prayer or quiet reading. Here are the coming dates, each with its traditional name and one verse of the Gita to sit with.",
  yearTitle: "Ekadashi {year}",
  yearIntro:
    "All {count} Ekadashis of {year}, each with its traditional name, lunar month and one verse of the Gita to sit with.",
  yearIntroPlain:
    "The Ekadashis of {year}, each with its traditional name, lunar month and one verse of the Gita to sit with.",
  nextLabel: "Next Ekadashi",
  firstOfYearLabel: "First Ekadashi of {year}",
  nextTag: "Next",
  ctaVerse: "Read the verse for {name}",
  ctaUpcoming: "See the next Ekadashi",
  tithiSpan: "Ekadashi tithi in New Delhi: {start} to {end} IST.",
  tithiUntil: "Ekadashi tithi in New Delhi until {end} IST.",
  tithiFrom: "Ekadashi tithi in New Delhi from {start} IST, ending before the next sunrise.",
  mayDiffer: "Almanacs may differ by a day for this Ekadashi.",
  monthShukla: "Shukla paksha of {month}",
  monthKrishna: "Krishna paksha of {month} ({amanta} in amanta calendars)",
  monthAdhika: "{paksha} paksha of {month}, the extra lunar month",
  alsoKnownAs: "Also called {names}",
  verseLabel: "Verse {ref}",
  gitaJayantiLink: "Also Gita Jayanti: the 18-day reading plan",
  placeNote:
    "Dates are for New Delhi and match the Panchang: an Ekadashi is kept on the day its tithi holds at sunrise (the first, if two), or on the day it runs if it meets no sunrise. Almanacs, Vaishnava ones among them, can differ by a day.",
  placeLink: "See the dates for your city",
  yearLink: "All Ekadashis of {year}",
  listHeading: "All Ekadashis of {year}",
  upcomingLink: "Upcoming Ekadashis",
  noDates: "Ekadashi dates are not available right now.",
  method:
    "Computed with the Swiss Ephemeris at local sunrise in New Delhi (Lahiri ayanamsa), by the same engine as the Panchang, which also names each Ekadashi. Month names are purnimanta (North Indian); amanta calendars give a krishna-paksha Ekadashi the previous month's name. Regional almanacs can differ by a day. This calendar is for information; for vows and how to keep them, follow your own tradition.",
  readInHindi: "हिंदी में पढ़ें",
  breadcrumb: "Ekadashi",
  listName: "Ekadashi dates {year}",
  upcomingListName: "Upcoming Ekadashi dates",
} as const;

const hi: Record<keyof typeof en, string> = {
  eyebrow: "एकादशी कैलेंडर",
  indexTitle: "एकादशी कब है?",
  indexIntro:
    "एकादशी हर पक्ष की ग्यारहवीं तिथि है, इसलिए यह महीने में दो बार आती है। बहुत से लोग इसे उपवास, प्रार्थना या शांत पाठ के दिन के रूप में रखते हैं। यहाँ आने वाली तिथियाँ हैं, हर एक का पारंपरिक नाम और साथ बैठने के लिए गीता का एक श्लोक।",
  yearTitle: "एकादशी {year}",
  yearIntro:
    "{year} की सभी {count} एकादशियाँ, हर एक का पारंपरिक नाम, चंद्र मास और साथ बैठने के लिए गीता का एक श्लोक।",
  yearIntroPlain:
    "{year} की एकादशियाँ, हर एक का पारंपरिक नाम, चंद्र मास और साथ बैठने के लिए गीता का एक श्लोक।",
  nextLabel: "अगली एकादशी",
  firstOfYearLabel: "{year} की पहली एकादशी",
  nextTag: "अगली",
  ctaVerse: "{name} का श्लोक पढ़ें",
  ctaUpcoming: "अगली एकादशी देखें",
  tithiSpan: "नई दिल्ली में एकादशी तिथि: {start} से {end} तक (IST)।",
  tithiUntil: "नई दिल्ली में एकादशी तिथि {end} तक (IST)।",
  tithiFrom: "नई दिल्ली में एकादशी तिथि {start} (IST) से, अगले सूर्योदय से पहले तक।",
  mayDiffer: "इस एकादशी के दिन में पंचांगों के बीच एक दिन का अंतर हो सकता है।",
  monthShukla: "{month} शुक्ल पक्ष",
  monthKrishna: "{month} कृष्ण पक्ष (अमांत पंचांग में {amanta})",
  monthAdhika: "{month} (अतिरिक्त चंद्र मास), {paksha} पक्ष",
  alsoKnownAs: "इसे {names} भी कहते हैं",
  verseLabel: "श्लोक {ref}",
  gitaJayantiLink: "इसी दिन गीता जयंती: 18 दिन की पाठ योजना",
  placeNote:
    "तिथियाँ नई दिल्ली के लिए हैं और पंचांग से मेल खाती हैं: एकादशी उस दिन है जिसके सूर्योदय पर यह तिथि हो (दो दिन हों तो पहला दिन), और किसी सूर्योदय पर न हो तो वह दिन जिसमें यह चले। वैष्णव सहित कुछ पंचांगों में एक दिन का अंतर हो सकता है।",
  placeLink: "अपने शहर की तिथियाँ देखें",
  yearLink: "{year} की सभी एकादशियाँ",
  listHeading: "{year} की सभी एकादशियाँ",
  upcomingLink: "आने वाली एकादशियाँ",
  noDates: "एकादशी की तिथियाँ अभी उपलब्ध नहीं हैं।",
  method:
    "गणना स्विस एफ़ेमेरिस से नई दिल्ली के स्थानीय सूर्योदय पर (लाहिड़ी अयनांश) उसी इंजन से की गई है जिससे पंचांग बनता है; हर एकादशी का नाम भी वही देता है। मास के नाम पूर्णिमांत (उत्तर भारतीय) हैं; अमांत पंचांग कृष्ण पक्ष की एकादशी को पिछले मास का नाम देते हैं। क्षेत्रीय पंचांगों में एक दिन का अंतर हो सकता है। यह कैलेंडर जानकारी के लिए है; व्रत और उसके पालन के लिए अपनी परंपरा का अनुसरण करें।",
  readInHindi: "हिंदी में पढ़ें",
  breadcrumb: "एकादशी",
  listName: "एकादशी {year} की तिथियाँ",
  upcomingListName: "आने वाली एकादशी तिथियाँ",
};

export type EkadashiCopyKey = keyof typeof en;

export const EKADASHI_COPY: Record<AppLang, Record<EkadashiCopyKey, string>> = { en, hi };

/** Copy for a language, with `{name}` placeholders filled. */
export function ekText(
  lang: AppLang,
  key: EkadashiCopyKey,
  vars: Record<string, string | number> = {}
): string {
  return EKADASHI_COPY[lang][key].replace(/\{(\w+)\}/g, (m, name: string) =>
    name in vars ? String(vars[name]) : m
  );
}

export const PAKSHA_LABELS: Record<AppLang, Record<Paksha, string>> = {
  en: { shukla: "Shukla", krishna: "Krishna" },
  hi: { shukla: "शुक्ल", krishna: "कृष्ण" },
};

/**
 * "Krishna paksha of Margashirsha (Kartika in amanta calendars)": the
 * engine's purnimanta month, as /panchang prints it, plus the amanta name
 * where the two differ (the krishna paksha of a month that is not adhika).
 */
export function ekadashiMonthLine(
  day: Pick<
    EkadashiDay,
    "monthEn" | "monthHi" | "amantaMonthEn" | "amantaMonthHi" | "paksha" | "adhika"
  >,
  lang: AppLang
): string {
  const month = lang === "hi" ? day.monthHi : day.monthEn;
  const amanta = lang === "hi" ? day.amantaMonthHi : day.amantaMonthEn;
  if (day.adhika) {
    return ekText(lang, "monthAdhika", { month, paksha: PAKSHA_LABELS[lang][day.paksha] });
  }
  if (day.paksha === "shukla" || amanta === month) return ekText(lang, "monthShukla", { month });
  return ekText(lang, "monthKrishna", { month, amanta });
}

/** "Bhimseni Ekadashi" / "Ashadhi Ekadashi and Harishayani Ekadashi". */
export function joinNames(names: readonly string[], lang: AppLang): string {
  if (names.length <= 1) return names.join("");
  const and = lang === "hi" ? " और " : " and ";
  return `${names.slice(0, -1).join(", ")}${and}${names[names.length - 1]}`;
}

export const EKADASHI_PATH = "/ekadashi";

export function ekadashiYearPath(year: number): string {
  return `${EKADASHI_PATH}/${year}`;
}

/** The English path in `lang`: "/ekadashi/2027" → "/hi/ekadashi/2027". */
export function inLang(englishPath: string, lang: AppLang): string {
  return lang === "hi" ? toHindiPath(englishPath) : englishPath;
}

/** In-page anchor of a day's row. */
export function ekadashiAnchor(day: Pick<EkadashiDay, "date">): string {
  return `ekadashi-${day.date}`;
}

export function ekadashiDayName(
  day: Pick<EkadashiDay, "nameEn" | "nameHi">,
  lang: AppLang
): string {
  return lang === "hi" ? day.nameHi : day.nameEn;
}
