"use client";

import Image from "next/image";
import { useEffect, useId, useRef } from "react";
import type { FLUTE_COPY } from "@/lib/audio/flute";

type Copy = (typeof FLUTE_COPY)["en"] | (typeof FLUTE_COPY)["hi"];
export type FluteAnswer = "yes" | "no" | "later";

/**
 * A first visit's question (design: Sound › C). Browsers block sound until the
 * visitor taps, so where the flute can't start as the site opens, this asks
 * once: "Begin with the flute" is the tap that starts it, "Begin in silence"
 * turns "Play when I open MindKshetra" off. Escape or a tap outside the card
 * keeps it quiet for this visit only. A centred card from 560 up, a sheet below.
 */
export function FluteAsk({ c, onAnswer }: { c: Copy; onAnswer: (a: FluteAnswer) => void }) {
  const id = useId();
  const card = useRef<HTMLDivElement>(null);
  const yes = useRef<HTMLButtonElement>(null);
  const answer = useRef(onAnswer);
  answer.current = onAnswer;

  useEffect(() => {
    const before = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const root = document.documentElement;
    const overflow = root.style.overflow;
    root.style.overflow = "hidden";
    yes.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        answer.current("later");
        return;
      }
      if (e.key !== "Tab" || !card.current) return;
      // Keep the keyboard inside the question while it is open.
      const buttons = Array.from(card.current.querySelectorAll<HTMLButtonElement>("button"));
      const first = buttons[0];
      const last = buttons[buttons.length - 1];
      if (!first || !last) return;
      if (!card.current.contains(document.activeElement)) {
        e.preventDefault();
        first.focus();
      } else if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      root.style.overflow = overflow;
      before?.focus();
    };
  }, []);

  return (
    <div className="flute-ask" data-flute-control>
      <button
        type="button"
        className="flute-ask__scrim"
        aria-label={c.close}
        tabIndex={-1}
        onClick={() => answer.current("later")}
      />
      <div
        ref={card}
        className="flute-ask__card"
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${id}-title`}
        aria-describedby={`${id}-body`}
      >
        <span className="flute-ask__handle" aria-hidden="true" />
        <Image src="/brand/mark.png" alt="" width={64} height={47} className="h-[47px] w-16" />
        <h2 id={`${id}-title`} className="flute-ask__title">
          {c.askTitle}
        </h2>
        <p id={`${id}-body`} className="flute-ask__body">
          {c.askBody}
        </p>
        <button ref={yes} type="button" className="btn btn-primary flute-ask__yes" onClick={() => answer.current("yes")}>
          {c.askYes}
        </button>
        <button type="button" className="btn btn-text flute-ask__no" onClick={() => answer.current("no")}>
          {c.askNo}
        </button>
      </div>
    </div>
  );
}
