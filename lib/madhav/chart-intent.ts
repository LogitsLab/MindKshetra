/**
 * Does this message want a reading of the attached birth chart?
 *
 *   chart attached + chart question ──▶ astrology prompt (chart-only reading)
 *   chart attached + anything else  ──▶ Madhav (Gita + retrieved verses)
 *
 * A chart used to capture the whole conversation: once one was attached,
 * every message went to the chart-only prompt, which declines anything
 * off-chart. People who had once asked about their chart could no longer ask
 * Madhav about a fight at home or a hard day. Only a question about the chart,
 * its timing or a life area's prospects goes to the reading now.
 *
 * Pure and synchronous on purpose: it runs before the chart is loaded, so a
 * message that is not about the chart never reaches the native ephemeris.
 */

export type IntentTurn = { role: string; content: string };

/** Jyotish vocabulary in English and romanised Hindi. */
const ASTRO_EN = new RegExp(
  [
    "\\bcharts?\\b",
    "\\bkund[a]?li",
    "\\bjanam ?patri",
    "\\bhoroscope",
    "\\bastrolog",
    "\\bjyotish",
    "\\bzodiac",
    "\\bplanets?\\b",
    "\\bgraha\\b",
    "\\b(?:\\d{1,2}(?:st|nd|rd|th)|first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|eleventh|twelfth) house\\b",
    "\\bbhava\\b",
    "\\b(?:maha|antar|pratyantar)?\\s?dasha\\b",
    "\\bdasa\\b",
    "\\btransits?\\b",
    "\\bgochar\\b",
    "\\bsade ?sati\\b",
    "\\bshani\\b",
    "\\bsaturn\\b",
    "\\bjupiter\\b",
    "\\bbrihaspati\\b",
    "\\brahu\\b",
    "\\bketu\\b",
    "\\bmangal(?:ik)?\\b",
    "\\bmanglik\\b",
    "\\bvenus\\b",
    "\\bshukra\\b",
    "\\bmercury\\b",
    "\\b(?:moon|sun|rising) sign\\b",
    "\\brashi\\b",
    "\\bascendant\\b",
    "\\blagna\\b",
    "\\bnakshatras?\\b",
    "\\bnavamsa\\b",
    "\\bretrograde\\b",
    "\\b(?:mangal|kaal ?sarp|pitra) dosh(?:a)?\\b",
    "\\bmuhurat\\b",
    "\\bgemstones?\\b",
    "\\bmy stars\\b",
    "\\b(?:bhadra|budhaditya|chandra-?mangal|gaja ?kesari|hamsa|kemadruma|malavya|raja?|ruchaka|sasa|shasha|dhana|neecha ?bhanga|vipa?reeta|viparita|parivartana|panch(?:a)? ?mahapurush(?:a)?) yoga\\b",
    "\\bkaal ?sarp\\b",
    "\\bkp\\b",
    "\\bsub-?lords?\\b",
    "\\bvargas?\\b",
    "\\bd(?:[1-9]|1[0-2]|60)\\b",
  ].join("|"),
  "i"
);

/**
 * Jyotish vocabulary in Devanagari. `\b` does not work on Devanagari, so each
 * word must not follow another Devanagari letter (आग्रह is not ग्रह) and a few
 * carry a guard for the everyday word they hide in: भावना (feeling),
 * शनिवार (Saturday), मंगलवार / मंगलकामना, and दोष alone, which means "fault".
 */
const ASTRO_HI = new RegExp(
  "(?<![\\u0900-\\u097F])(?:" +
    [
      "कुंडली",
      "कुण्डली",
      "जन्म ?पत्री",
      "ज्योतिष",
      "राशि",
      "ग्रह(?!ण)",
      "(?:पहले|दूसरे|तीसरे|चौथे|पांचवें|पाँचवें|छठे|सातवें|आठवें|नौवें|दसवें|ग्यारहवें|बारहवें|[०-९\\d]+(?:वें|वां)) भाव",
      "(?:महा|अंतर|अन्तर)?दशा",
      "गोचर",
      "साढ़े ?साती",
      "शनि(?!वार)",
      "राहु",
      "केतु",
      "मंगल(?!वार|मय|कामना|ा)",
      "मांगलिक",
      "शुक्र(?!वार|िया)",
      "बृहस्पति",
      "लग्न",
      "नक्षत्र",
      "मुहूर्त",
      "(?:मंगल|मांगलिक|कालसर्प|पितृ) दोष",
      "रत्न(?!ा)",
      "सब-? ?लॉर्ड",
      "के\\.? ?पी\\.?(?![\\u0900-\\u097F])",
    ].join("|") +
    ")",
  "i"
);

function hasAstroTerm(text: string): boolean {
  return ASTRO_EN.test(text) || ASTRO_HI.test(text);
}

/** Life areas a chart reading covers. */
const LIFE_AREAS =
  /\b(career|job|work|promotion|business|money|finances?|wealth|marriage|married|marry|spouse|partner|love life|relationship|children|child|baby|kids|education|studies|exam|health|property|house|home|travel|abroad|foreign|visa|settle(?:d|ment)?|future)\b|करियर|नौकरी|व्यापार|धन|पैसा|शादी|विवाह|जीवनसाथी|संतान|बच्च|पढ़ाई|शिक्षा|परीक्षा|स्वास्थ्य|सेहत|घर|विदेश|भविष्य/i;

/** Asking what will happen, or how an area looks — a prediction. */
const PREDICTIVE =
  /\b(will i|will my|when will|when do i|when should|what does (?:my|the) future|how will|how is my|how's my|what about my|tell me about my|prospects?|predict|good time|right time|timing|chances|is it likely|will it|will there be|which year|this year|next year)\b|कब होगा|कब होगी|कब मिलेगी|कब मिलेगा|कब होंगे|कैसा रहेगा|कैसी रहेगी|कैसा रहेगी|क्या होगा|होगी या नहीं|होगा या नहीं|योग है|संभावना/i;

/** Words of a person in pain or turmoil: Madhav listens first. */
const FEELING =
  /\b(i feel|i am feeling|i'm feeling|feeling|feel so|sad|lonely|alone|anxious|anxiety|scared|afraid|fear|hurt|hurting|cry|crying|depress|lost|angry|anger|stress|stressed|worried|worry|broken|heartbroken|grief|grieving|died|passed away|miss (?:him|her|them|my)|overthink|can'?t sleep|guilt|ashamed|shame|empty|numb|tired of|fight|fought|argument|betray|cheated|rejected|breakup|broke up)\b|दुख|दुःख|उदास|अकेल|डर|चिंता|तनाव|परेशान|रो रहा|रो रही|रोना|गुस्सा|क्रोध|टूट|मन नहीं|मन बेचैन|बेचैन|झगड़ा|धोखा|शर्म|ग्लानि/i;

/** Scripture or practice questions belong to Madhav even with a chart open. */
const GITA_OR_PRACTICE =
  /\b(gita|geeta|verse|shloka|sloka|krishna|arjuna|madhav|dharma|karma yoga|bhakti|meditat|japa|mantra|pray|prayer|bhagavad)\b|गीता|श्लोक|कृष्ण|अर्जुन|माधव|धर्म|भक्ति|ध्यान|जप|मंत्र|प्रार्थना/i;

/**
 * "This period", "this month", "this year": with a chart open these ask what
 * the running period holds — the chart screens' own starters ("What is this
 * period asking of me?", "Why does this year feel heavy?") are worded so.
 */
const CHART_TIME =
  /\b(?:this|next|coming|current) (?:period|phase|month|months|year|years|season|cycle)\b|(?<![\u0900-\u097F])(?:यह|इस|अगले|आने वाले|आने वाला|वर्तमान) (?:दौर|समय|महीने|महीना|साल|वर्ष|अवधि)/i;

/** Thanks and sign-offs get a word from Madhav, not another reading. */
const GRATITUDE =
  /^(?:ok(?:ay)?[, ]*)?(?:thanks?|thank you|thx|great|nice|got it|okay thanks|bye|good night)\b|धन्यवाद|शुक्रिया|बहुत अच्छा/i;

/** Short replies that carry on the turn before them. */
const FOLLOW_UP_START =
  /^(and|also|what about|how about|why|when|which|so|then|ok(?:ay)?|explain|more|tell me more|go on|aur|और|तो|क्यों|कब|कौन|फिर|ठीक है)\b/i;

function wordCount(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

/** The message on its own asks for a chart reading. */
export function isChartQuestion(text: string): boolean {
  const t = text.trim();
  if (!t) return false;
  if (hasAstroTerm(t)) return true;
  if (GITA_OR_PRACTICE.test(t)) return false;
  // A short question about the running period is a chart question even when
  // it names a feeling; a long story that mentions a year is not.
  if (CHART_TIME.test(t) && wordCount(t) <= 10) return true;
  if (FEELING.test(t)) return false;
  if (LIFE_AREAS.test(t) && PREDICTIVE.test(t)) return true;
  // "Career?" / "and marriage" with a chart open is a request for that area.
  if (LIFE_AREAS.test(t) && wordCount(t) <= 4) return true;
  return false;
}

/**
 * True when the latest user message should get the chart reading. A short
 * follow-up ("and when?", "explain more") to a chart question stays on the
 * chart; a feeling or a Gita question never does unless it names the chart.
 */
export function wantsChartReading(messages: IntentTurn[]): boolean {
  const userTurns = messages
    .filter((m) => m.role === "user")
    .map((m) => (typeof m.content === "string" ? m.content : ""));
  const last = userTurns.at(-1) ?? "";
  if (isChartQuestion(last)) return true;
  if (FEELING.test(last) || GITA_OR_PRACTICE.test(last) || GRATITUDE.test(last.trim())) {
    return false;
  }

  const previous = userTurns.at(-2);
  if (!previous || !isChartQuestion(previous)) return false;
  const words = wordCount(last);
  return words <= 6 || (words <= 14 && FOLLOW_UP_START.test(last.trim()));
}
