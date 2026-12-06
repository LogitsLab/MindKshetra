import type { LunarMonthId, Paksha } from "@/lib/astrology/festivals";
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
  twoSunrises:
    "The tithi holds at sunrise on both {first} and {second}; traditions differ on which of the two days they keep.",
  noSunrise:
    "No sunrise falls within this tithi in New Delhi, so almanacs set its day by their own tradition's rule.",
  noSunriseTag: "Between two sunrises",
  monthShukla: "Shukla paksha of {month}",
  monthKrishna: "Krishna paksha of {month} ({purnimanta} in the North Indian purnimanta calendar)",
  monthAdhika: "{paksha} paksha of Adhika {month}, the extra lunar month",
  alsoKnownAs: "Also called {names}",
  verseLabel: "Verse {ref}",
  gitaJayantiLink: "Also Gita Jayanti: the 18-day reading plan",
  placeNote:
    "Dates are for New Delhi, by the tithi at sunrise. Some traditions, Vaishnava observance among them, can keep a day later.",
  placeLink: "See the dates for your city",
  yearLink: "All Ekadashis of {year}",
  listHeading: "All Ekadashis of {year}",
  upcomingLink: "Upcoming Ekadashis",
  noDates: "Ekadashi dates are not available right now.",
  method:
    "Computed with the Swiss Ephemeris at local sunrise in New Delhi (Lahiri ayanamsa), the same way as the Panchang. Months are amanta, new moon to new moon; North Indian purnimanta calendars give a krishna-paksha Ekadashi the next month's name. Regional almanacs can differ by a day. This calendar is for information; for vows and how to keep them, follow your own tradition.",
  readInHindi: "हिंदी में पढ़ें",
  breadcrumb: "Ekadashi",
  listName: "Ekadashi dates {year}",
  upcomingListName: "Upcoming Ekadashi dates",
  tithiBegins: "{name} (tithi begins {date})",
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
  twoSunrises:
    "{first} और {second}, दोनों दिन सूर्योदय पर यही तिथि है; परंपराएँ इनमें से अलग-अलग दिन मानती हैं।",
  noSunrise:
    "नई दिल्ली में इस तिथि के बीच कोई सूर्योदय नहीं पड़ता, इसलिए पंचांग अपनी परंपरा के नियम से इसका दिन तय करते हैं।",
  noSunriseTag: "दो सूर्योदयों के बीच",
  monthShukla: "{month} शुक्ल पक्ष",
  monthKrishna: "{month} कृष्ण पक्ष (उत्तर भारत के पूर्णिमांत पंचांग में {purnimanta})",
  monthAdhika: "अधिक {month} (अतिरिक्त चंद्र मास), {paksha} पक्ष",
  alsoKnownAs: "इसे {names} भी कहते हैं",
  verseLabel: "श्लोक {ref}",
  gitaJayantiLink: "इसी दिन गीता जयंती: 18 दिन की पाठ योजना",
  placeNote:
    "तिथियाँ नई दिल्ली के लिए हैं, सूर्योदय की तिथि के अनुसार। कुछ परंपराएँ, जैसे वैष्णव, एक दिन बाद भी रख सकती हैं।",
  placeLink: "अपने शहर की तिथियाँ देखें",
  yearLink: "{year} की सभी एकादशियाँ",
  listHeading: "{year} की सभी एकादशियाँ",
  upcomingLink: "आने वाली एकादशियाँ",
  noDates: "एकादशी की तिथियाँ अभी उपलब्ध नहीं हैं।",
  method:
    "गणना स्विस एफ़ेमेरिस से नई दिल्ली के स्थानीय सूर्योदय पर (लाहिड़ी अयनांश) की गई है, ठीक पंचांग की तरह। मास अमांत हैं, अमावस्या से अमावस्या तक; उत्तर भारत के पूर्णिमांत पंचांग कृष्ण पक्ष की एकादशी को अगले मास के नाम से जानते हैं। क्षेत्रीय पंचांगों में एक दिन का अंतर हो सकता है। यह कैलेंडर जानकारी के लिए है; व्रत और उसके पालन के लिए अपनी परंपरा का अनुसरण करें।",
  readInHindi: "हिंदी में पढ़ें",
  breadcrumb: "एकादशी",
  listName: "एकादशी {year} की तिथियाँ",
  upcomingListName: "आने वाली एकादशी तिथियाँ",
  tithiBegins: "{name} (तिथि {date} को आरंभ)",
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

export const LUNAR_MONTH_LABELS: Record<AppLang, Record<LunarMonthId, string>> = {
  en: {
    chaitra: "Chaitra",
    vaishakha: "Vaishakha",
    jyeshtha: "Jyeshtha",
    ashadha: "Ashadha",
    shravana: "Shravana",
    bhadrapada: "Bhadrapada",
    ashvina: "Ashvina",
    kartika: "Kartika",
    margashirsha: "Margashirsha",
    pausha: "Pausha",
    magha: "Magha",
    phalguna: "Phalguna",
  },
  hi: {
    chaitra: "चैत्र",
    vaishakha: "वैशाख",
    jyeshtha: "ज्येष्ठ",
    ashadha: "आषाढ़",
    shravana: "श्रावण",
    bhadrapada: "भाद्रपद",
    ashvina: "आश्विन",
    kartika: "कार्तिक",
    margashirsha: "मार्गशीर्ष",
    pausha: "पौष",
    magha: "माघ",
    phalguna: "फाल्गुन",
  },
};

export const PAKSHA_LABELS: Record<AppLang, Record<Paksha, string>> = {
  en: { shukla: "Shukla", krishna: "Krishna" },
  hi: { shukla: "शुक्ल", krishna: "कृष्ण" },
};

/**
 * "Krishna paksha of Kartika (Margashirsha in the North Indian purnimanta
 * calendar)": the amanta month the engine names, plus the purnimanta name
 * most lists quote for a krishna-paksha Ekadashi.
 */
export function ekadashiMonthLine(
  day: { month: LunarMonthId; purnimantaMonth: LunarMonthId; paksha: Paksha; adhika: boolean },
  lang: AppLang
): string {
  const month = LUNAR_MONTH_LABELS[lang][day.month];
  if (day.adhika) {
    return ekText(lang, "monthAdhika", { month, paksha: PAKSHA_LABELS[lang][day.paksha] });
  }
  if (day.paksha === "shukla") return ekText(lang, "monthShukla", { month });
  return ekText(lang, "monthKrishna", {
    month,
    purnimanta: LUNAR_MONTH_LABELS[lang][day.purnimantaMonth],
  });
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
