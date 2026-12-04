"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useLanguage } from "@/components/LanguageProvider";
import { FluteBars, useFlute, type FluteStatus } from "@/components/flute/FluteProvider";
import { FLUTE_COPY, FLUTE_CREDIT_URL, FLUTE_LEVELS } from "@/lib/audio/flute";

type Copy = (typeof FLUTE_COPY)["en"] | (typeof FLUTE_COPY)["hi"];

function statusLine(s: FluteStatus, c: Copy): string {
  return s === "playing" ? c.playing : s === "paused" ? c.paused : s === "ducked" ? c.ducked : s === "quiet" ? c.quiet : c.notStarted;
}

/** The volume choice, shared by the header panel and Settings › Sound. */
export function FluteVolume({ labelId }: { labelId: string }) {
  const { lang } = useLanguage();
  const c = FLUTE_COPY[lang === "hi" ? "hi" : "en"];
  const { prefs, setLevel } = useFlute();
  return (
    <div className="segmented" role="radiogroup" aria-labelledby={labelId}>
      {FLUTE_LEVELS.map((l) => (
        <button key={l} type="button" role="radio" aria-checked={prefs.level === l} onClick={() => setLevel(l)}>
          {c[l]}
        </button>
      ))}
    </div>
  );
}

/**
 * A 52×32 switch bound to "Play when I open MindKshetra". In the panel it
 * changes only that; in Settings (`now`) it also plays or pauses now.
 */
export function FluteAutoplaySwitch({ label, now = false }: { label: string; now?: boolean }) {
  const { prefs, setAutoplay, setEnabled } = useFlute();
  return (
    <button
      type="button"
      role="switch"
      aria-checked={prefs.autoplay}
      aria-label={label}
      className="flute-toggle"
      onClick={() => (now ? setEnabled : setAutoplay)(!prefs.autoplay)}
    >
      <span aria-hidden="true" />
    </button>
  );
}

/**
 * The header's flute switch (design: Sound › A).
 * - Desktop: a tap opens a small panel: what the flute is doing, Play or
 *   Pause, the volume, and whether it plays when MindKshetra opens.
 * - Phone web: one tap plays or pauses; the volume and the rest live in
 *   Settings › Sound.
 */
export default function FluteSwitch() {
  const { lang } = useLanguage();
  const c = FLUTE_COPY[lang === "hi" ? "hi" : "en"];
  const { status, playing, toggle } = useFlute();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [wide, setWide] = useState(true);
  const wrap = useRef<HTMLSpanElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const on = playing || status === "ducked" || status === "quiet";

  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const f = () => {
      setWide(mq.matches);
      if (!mq.matches) setOpen(false);
    };
    f();
    mq.addEventListener("change", f);
    return () => mq.removeEventListener("change", f);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        btn.current?.focus();
      }
    };
    const onDown = (e: PointerEvent) => {
      if (wrap.current && !wrap.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [open]);

  return (
    <span ref={wrap} className="flute-switch" data-flute-control>
      {wide ? (
        <button
          ref={btn}
          type="button"
          className="flute-switch__btn"
          data-on={on ? "true" : undefined}
          aria-label={c.name}
          aria-expanded={open}
          aria-controls="flute-panel"
          title={`${c.name} · ${statusLine(status, c)}`}
          onClick={() => setOpen((o) => !o)}
        >
          <FluteBars playing={playing} size={22} />
        </button>
      ) : (
        <button
          ref={btn}
          type="button"
          className="flute-switch__btn"
          data-on={on ? "true" : undefined}
          aria-label={c.name}
          aria-pressed={on}
          title={`${c.name} · ${statusLine(status, c)}`}
          onClick={toggle}
        >
          <FluteBars playing={playing} size={22} />
        </button>
      )}
      {open && wide ? (
        <div id="flute-panel" className="flute-panel" role="group" aria-label={c.name}>
          <div className="flute-panel__head">
            <span className="flute-panel__icon" aria-hidden="true">
              <FluteBars playing={playing} />
            </span>
            <div className="flute-panel__title">
              <p className="flute-panel__name">{c.name}</p>
              <p className="flute-panel__status" aria-live="polite">
                {statusLine(status, c)}
              </p>
            </div>
            <button type="button" className="flute-panel__play" onClick={toggle}>
              {on ? (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
                  <path d="M8 5v14M16 5v14" />
                </svg>
              ) : (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M8 5.5v13l10.5-6.5z" />
                </svg>
              )}
              {on ? c.pause : c.play}
            </button>
          </div>
          <p id="flute-volume-label" className="flute-panel__label">
            {c.volume}
          </p>
          <FluteVolume labelId="flute-volume-label" />
          <div className="flute-panel__row">
            <p>{c.onOpen}</p>
            <FluteAutoplaySwitch label={c.onOpen} />
          </div>
          <p className="flute-panel__rule">{c.rule}</p>
        </div>
      ) : null}
    </span>
  );
}

/** Settings › Sound (design: Sound › A, App and web: Settings). */
export function FluteSettings() {
  const { lang } = useLanguage();
  const c = FLUTE_COPY[lang === "hi" ? "hi" : "en"];
  const { playing } = useFlute();
  return (
    <div className="space-y-3" data-flute-control>
      <h3 className="t-label">{c.sound}</h3>
      <div className="flute-setting">
        <span className="flute-panel__icon" aria-hidden="true">
          <FluteBars playing={playing} />
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="text-[16px] leading-[22px] text-[var(--text)]">{c.name}</span>
          <span className="t-caption">{c.onOpenShort}</span>
        </span>
        <FluteAutoplaySwitch label={c.name} now />
      </div>
      <p id="flute-settings-volume" className="t-caption !text-[var(--text-soft)]">
        {c.volume}
      </p>
      <FluteVolume labelId="flute-settings-volume" />
      <p className="t-caption">{c.rule}</p>
      <p className="t-caption">
        {c.creditBy}{" "}
        <a
          href={FLUTE_CREDIT_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="text-[var(--brass-soft)] underline-offset-2 hover:underline"
        >
          {c.artist}
        </a>
      </p>
    </div>
  );
}
