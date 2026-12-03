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

/**
 * Events that count as a tap for autoplay rules. Phones grant sound on the
 * end of a touch (pointerup, touchend, click), desktops on pointerdown.
 */
const GESTURES = ["pointerdown", "pointerup", "touchend", "click", "keydown"] as const;

type Graph = { ctx: AudioContext; gain: GainNode };

export default function FluteProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname() || "/";
  const { lang } = useLanguage();
  const audio = useRef<HTMLAudioElement | null>(null);
  const graph = useRef<Graph | null>(null);
  const fade = useRef<ReturnType<typeof setTimeout> | null>(null);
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
    setOwnMedia(a);
    a.addEventListener("play", () => setPlaying(true));
    a.addEventListener("pause", () => setPlaying(false));
    audio.current = a;
    return a;
  }, []);

  /**
   * The flute plays through Web Audio so its volume and fades work in every
   * browser: iOS Safari ignores an <audio> element's volume. Created on the
   * first tap (an AudioContext made earlier starts suspended).
   */
  const ensureGraph = useCallback((): Graph | null => {
    if (graph.current) {
      void graph.current.ctx.resume().catch(() => undefined);
      return graph.current;
    }
    const w = window as typeof window & { webkitAudioContext?: typeof AudioContext };
    const AC = w.AudioContext ?? w.webkitAudioContext;
    if (!AC) return null;
    try {
      const ctx = new AC();
      const gain = ctx.createGain();
      gain.gain.value = 0;
      ctx.createMediaElementSource(element()).connect(gain).connect(ctx.destination);
      graph.current = { ctx, gain };
      void ctx.resume().catch(() => undefined);
      return graph.current;
    } catch {
      return null;
    }
  }, [element]);

  /** Without Web Audio, fall back to the element's own volume. */
  const setVolumeNow = useCallback((v: number) => {
    const g = graph.current;
    if (g) {
      const now = g.ctx.currentTime;
      g.gain.gain.cancelScheduledValues(now);
      g.gain.gain.setValueAtTime(v, now);
      if (audio.current) audio.current.volume = 1;
    } else if (audio.current) {
      audio.current.volume = v;
    }
  }, []);

  const fadeTo = useCallback((target: number, ms: number, done?: () => void) => {
    if (fade.current) clearTimeout(fade.current);
    const g = graph.current;
    const a = audio.current;
    if (g) {
      const now = g.ctx.currentTime;
      const param = g.gain.gain;
      param.cancelScheduledValues(now);
      param.setValueAtTime(param.value, now);
      param.linearRampToValueAtTime(target, now + ms / 1000);
      fade.current = setTimeout(() => {
        fade.current = null;
        done?.();
      }, ms);
      return;
    }
    if (!a) return;
    const steps = Math.max(1, Math.round(ms / 50));
    const from = a.volume;
    let i = 0;
    const step = () => {
      i += 1;
      a.volume = Math.max(0, Math.min(1, from + (target - from) * (i / steps)));
      if (i >= steps) {
        fade.current = null;
        done?.();
      } else {
        fade.current = setTimeout(step, 50);
      }
    };
    fade.current = setTimeout(step, 50);
  }, []);

  /** Start playback now; inside a tap this satisfies every browser. */
  const playNow = useCallback(() => {
    const a = element();
    ensureGraph();
    if (!a.paused) return;
    setVolumeNow(0);
    void a.play().catch(() => {
      // Refused (not a tap in this browser's eyes): wait for the next one.
      setStarted(false);
    });
  }, [element, ensureGraph, setVolumeNow]);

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

  // "Play when I open": the first tap or key the browser accepts starts it.
  // On a quiet page that tap only unlocks sound for later.
  useEffect(() => {
    if (!ready || started || !prefs.autoplay || userPaused) return;
    let done = false;
    const remove = () => {
      for (const g of GESTURES) window.removeEventListener(g, go, true);
    };
    function go(e: Event) {
      if (done) return;
      // The flute's own controls decide for themselves.
      if ((e.target as Element | null)?.closest?.("[data-flute-control]")) return;
      const a = element();
      ensureGraph();
      const quietHere = fluteQuietOn(window.location.pathname);
      if (a.paused) setVolumeNow(0);
      a.play()
        .then(() => {
          if (done) return;
          done = true;
          remove();
          if (quietHere) a.pause();
          setStarted(true);
        })
        .catch(() => undefined);
    }
    for (const g of GESTURES) window.addEventListener(g, go, true);
    return () => {
      done = true;
      remove();
    };
  }, [ready, started, prefs.autoplay, userPaused, element, ensureGraph, setVolumeNow]);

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
    const a = audio.current;
    if (shouldPlay) {
      const el = element();
      ensureGraph();
      if (el.paused) {
        setVolumeNow(0);
        void el.play().catch(() => setStarted(false));
      }
      fadeTo(target, 2500);
    } else if (a && !a.paused) {
      if (hidden) {
        // Timers crawl in a hidden tab: stop at once.
        if (fade.current) clearTimeout(fade.current);
        setVolumeNow(0);
        a.pause();
      } else {
        fadeTo(0, 600, () => a.pause());
      }
    }
  }, [shouldPlay, hidden, prefs.level, element, ensureGraph, setVolumeNow, fadeTo]);

  // The first time it plays on this browser: a note with Pause.
  useEffect(() => {
    if (!playing || !shouldPlay) return;
    try {
      if (localStorage.getItem(FLUTE_NOTED_KEY)) return;
      localStorage.setItem(FLUTE_NOTED_KEY, "1");
    } catch {
      return;
    }
    setNote(true);
  }, [playing, shouldPlay]);

  // The note goes after 9 s, or as soon as the flute stops.
  useEffect(() => {
    if (!note) return;
    const t = setTimeout(() => setNote(false), 9000);
    return () => clearTimeout(t);
  }, [note]);

  useEffect(() => {
    if (!playing) setNote(false);
  }, [playing]);

  useEffect(
    () => () => {
      if (fade.current) clearTimeout(fade.current);
      audio.current?.pause();
      void graph.current?.ctx.close().catch(() => undefined);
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
        <div className="flute-note" role="status" data-flute-control>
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
