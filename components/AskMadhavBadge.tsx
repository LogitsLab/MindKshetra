"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useLanguage } from "@/components/LanguageProvider";

/**
 * Ask Madhav — the floating round badge (design v3, handoff §3).
 *
 * A 76px disc filled edge to edge by Madhav's portrait, with no outer ring.
 * "Ask Madhav" / "माधव से पूछें" runs along the lower half with an SVG
 * textPath (radius 33.5, near the rim), over a veil that is inverted against the theme
 * (morning paper at night, night on morning paper).
 * Desktop: fixed 32px from the bottom-right corner. Phone web: 16 from the
 * right, above the five-tab bar.
 * Click: a new conversation. Press and hold on a verse page: a new
 * conversation about that verse.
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
  "/account/personalize",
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
  const [replying, setReplying] = useState(false);
  const held = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ChatWindow announces a streaming reply (if one is running on another
  // surface) so the arc can read "Replying…".
  useEffect(() => {
    const on = (e: Event) => setReplying(Boolean((e as CustomEvent<boolean>).detail));
    window.addEventListener("mk:madhav-streaming", on);
    return () => window.removeEventListener("mk:madhav-streaming", on);
  }, []);

  if (!badgeVisibleOn(pathname)) return null;

  const hi = lang === "hi";
  const label = replying ? (hi ? "उत्तर आ रहा है…" : "Replying…") : hi ? "माधव से पूछें" : "Ask Madhav";
  const verseId = pathname.match(/^\/sloka\/(\d+)/)?.[1] ?? null;

  const startHold = () => {
    held.current = false;
    if (!verseId) return;
    timer.current = setTimeout(() => {
      held.current = true;
      router.push(`/madhav?new=1&sloka=${verseId}`);
    }, 500);
  };
  const endHold = () => {
    if (timer.current) clearTimeout(timer.current);
  };

  return (
    <a
      href="/madhav?new=1"
      className="ask-madhav"
      aria-label={hi ? "माधव से पूछें" : "Ask Madhav"}
      title={
        verseId
          ? hi
            ? "नई बातचीत। दबाए रखें: इस श्लोक के बारे में पूछें।"
            : "New conversation. Hold to ask about this verse."
          : hi
            ? "नई बातचीत"
            : "New conversation"
      }
      data-replying={replying ? "true" : undefined}
      onClick={(e) => {
        e.preventDefault();
        if (held.current) return;
        router.push("/madhav?new=1");
      }}
      onPointerDown={startHold}
      onPointerUp={endHold}
      onPointerLeave={endHold}
      onContextMenu={(e) => {
        if (verseId) e.preventDefault();
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="ask-madhav__portrait" src="/brand/madhav.jpg" alt="" width={76} height={76} />
      <span className="ask-madhav__veil" aria-hidden="true" />
      <svg className="ask-madhav__arc" width="76" height="76" viewBox="0 0 76 76" aria-hidden="true">
        <defs>
          {/* Radius 33.5: the words sit close to the rim so the portrait shows.
              The arc runs 20° past each side so longer labels still fit. */}
          <path id="ask-madhav-arc" d="M 6.52 26.54 A 33.5 33.5 0 1 0 69.48 26.54" />
        </defs>
        <text
          textAnchor="middle"
          style={{
            font: "600 13px var(--font-body), var(--font-devanagari), sans-serif",
            wordSpacing: hi ? "3px" : "1px",
            fill: "var(--badge-text)",
          }}
        >
          <textPath href="#ask-madhav-arc" startOffset="50%">
            {label}
          </textPath>
        </text>
      </svg>
    </a>
  );
}
