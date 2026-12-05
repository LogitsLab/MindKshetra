/**
 * The background flute (design: website canvas › Sound › option A).
 *
 * A soft flute loop that starts as the site opens when "Play when I open
 * MindKshetra" is on (or with the visitor's first tap, where the browser asks
 * for one), steps aside while anything else plays (a verse, a
 * session, a video), and never plays on Care. This module holds its settings,
 * rules and words; components/flute/ holds the player and the switch.
 */

/**
 * The loop: Kiran Baral's flute cover "Krish Theme · Krishna Theme · Shri
 * Krishna Govinda Hare Murari", the clip MindKshetra chose, used with his
 * permission (2:02, 2.0 MB). Its loudness matches the earlier alaap, so the
 * volume steps below sound as they did. It is not covered by the AGPL: see
 * data/meditation/AUDIO-CREDITS.md. The original alaap in Raag Bhupali
 * (scripts/audio/make-flute.py) stays in public/audio/flute/ as a spare.
 */
export const FLUTE_SRC = "/audio/flute/kiran-baral-krishna-theme.m4a";

/**
 * Where the first play starts, in seconds. The recording opens with 0.3 s of
 * room tone before the first breath (the note is heard from about 0.4 s), dead
 * air after a tap. Each loop after the first plays the file whole, so the
 * breath between repeats stays. Measure again if FLUTE_SRC changes.
 */
export const FLUTE_START_AT = 0.3;

/**
 * The level partway through a fade (p from 0 to 1). A rising fade eases out
 * (cubic): half of its rise is there a fifth of the way in, and it settles
 * gently. A straight fade from silence is barely audible for most of its
 * first second. A falling fade is straight.
 */
export function fluteFadeLevel(from: number, to: number, p: number): number {
  const t = Math.max(0, Math.min(1, p));
  const eased = to > from ? 1 - (1 - t) ** 3 : t;
  return from + (to - from) * eased;
}

/** Where the credit in Settings › Sound and on the credits page links. */
export const FLUTE_CREDIT_URL = "https://www.instagram.com/kiranbaralofficial/";

export type FluteLevel = "low" | "medium" | "high";
export const FLUTE_LEVELS: FluteLevel[] = ["low", "medium", "high"];
export const FLUTE_VOLUME: Record<FluteLevel, number> = { low: 0.16, medium: 0.3, high: 0.5 };

export type FlutePrefs = { autoplay: boolean; level: FluteLevel };
export const FLUTE_DEFAULTS: FlutePrefs = { autoplay: true, level: "medium" };

/** localStorage: { autoplay, level } for this browser. */
export const FLUTE_PREFS_KEY = "mindkshetra-flute";
/** sessionStorage: "1" once the person pauses it; it stays off for the visit. */
export const FLUTE_PAUSED_KEY = "mindkshetra-flute-paused";
/** localStorage: "1" once the first-visit note has been shown. */
export const FLUTE_NOTED_KEY = "mindkshetra-flute-noted";
/** localStorage: "1" once a first-time visitor has answered "Begin with the flute?". */
export const FLUTE_ASKED_KEY = "mindkshetra-flute-asked";

/**
 * Design: Sound › C. Browsers block sound until the visitor taps, so where the
 * flute can't start as the site opens, a first visit asks "Begin with the
 * flute?" and the answer is that tap. Only for a browser that has never heard
 * the flute here, saved its settings or answered the question.
 */
export function fluteFirstVisit(): boolean {
  try {
    return [FLUTE_ASKED_KEY, FLUTE_NOTED_KEY, FLUTE_PREFS_KEY].every((k) => localStorage.getItem(k) === null);
  } catch {
    return false;
  }
}

export function markFluteAsked(): void {
  try {
    localStorage.setItem(FLUTE_ASKED_KEY, "1");
  } catch {
    /* private mode: it may ask again next visit */
  }
}

export function readFlutePrefs(): FlutePrefs {
  try {
    const raw = JSON.parse(localStorage.getItem(FLUTE_PREFS_KEY) || "{}") as Partial<FlutePrefs>;
    return {
      autoplay: typeof raw.autoplay === "boolean" ? raw.autoplay : FLUTE_DEFAULTS.autoplay,
      level: FLUTE_LEVELS.includes(raw.level as FluteLevel) ? (raw.level as FluteLevel) : FLUTE_DEFAULTS.level,
    };
  } catch {
    return { ...FLUTE_DEFAULTS };
  }
}

export function writeFlutePrefs(p: FlutePrefs): void {
  try {
    localStorage.setItem(FLUTE_PREFS_KEY, JSON.stringify(p));
  } catch {
    /* private mode: the choice lasts this visit */
  }
}

/**
 * Pages where the flute stays quiet: Care and crisis help always; sittings,
 * timers and players that bring their own sound; and the admin, sign-in and
 * account-deletion pages.
 */
const QUIET_PREFIXES = [
  "/care",
  "/sadhana",
  "/japa",
  "/pranayama",
  "/meditation/silent",
  "/meditation/sleep",
  "/meditation/daily",
  "/delete-account",
  "/admin",
  "/auth",
];

export function fluteQuietOn(pathname: string): boolean {
  if (QUIET_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return true;
  // A day of the meditation course is a session; the course list is not.
  return /^\/meditation\/\d+/.test(pathname);
}

export const FLUTE_COPY = {
  en: {
    name: "Background flute",
    playing: "Playing softly",
    paused: "Paused for this visit.",
    ducked: "Paused while something else plays. It comes back after.",
    quiet: "Quiet on this page.",
    notStarted: "Not playing yet.",
    play: "Play",
    pause: "Pause",
    volume: "Volume",
    low: "Low",
    medium: "Medium",
    high: "High",
    onOpen: "Play when I open MindKshetra",
    onOpenShort: "Plays softly when you open MindKshetra",
    rule: "Pauses by itself while a verse, a session or a video plays, and never plays on Care.",
    note: "The flute is playing",
    sound: "Sound",
    creditBy: "Flute:",
    artist: "Kiran Baral",
    askTitle: "Begin with the flute?",
    askBody:
      "A soft bansuri plays while you read. It pauses for verses and sessions, and the switch at the top turns it off anytime.",
    askYes: "Begin with the flute",
    askNo: "Begin in silence",
    close: "Close",
  },
  hi: {
    name: "पृष्ठभूमि बाँसुरी",
    playing: "धीमे बज रही है",
    paused: "इस बार के लिए रुकी है।",
    ducked: "कुछ और बज रहा है, इसलिए रुकी है। बाद में फिर बजेगी।",
    quiet: "इस पेज पर शांत।",
    notStarted: "अभी बज नहीं रही।",
    play: "चलाएँ",
    pause: "रोकें",
    volume: "आवाज़",
    low: "धीमी",
    medium: "मध्यम",
    high: "तेज़",
    onOpen: "MindKshetra खोलने पर बजाएँ",
    onOpenShort: "MindKshetra खोलने पर धीमे बजती है",
    rule: "श्लोक, सत्र या वीडियो चलने पर अपने-आप रुक जाती है, और देखभाल वाले पेज पर कभी नहीं बजती।",
    note: "बाँसुरी बज रही है",
    sound: "ध्वनि",
    creditBy: "बाँसुरी वादन:",
    artist: "किरण बराल",
    askTitle: "बाँसुरी के साथ शुरू करें?",
    askBody:
      "पढ़ते समय धीमी बाँसुरी बजती है। श्लोक और सत्र के समय यह अपने-आप रुक जाती है, और ऊपर के बटन से आप इसे कभी भी बंद कर सकते हैं।",
    askYes: "बाँसुरी के साथ शुरू करें",
    askNo: "बिना आवाज़ के शुरू करें",
    close: "बंद करें",
  },
} as const;
