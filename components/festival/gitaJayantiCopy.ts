import type { AppLang } from "@/lib/i18n/dictionary";

/**
 * Copy for /gita-jayanti and /hi/gita-jayanti, authored EN and HI together.
 * Client-safe: no engine imports, so the view can use it.
 *
 * The definition of the day ("Margashirsha Shukla Ekadashi") restates the
 * `gita-jayanti` rule in data/festivals.json; test/gita-jayanti.test.ts fails
 * if the rule changes under it.
 */
const en = {
  eyebrow: "Margashirsha Shukla Ekadashi",
  title: "Gita Jayanti",
  titleWithYear: "Gita Jayanti {year}",
  heroIntro:
    "The day tradition remembers as the one on which Krishna taught the Bhagavad Gita to Arjuna. Mark it by reading: a chapter a day, or a single verse.",
  tithiSpan: "Ekadashi tithi in New Delhi: {start} to {end} IST.",
  tithiUntil: "Ekadashi tithi in New Delhi until {end} IST.",
  noDate: "This year's date is not available right now.",
  placeNote:
    "Dates are for New Delhi. The tithi is read at local sunrise, so elsewhere the day can fall a day earlier or later.",
  placeLink: "See the date for your city",
  ctaStart: "Start Day 1: Chapter 1",
  linkVotd: "Verse of the day",
  linkPanchang: "Today's Panchang",
  aboutTitle: "What the day marks",
  aboutBody:
    "Gita Jayanti is the anniversary of the Bhagavad Gita. In the Mahabharata the teaching comes on the field of Kurukshetra just before the war, when Arjuna puts down his bow and Krishna answers him. Tradition keeps that day on the eleventh lunar day of the bright fortnight of Margashirsha.",
  twoTitle: "One tithi, two observances",
  twoBody:
    "The same Ekadashi is also Mokshada Ekadashi. On Gita Jayanti many people read the Gita, recite it together, or sit with a single verse. Those who keep the Mokshada Ekadashi fast keep it the way their family or tradition does. Neither depends on the other: anyone can open the Gita, on any day.",
  planTitle: "Eighteen chapters in eighteen days",
  planIntro:
    "One chapter a day, with one well-known verse to begin from. Start on Gita Jayanti or on any day you like; if a day slips by, pick up where you left off.",
  day: "Day {n}",
  chapter: "Chapter {n}",
  verses: "{n} verses",
  keyVerse: "Key verse {ref}",
  method:
    "The date is computed with the Swiss Ephemeris at local sunrise (Lahiri ayanamsa), the same way as the Panchang. Regional almanacs can differ by a day.",
  readInHindi: "हिंदी में पढ़ें",
  breadcrumb: "Gita Jayanti",
  planListName: "18-day Bhagavad Gita reading plan",
} as const;

const hi: Record<keyof typeof en, string> = {
  eyebrow: "मार्गशीर्ष शुक्ल एकादशी",
  title: "गीता जयंती",
  titleWithYear: "गीता जयंती {year}",
  heroIntro:
    "परंपरा इस दिन को याद करती है, जब श्रीकृष्ण ने अर्जुन को भगवद्गीता का उपदेश दिया। इसे पढ़कर मनाइए: रोज़ एक अध्याय, या बस एक श्लोक।",
  tithiSpan: "नई दिल्ली में एकादशी तिथि: {start} से {end} तक (IST)।",
  tithiUntil: "नई दिल्ली में एकादशी तिथि {end} तक (IST)।",
  noDate: "इस वर्ष की तिथि अभी उपलब्ध नहीं है।",
  placeNote:
    "ये तिथियाँ नई दिल्ली के लिए हैं। तिथि स्थानीय सूर्योदय पर देखी जाती है, इसलिए दूसरी जगहों पर यह दिन एक दिन आगे या पीछे पड़ सकता है।",
  placeLink: "अपने शहर की तिथि देखें",
  ctaStart: "दिन 1 शुरू करें: अध्याय 1",
  linkVotd: "आज का श्लोक",
  linkPanchang: "आज का पंचांग",
  aboutTitle: "यह दिन क्या है",
  aboutBody:
    "गीता जयंती भगवद्गीता के प्राकट्य का दिन है। महाभारत में यह उपदेश युद्ध से ठीक पहले कुरुक्षेत्र के मैदान में आता है, जब अर्जुन अपना धनुष रख देते हैं और श्रीकृष्ण उन्हें उत्तर देते हैं। परंपरा उस दिन को मार्गशीर्ष मास के शुक्ल पक्ष की एकादशी मानती है।",
  twoTitle: "एक तिथि, दो परंपराएँ",
  twoBody:
    "यही एकादशी मोक्षदा एकादशी भी है। गीता जयंती पर बहुत से लोग गीता पढ़ते हैं, मिलकर उसका पाठ करते हैं, या किसी एक श्लोक के साथ बैठते हैं। जो मोक्षदा एकादशी का व्रत रखते हैं, वे उसे अपने परिवार या परंपरा की रीति से रखते हैं। दोनों एक-दूसरे पर निर्भर नहीं हैं: गीता कोई भी, किसी भी दिन खोल सकता है।",
  planTitle: "अठारह दिन, अठारह अध्याय",
  planIntro:
    "रोज़ एक अध्याय, और शुरुआत के लिए एक प्रसिद्ध श्लोक। गीता जयंती से शुरू करें या जिस दिन मन हो; कोई दिन छूट जाए, तो वहीं से आगे पढ़ें।",
  day: "दिन {n}",
  chapter: "अध्याय {n}",
  verses: "{n} श्लोक",
  keyVerse: "मुख्य श्लोक {ref}",
  method:
    "तिथि स्विस एफ़ेमेरिस से स्थानीय सूर्योदय पर (लाहिड़ी अयनांश) निकाली गई है, ठीक पंचांग की तरह। क्षेत्रीय पंचांगों में एक दिन का अंतर हो सकता है।",
  readInHindi: "हिंदी में पढ़ें",
  breadcrumb: "गीता जयंती",
  planListName: "18 दिन की भगवद्गीता पाठ योजना",
};

export type GitaJayantiCopyKey = keyof typeof en;

export const GITA_JAYANTI_COPY: Record<AppLang, Record<GitaJayantiCopyKey, string>> = {
  en,
  hi,
};

/** Copy for a language, with `{name}` placeholders filled. */
export function gjText(
  lang: AppLang,
  key: GitaJayantiCopyKey,
  vars: Record<string, string | number> = {}
): string {
  return GITA_JAYANTI_COPY[lang][key].replace(/\{(\w+)\}/g, (m, name: string) =>
    name in vars ? String(vars[name]) : m
  );
}

/* Dates are formatted by hand, not with Intl: the server and the browser
   carry different ICU data, and a one-character difference in a formatted
   date is a hydration mismatch. */

const MONTHS: Record<AppLang, readonly string[]> = {
  en: [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ],
  hi: [
    "जनवरी",
    "फ़रवरी",
    "मार्च",
    "अप्रैल",
    "मई",
    "जून",
    "जुलाई",
    "अगस्त",
    "सितंबर",
    "अक्टूबर",
    "नवंबर",
    "दिसंबर",
  ],
};

/** Sunday first, as Date#getUTCDay counts. */
const WEEKDAYS: Record<AppLang, readonly string[]> = {
  en: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
  hi: ["रविवार", "सोमवार", "मंगलवार", "बुधवार", "गुरुवार", "शुक्रवार", "शनिवार"],
};

function parts(dateISO: string): { y: number; m: number; d: number } | null {
  const match = dateISO.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return null;
  return { y: Number(match[1]), m: Number(match[2]), d: Number(match[3]) };
}

/** "2026-12-20" → "Sunday, 20 December 2026" / "रविवार, 20 दिसंबर 2026". */
export function formatFestivalDate(dateISO: string, lang: AppLang): string {
  const p = parts(dateISO);
  if (!p) return dateISO;
  const weekday = new Date(Date.UTC(p.y, p.m - 1, p.d)).getUTCDay();
  return `${WEEKDAYS[lang][weekday]}, ${p.d} ${MONTHS[lang][p.m - 1]} ${p.y}`;
}

/** "2026-12-20" → "Sunday" / "रविवार". */
export function formatWeekday(dateISO: string, lang: AppLang): string {
  const p = parts(dateISO);
  if (!p) return "";
  return WEEKDAYS[lang][new Date(Date.UTC(p.y, p.m - 1, p.d)).getUTCDay()];
}

/** "20 December" / "20 दिसंबर" (no weekday, no year). */
export function formatDayMonth(dateISO: string, lang: AppLang): string {
  const p = parts(dateISO);
  if (!p) return dateISO;
  return `${p.d} ${MONTHS[lang][p.m - 1]}`;
}

/**
 * An engine timestamp already in the place's zone
 * ("2026-12-19T22:09:52.805+05:30") → "19 December, 22:09". 24-hour, like
 * the Panchang's own times.
 */
export function formatTithiMoment(iso: string, lang: AppLang): string {
  const time = iso.match(/T(\d{2}):(\d{2})/);
  const day = formatDayMonth(iso, lang);
  return time ? `${day}, ${time[1]}:${time[2]}` : day;
}
