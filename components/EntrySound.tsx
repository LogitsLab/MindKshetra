"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import {
  ENTRY_SOUND_MAX_SECONDS,
  ENTRY_SOUND_SRC,
  ENTRY_SOUND_VOLUME,
  entrySoundAllowedOn,
  entrySoundEnabled,
  markEntrySoundPlayed,
  entrySoundPlayedThisVisit,
} from "@/lib/entry-sound";

/**
 * A soft sound when someone arrives on the website. Web only: the Expo app
 * never mounts this, and it stands down inside a React Native WebView.
 *
 * Once per visit (per tab session), quiet on sessions, Care and admin pages,
 * and off for anyone who turned it off in Settings › Welcome sound.
 *
 * Browsers refuse sound before a person has interacted with the page, so if
 * the first attempt is refused the sound waits for the first tap, click or
 * key press instead. Scrolling does not count as interaction in any browser.
 */

const FADE_MS = 1500;

export default function EntrySound() {
  const pathname = usePathname() || "/";
  const pathRef = useRef(pathname);
  useEffect(() => {
    pathRef.current = pathname;
  }, [pathname]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if ((window as unknown as { ReactNativeWebView?: unknown }).ReactNativeWebView) return;
    if (!entrySoundEnabled() || entrySoundPlayedThisVisit()) return;
    if (!entrySoundAllowedOn(pathRef.current)) return;

    const el = new Audio(ENTRY_SOUND_SRC);
    el.preload = "auto";
    el.volume = ENTRY_SOUND_VOLUME;

    let disposed = false;
    let fadeTimer: ReturnType<typeof setInterval> | null = null;
    let capTimer: ReturnType<typeof setTimeout> | null = null;
    const gestures = ["pointerdown", "keydown", "touchstart"] as const;

    const fadeOut = () => {
      if (fadeTimer) return;
      const step = el.volume / (FADE_MS / 50);
      fadeTimer = setInterval(() => {
        if (el.volume - step <= 0) {
          el.pause();
          if (fadeTimer) clearInterval(fadeTimer);
          return;
        }
        el.volume -= step;
      }, 50);
    };

    const onHidden = () => {
      if (document.visibilityState === "hidden") el.pause();
    };

    const removeGestures = () => {
      for (const g of gestures) window.removeEventListener(g, onGesture, true);
    };

    const play = () =>
      el.play().then(() => {
        if (disposed) {
          el.pause();
          return;
        }
        markEntrySoundPlayed();
        removeGestures();
        // A longer clip stays a greeting, not background music.
        capTimer = setTimeout(fadeOut, ENTRY_SOUND_MAX_SECONDS * 1000 - FADE_MS);
      });

    function onGesture() {
      removeGestures();
      if (disposed) return;
      // The person may have moved on to a session or Care before touching
      // anything; stay quiet there.
      if (!entrySoundAllowedOn(pathRef.current) || !entrySoundEnabled()) return;
      void play().catch(() => {});
    }

    document.addEventListener("visibilitychange", onHidden);
    play().catch(() => {
      if (disposed) return;
      for (const g of gestures) window.addEventListener(g, onGesture, { capture: true, once: true });
    });

    return () => {
      disposed = true;
      el.pause();
      removeGestures();
      document.removeEventListener("visibilitychange", onHidden);
      if (fadeTimer) clearInterval(fadeTimer);
      if (capTimer) clearTimeout(capTimer);
    };
  }, []);

  return null;
}
