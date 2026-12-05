"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { Icon } from "@/components/Icon";
import { useLanguage } from "@/components/LanguageProvider";
import { useDialogFocus, useModalSlot } from "@/lib/dialog";

const ASKED_KEY = "mindkshetra-today-signin-asked";

/** Long enough for the page to settle and a first visit's flute question to go first. */
const SETTLE_MS = 1200;

/** Today asks a guest once a visit (this tab's session). */
export function markTodaySignInAsked(): void {
  try {
    sessionStorage.setItem(ASKED_KEY, "1");
  } catch {
    /* ignore */
  }
}

function askedThisVisit(): boolean {
  try {
    return sessionStorage.getItem(ASKED_KEY) === "1";
  } catch {
    // Nowhere to remember the answer: don't ask on every visit.
    return true;
  }
}

/**
 * Today for a guest: the page is all theirs, and a closable question offers
 * to keep it (sign in or create an account) or "Not now". Asked once a
 * visit, after the page settles, never over another dialog (lib/dialog).
 */
export default function TodaySignInAsk() {
  const [want, setWant] = useState(false);

  useEffect(() => {
    if (askedThisVisit()) return;
    const timer = window.setTimeout(() => setWant(true), SETTLE_MS);
    return () => window.clearTimeout(timer);
  }, []);

  const show = useModalSlot("today-sign-in", want);
  const close = useCallback(() => {
    markTodaySignInAsked();
    setWant(false);
  }, []);

  return show ? <SignInSheet onClose={close} /> : null;
}

function SignInSheet({ onClose }: { onClose: () => void }) {
  const { lang } = useLanguage();
  const hi = lang === "hi";
  const tr = (en: string, h: string) => (hi ? h : en);
  const id = useId();
  const card = useRef<HTMLDivElement>(null);
  const primary = useRef<HTMLAnchorElement>(null);

  useDialogFocus(card, primary, onClose);

  return (
    <div className="ask-sheet">
      <button
        type="button"
        className="ask-sheet__scrim"
        aria-label={tr("Close", "बंद करें")}
        tabIndex={-1}
        onClick={onClose}
      />
      <div
        ref={card}
        className="ask-sheet__card"
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${id}-title`}
        aria-describedby={`${id}-body`}
      >
        <span className="ask-sheet__handle" aria-hidden="true" />
        <button type="button" className="ask-sheet__close" aria-label={tr("Close", "बंद करें")} onClick={onClose}>
          <Icon name="close" size={20} />
        </button>
        <Image src="/brand/mark.png" alt="" width={64} height={47} className="h-[47px] w-16" />
        <h2 id={`${id}-title`} className="ask-sheet__title">
          {tr("Keep your practice with you", "अपना अभ्यास साथ रखें")}
        </h2>
        <p id={`${id}-body`} className="ask-sheet__body">
          {tr(
            "Sign in to keep your streak, reflections and place in the Gita on every device. Free, with no ads.",
            "साइन इन करें, ताकि आपके अभ्यास के लगातार दिन, आपके चिंतन और गीता में आपकी जगह हर डिवाइस पर बने रहें। निःशुल्क, बिना विज्ञापन।"
          )}
        </p>
        <Link ref={primary} href="/account" className="btn btn-primary ask-sheet__yes" onClick={markTodaySignInAsked}>
          {tr("Sign in or create an account", "साइन इन करें या खाता बनाएँ")}
        </Link>
        <button type="button" className="btn btn-text ask-sheet__no" onClick={onClose}>
          {tr("Not now", "अभी नहीं")}
        </button>
      </div>
    </div>
  );
}
