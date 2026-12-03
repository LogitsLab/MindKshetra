"use client";

import { usePathname } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useLanguage } from "@/components/LanguageProvider";
import { onOtherAudio, setOwnMedia } from "@/lib/audio/focus";
import {
  FLUTE_COPY,
  FLUTE_DEFAULTS,
  FLUTE_NOTED_KEY,
  FLUTE_PAUSED_KEY,
  FLUTE_SRC,
  FLUTE_VOLUME,
  fluteQuietOn,
  readFlutePrefs,
  writeFlutePrefs,
  type FluteLevel,
  type FlutePrefs,
} from "@/lib/audio/flute";

/**
 * The background flute (website canvas › Sound › A). One looping <audio> for
 * the whole site, so it carries on across pages.
 *
 * - "Play when I open MindKshetra" (on by default): browsers allow sound only
 *   after a first tap or key, so it starts then, fading in over 2.5 s.
 * - Pausing it from the switch keeps it off for the rest of the visit.
 * - It steps aside, and comes back after, while anything else plays (a verse,
 *   a session, a video), while the tab is hidden, and on quiet pages; it never
 *   plays on Care.
 * - The first time it plays, a small note says so, with Pause.
 */

export type FluteStatus = "playing" | "paused" | "ducked" | "quiet" | "idle";

type FluteApi = {
  status: FluteStatus;
  playing: boolean;
  prefs: FlutePrefs;
  toggle: () => void;
  setLevel: (l: FluteLevel) => void;
  setAutoplay: (on: boolean) => void;
  /** Settings › Sound: on also plays now; off also pauses now. */
  setEnabled: (on: boolean) => void;
};

const FluteContext = createContext<FluteApi | null>(null);

export function useFlute(): FluteApi {
  const v = useContext(FluteContext);
  if (!v) throw new Error("useFlute must be used inside <FluteProvider>");
  return v;
}

const GESTURES = ["pointerdown", "keydown", "touchstart"] as const;

export default function FluteProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname() || "/";
  const { lang } = useLanguage();
  const audio = useRef<HTMLAudioElement | null>(null);
  const fade = useRef<ReturnType<typeof setInterval> | null>(null);
  const [prefs, setPrefs] = useState<FlutePrefs>(FLUTE_DEFAULTS);
  const [ready, setReady] = useState(false);
  const [started, setStarted] = useState(false);
  const [userPaused, setUserPaused] = useState(false);
  const [other, setOther] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [note, setNote] = useState(false);
  const quiet = fluteQuietOn(pathname);
  const shouldPlay = started && !userPaused && !other && !quiet && !hidden;

  const element = useCallback(() => {
    if (audio.current) return audio.current;
    const a = new Audio(FLUTE_SRC);
    a.loop = true;
    a.preload = "auto";
    a.volume = 0;
    setOwnMedia(a);
    a.addEventListener("play", () => setPlaying(true));
    a.addEventListener("pause", () => setPlaying(false));
    audio.current = a;
    return a;
  }, []);

  const fadeTo = useCallback((target: number, ms: number, done?: () => void) => {
    const a = audio.current;
    if (!a) return;
    if (fade.current) clearInterval(fade.current);
    const steps = Math.max(1, Math.round(ms / 50));
    const from = a.volume;
    let i = 0;
    fade.current = setInterval(() => {
      i += 1;
      a.volume = Math.max(0, Math.min(1, from + (target - from) * (i / steps)));
      if (i >= steps) {
        if (fade.current) clearInterval(fade.current);
        fade.current = null;
        done?.();
      }
    }, 50);
  }, []);

  /** Start playback now; inside a tap this satisfies every browser. */
  const playNow = useCallback(() => {
    const a = element();
    if (!a.paused) return;
    a.volume = 0;
    void a.play().catch(() => {
      // Refused (no tap yet in this browser's eyes): wait for the next one.
      setStarted(false);
    });
  }, [element]);

  // Settings and this visit's pause.
  useEffect(() => {
    setPrefs(readFlutePrefs());
    try {
      setUserPaused(sessionStorage.getItem(FLUTE_PAUSED_KEY) === "1");
    } catch {
      /* ignore */
    }
    setReady(true);
  }, []);

  // "Play when I open": the first tap or key starts it.
  useEffect(() => {
    if (!ready || started || !prefs.autoplay || userPaused) return;
    const go = () => {
      for (const g of GESTURES) window.removeEventListener(g, go, true);
      setStarted(true);
      if (!fluteQuietOn(window.location.pathname)) playNow();
    };
    for (const g of GESTURES) window.addEventListener(g, go, true);
    return () => {
      for (const g of GESTURES) window.removeEventListener(g, go, true);
    };
  }, [ready, started, prefs.autoplay, userPaused, playNow]);

  useEffect(() => onOtherAudio(setOther), []);

  useEffect(() => {
    const f = () => setHidden(document.visibilityState === "hidden");
    f();
    document.addEventListener("visibilitychange", f);
    return () => document.removeEventListener("visibilitychange", f);
  }, []);

  // Fade in when it should play; fade out and pause when it shouldn't.
  useEffect(() => {
    const target = FLUTE_VOLUME[prefs.level];
    if (shouldPlay) {
      const a = element();
      if (a.paused) {
        a.volume = 0;
        void a.play().catch(() => setStarted(false));
      }
      fadeTo(target, 2500);
    } else if (audio.current && !audio.current.paused) {
      const a = audio.current;
      fadeTo(0, 600, () => a.pause());
    }
  }, [shouldPlay, prefs.level, element, fadeTo]);

  // The first time it plays on this browser: a note with Pause.
  useEffect(() => {
    if (!playing) return;
    try {
      if (localStorage.getItem(FLUTE_NOTED_KEY)) return;
      localStorage.setItem(FLUTE_NOTED_KEY, "1");
    } catch {
      return;
    }
    setNote(true);
    const t = setTimeout(() => setNote(false), 9000);
    return () => clearTimeout(t);
  }, [playing]);

  useEffect(
    () => () => {
      if (fade.current) clearInterval(fade.current);
      audio.current?.pause();
    },
    []
  );

  const toggle = useCallback(() => {
    setNote(false);
    if (playing || (started && !userPaused)) {
      setUserPaused(true);
      try {
        sessionStorage.setItem(FLUTE_PAUSED_KEY, "1");
      } catch {
        /* ignore */
      }
      return;
    }
    setUserPaused(false);
    try {
      sessionStorage.removeItem(FLUTE_PAUSED_KEY);
    } catch {
      /* ignore */
    }
    setStarted(true);
    if (!quiet && !other) playNow();
  }, [playing, started, userPaused, quiet, other, playNow]);

  const setLevel = useCallback((level: FluteLevel) => {
    setPrefs((p) => {
      const next = { ...p, level };
      writeFlutePrefs(next);
      return next;
    });
  }, []);

  const setAutoplay = useCallback((autoplay: boolean) => {
    setPrefs((p) => {
      const next = { ...p, autoplay };
      writeFlutePrefs(next);
      return next;
    });
  }, []);

  const setEnabled = useCallback(
    (on: boolean) => {
      setAutoplay(on);
      setNote(false);
      if (!on) {
        setUserPaused(true);
        try {
          sessionStorage.setItem(FLUTE_PAUSED_KEY, "1");
        } catch {
          /* ignore */
        }
        return;
      }
      setUserPaused(false);
      try {
        sessionStorage.removeItem(FLUTE_PAUSED_KEY);
      } catch {
        /* ignore */
      }
      setStarted(true);
      // Inside the tap, so the browser allows it.
      if (!quiet && !other) playNow();
    },
    [setAutoplay, quiet, other, playNow]
  );

  const status: FluteStatus = playing
    ? "playing"
    : userPaused
      ? "paused"
      : started && quiet
        ? "quiet"
        : started && (other || hidden)
          ? "ducked"
          : "idle";

  const api = useMemo<FluteApi>(
    () => ({ status, playing, prefs, toggle, setLevel, setAutoplay, setEnabled }),
    [status, playing, prefs, toggle, setLevel, setAutoplay, setEnabled]
  );

  const c = FLUTE_COPY[lang === "hi" ? "hi" : "en"];

  return (
    <FluteContext.Provider value={api}>
      {children}
      {note ? (
        <div className="flute-note" role="status">
          <FluteBars playing />
          <p>{c.note}</p>
          <button type="button" onClick={toggle}>
            {c.pause}
          </button>
        </div>
      ) : null}
    </FluteContext.Provider>
  );
}

/** Three brass bars; they breathe while the flute plays. */
export function FluteBars({ playing, size = 20 }: { playing: boolean; size?: number }) {
  return (
    <svg
      className={playing ? "flute-bars flute-bars--on" : "flute-bars"}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <rect x="4.5" y="6" width="3" height="13" rx="1.5" />
      <rect x="10.5" y="3" width="3" height="16" rx="1.5" />
      <rect x="16.5" y="8" width="3" height="11" rx="1.5" />
    </svg>
  );
}
