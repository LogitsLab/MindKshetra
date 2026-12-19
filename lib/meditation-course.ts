/**
 * "The Art of Meditation" — Om Swami's eleven-part course on YouTube.
 *
 * Linked and embedded, never downloaded or re-hosted, exactly as the Gita
 * chapter recordings are (`lib/chapter-audio.ts`). The embed stays visible and
 * un-obscured: YouTube's Required Minimum Functionality sets a 200x200 floor
 * and its Developer Policies forbid a background player.
 *
 * Episode titles stay in English, as published. They are the real titles of
 * real videos, and translating them would misdescribe what the reader is about
 * to open — the chrome around them is bilingual, the titles are not.
 */
export type CourseEpisode = {
  /** 1-11, and the stable key the tick is stored under. */
  n: number;
  videoId: string;
  title: string;
  /** Runtime as published, rounded to whole minutes. */
  minutes: number;
};

export const COURSE_CREDIT = "Om Swami";

export const COURSE_PLAYLIST_URL =
  "https://www.youtube.com/playlist?list=PLL5hA01ZgBkY";

/**
 * The intro makes a checkable claim about a named living person, so it carries
 * its source rather than asking the reader to take it on trust. Gaurav G (IIT
 * Roorkee), Ashish Kumar Sahani (IIT Ropar) and Abhijit Sahoo (IIT Madras),
 * IEEE/EMBS Conference on Neural Engineering 2019, pp. 57-60. If this link
 * ever dies, the claim in medCourseIntro comes out with it.
 */
export const COURSE_PAPER_URL = "https://doi.org/10.1109/NER.2019.8717094";

export const COURSE_EPISODES: CourseEpisode[] = [
  { n: 1, videoId: "Du_g9qR--pI", title: "How to Meditate Properly: Posture, Silence & Awareness", minutes: 48 },
  { n: 2, videoId: "S-9dyHjLYnU", title: "Vase Breathing and the 4 Essential Ingredients of Real Meditation", minutes: 33 },
  { n: 3, videoId: "1n-XNHS3etg", title: "Mindfulness, Anxiety and a Healthy Body", minutes: 20 },
  { n: 4, videoId: "4YACwSaPuUk", title: "Letting Go of the Past, Guided Breathing and Meditation", minutes: 36 },
  { n: 5, videoId: "yfxbOQYok10", title: "How to Overcome the 4 Hurdles in Meditation", minutes: 45 },
  { n: 6, videoId: "w_TzFcmixTc", title: "Mind Wanders in Meditation? Om Swami Answers Your Questions", minutes: 18 },
  { n: 7, videoId: "QA-ZXXeDyrg", title: "Why Meditation Fails Without These 4 Values", minutes: 36 },
  { n: 8, videoId: "aCFfl4Sw6qQ", title: "Understanding Detachment in Spirituality", minutes: 34 },
  { n: 9, videoId: "17g-oYP7Dvk", title: "Inner Voice, Faith, Black Magic & Diksha — Q&A", minutes: 30 },
  { n: 10, videoId: "Jg5d3XvNhag", title: "Aspects of Good Meditation — Q&A", minutes: 28 },
  { n: 11, videoId: "IjxOzp0tWc0", title: "Faith, Nirvana, Deity Worship, Parenting & More — Q&A", minutes: 30 },
];

/** Privacy-preserving embed; built only after the reader presses play. */
export function courseEmbedUrl(episode: CourseEpisode): string {
  const params = new URLSearchParams({
    autoplay: "1",
    rel: "0",
    modestbranding: "1",
    playsinline: "1",
  });
  return `https://www.youtube-nocookie.com/embed/${episode.videoId}?${params}`;
}

export function courseWatchUrl(episode: CourseEpisode): string {
  return `https://www.youtube.com/watch?v=${episode.videoId}`;
}

/* ---------------------------------------------------------------------- *
 * Ticks
 *
 * On-device only, by decision: no account, no sync, no schema change. That
 * means a tick does not follow the reader from phone to laptop, and the UI
 * must not imply otherwise.
 *
 * Stored as a sorted array of episode numbers under one key, rather than a
 * key per episode, so a half-written update can never leave the list partly
 * ticked.
 * ---------------------------------------------------------------------- */

export const COURSE_TICKS_KEY = "mindkshetra-meditation-course-watched";

function canUseStorage(): boolean {
  return typeof window !== "undefined";
}

/** Episode numbers the reader has ticked, ascending. Never throws. */
export function getWatchedEpisodes(): number[] {
  if (!canUseStorage()) return [];
  try {
    const raw = localStorage.getItem(COURSE_TICKS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const valid = new Set(COURSE_EPISODES.map((e) => e.n));
    // Drop anything that is not a real episode: the key survives a release
    // that renumbers or removes episodes, and a stale entry would otherwise
    // inflate "x of 11 done" forever.
    const seen: number[] = [];
    for (const n of parsed) {
      if (valid.has(n as number) && !seen.includes(n as number)) {
        seen.push(n as number);
      }
    }
    return seen.sort((a, b) => a - b);
  } catch {
    return [];
  }
}

/** Add or remove one episode, returning the new list. Never throws. */
export function toggleWatchedEpisode(n: number): number[] {
  const current = getWatchedEpisodes();
  const next = current.includes(n)
    ? current.filter((x) => x !== n)
    : [...current, n].sort((a, b) => a - b);
  if (canUseStorage()) {
    try {
      localStorage.setItem(COURSE_TICKS_KEY, JSON.stringify(next));
    } catch {
      /* private mode — the tick just won't persist */
    }
  }
  return next;
}
