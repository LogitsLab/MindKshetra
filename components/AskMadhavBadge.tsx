"use client";

import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "@/components/Icon";
import { useLanguage } from "@/components/LanguageProvider";
import {
  ASK_MADHAV_COPY,
  ASK_MADHAV_GREETED_KEY,
  ASK_MADHAV_GREET_DELAY_MS,
  askMadhavStarters,
  madhavHref,
  verseIdFrom,
} from "@/lib/ask-madhav";

/**
 * Ask Madhav: the floating launcher (design D3).
 *
 * A 60px portrait circle with a gap ring and a small chat badge. A tap opens a
 * card above it: "Parth, I am Madhav." / "What’s on your mind today?", two
 * starters and a question box; anything asked opens a new conversation with
 * Madhav already answering. A second tap on the circle opens the chat itself.
 * On a first visit the card opens by itself once. Press and hold on a verse
 * page: a new conversation about that verse. While a reply streams the circle
 * wears a pulsing brass halo.
 */

const HIDDEN_PREFIXES = [
  "/madhav",
  "/welcome",
  "/care",
  "/sadhana",
  "/japa",
  "/pranayama",
  "/meditation/silent",
  "/meditation/sleep",
  "/meditation/daily",
  "/astrology/members/new",
  "/delete-account",
  "/admin",
  "/journal",
];

export function badgeVisibleOn(pathname: string): boolean {
  if (HIDDEN_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return false;
  // A meditation day is a session; the course list is not.
  if (/^\/meditation\/\d+/.test(pathname)) return false;
  return true;
}

export default function AskMadhavBadge() {
  const pathname = usePathname() || "/";
  const router = useRouter();
  const { lang } = useLanguage();
  const [open, setOpen] = useState(false);
  const [question, setQuestion] = useState("");
  const [replying, setReplying] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const circleRef = useRef<HTMLAnchorElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const held = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const visible = badgeVisibleOn(pathname);

  // ChatWindow announces a streaming reply (if one is running on another
  // surface) so the circle can show its halo.
  useEffect(() => {
    const on = (e: Event) => setReplying(Boolean((e as CustomEvent<boolean>).detail));
    window.addEventListener("mk:madhav-streaming", on);
    return () => window.removeEventListener("mk:madhav-streaming", on);
  }, []);

  // A new page closes the card.
  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  // First visit: the greeting opens by itself, once per browser.
  useEffect(() => {
    if (!visible) return;
    try {
      if (localStorage.getItem(ASK_MADHAV_GREETED_KEY)) return;
    } catch {
      return;
    }
    const t = setTimeout(() => {
      setOpen(true);
      try {
        localStorage.setItem(ASK_MADHAV_GREETED_KEY, "1");
      } catch {
        /* private mode: it may greet again next visit */
      }
    }, ASK_MADHAV_GREET_DELAY_MS);
    return () => clearTimeout(t);
  }, [visible, pathname]);

  const close = useCallback((returnFocus: boolean) => {
    setOpen(false);
    if (returnFocus) circleRef.current?.focus();
  }, []);

  // Escape or a tap outside closes the card.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close(true);
    };
    const onDown = (e: PointerEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) close(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [open, close]);

  if (!visible) return null;

  const c = ASK_MADHAV_COPY[lang === "hi" ? "hi" : "en"];
  const verseId = verseIdFrom(pathname);
  const starters = askMadhavStarters(pathname, lang === "hi" ? "hi" : "en");

  const go = (href: string) => {
    setOpen(false);
    setQuestion("");
    router.push(href);
  };

  const openCard = () => {
    setOpen(true);
    try {
      localStorage.setItem(ASK_MADHAV_GREETED_KEY, "1");
    } catch {
      /* ignore */
    }
    // Type straight away with a mouse or keyboard; on touch the keyboard waits
    // for a tap in the box, so it doesn't cover the starters.
    if (window.matchMedia?.("(pointer: fine)").matches) {
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  };

  const startHold = () => {
    held.current = false;
    if (!verseId) return;
    timer.current = setTimeout(() => {
      held.current = true;
      go(`/madhav?new=1&sloka=${verseId}`);
    }, 500);
  };
  const endHold = () => {
    if (timer.current) clearTimeout(timer.current);
  };

  return (
    <div ref={wrapRef} className="ask-madhav" data-open={open ? "true" : undefined}>
      {open ? (
        <div className="ask-madhav__card" role="dialog" aria-label={c.open}>
          <div className="ask-madhav__head">
            <div className="ask-madhav__greet">
              <p className="ask-madhav__hello">{c.hello}</p>
              <p className="ask-madhav__sub">{c.sub}</p>
            </div>
            <button type="button" className="ask-madhav__close" aria-label={c.close} onClick={() => close(true)}>
              <Icon name="close" size={14} strokeWidth={2} />
            </button>
          </div>
          <div className="ask-madhav__chips">
            {starters.map((s) => (
              <a
                key={s.key}
                href={s.href}
                className="ask-madhav__chip"
                onClick={(e) => {
                  e.preventDefault();
                  go(s.href);
                }}
              >
                {s.label}
              </a>
            ))}
          </div>
          <form
            className="ask-madhav__field"
            onSubmit={(e) => {
              e.preventDefault();
              if (question.trim()) go(madhavHref(question));
            }}
          >
            <input
              ref={inputRef}
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder={c.placeholder}
              aria-label={c.open}
              maxLength={500}
              enterKeyHint="send"
              autoComplete="off"
            />
            <button type="submit" aria-label={c.send} disabled={!question.trim()}>
              <Icon name="arrowUp" size={18} strokeWidth={2} />
            </button>
          </form>
          <span className="ask-madhav__tail" aria-hidden="true" />
        </div>
      ) : null}
      <a
        ref={circleRef}
        href="/madhav?new=1"
        className="ask-madhav__circle"
        aria-label={replying ? c.replying : c.open}
        aria-expanded={open}
        aria-haspopup="dialog"
        title={open ? c.hint : c.open}
        data-replying={replying ? "true" : undefined}
        onClick={(e) => {
          e.preventDefault();
          if (held.current) return;
          if (open) go("/madhav?new=1");
          else openCard();
        }}
        onPointerDown={startHold}
        onPointerUp={endHold}
        onPointerLeave={endHold}
        onContextMenu={(e) => {
          if (verseId) e.preventDefault();
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="ask-madhav__portrait" src="/brand/madhav.jpg" alt="" width={60} height={60} />
        {open ? null : (
          <span className="ask-madhav__badge" aria-hidden="true">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 5h16v11H9l-5 4z" />
            </svg>
          </span>
        )}
      </a>
    </div>
  );
}
