/**
 * The website's welcome sound: settings and rules, kept out of the component
 * so they can be tested and read by Settings without mounting any audio.
 */

/**
 * The clip that plays on arrival. The repo's own soft bell (1.8 s, one of the
 * original ambient beds, see data/meditation/AUDIO-CREDITS.md).
 *
 * To use a different clip, put a licensed file under public/audio/welcome/
 * and point this at it. Only ship audio MindKshetra has the rights to: a
 * YouTube upload is not a licence, and the repo is public (AGPL).
 */
export const ENTRY_SOUND_SRC = "/audio/ambient/soft-bell.m4a";

/** Subtle by default; the bell is already soft. */
export const ENTRY_SOUND_VOLUME = 0.35;

/** A longer clip fades out by this point so it stays a greeting. */
export const ENTRY_SOUND_MAX_SECONDS = 12;

/** localStorage: "off" turns the sound off on this browser. */
export const ENTRY_SOUND_PREF_KEY = "mindkshetra-entry-sound";

/** sessionStorage: set once it has played in this tab's visit. */
const PLAYED_KEY = "mindkshetra-entry-sound-played";

/**
 * Pages where a chime would intrude: sittings and timers with their own audio,
 * Care and crisis help, account deletion, admin, and auth callbacks.
 */
const QUIET_PREFIXES = [
  "/care",
  "/sadhana",
  "/japa",
  "/pranayama",
  "/meditation",
  "/delete-account",
  "/admin",
  "/auth",
];

export function entrySoundAllowedOn(pathname: string): boolean {
  return !QUIET_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

export function entrySoundEnabled(): boolean {
  try {
    return localStorage.getItem(ENTRY_SOUND_PREF_KEY) !== "off";
  } catch {
    return true;
  }
}

export function setEntrySoundEnabled(on: boolean): void {
  try {
    if (on) localStorage.removeItem(ENTRY_SOUND_PREF_KEY);
    else localStorage.setItem(ENTRY_SOUND_PREF_KEY, "off");
  } catch {
    /* private mode: nothing to remember */
  }
}

export function entrySoundPlayedThisVisit(): boolean {
  try {
    return sessionStorage.getItem(PLAYED_KEY) === "1";
  } catch {
    return false;
  }
}

export function markEntrySoundPlayed(): void {
  try {
    sessionStorage.setItem(PLAYED_KEY, "1");
  } catch {
    /* ignore */
  }
}
