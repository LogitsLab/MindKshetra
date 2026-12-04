"use client";

import Image from "next/image";
import { useId, useRef } from "react";
import type { FLUTE_COPY } from "@/lib/audio/flute";
import { useDialogFocus } from "@/lib/dialog";

type Copy = (typeof FLUTE_COPY)["en"] | (typeof FLUTE_COPY)["hi"];
export type FluteAnswer = "yes" | "no" | "later";

/**
 * A first visit's question (design: Sound › C). Browsers block sound until the
 * visitor taps, so where the flute can't start as the site opens, this asks
 * once: "Begin with the flute" is the tap that starts it, "Begin in silence"
 * turns "Play when I open MindKshetra" off. Escape or a tap outside the card
 * keeps it quiet for this visit only. A centred card from 560 up, a sheet below
 * (the shared .ask-sheet; it waits for the modal slot, lib/dialog).
 */
export function FluteAsk({ c, onAnswer }: { c: Copy; onAnswer: (a: FluteAnswer) => void }) {
  const id = useId();
  const card = useRef<HTMLDivElement>(null);
  const yes = useRef<HTMLButtonElement>(null);
  const answer = useRef(onAnswer);
  answer.current = onAnswer;

  useDialogFocus(card, yes, () => answer.current("later"));

  return (
    <div className="ask-sheet" data-flute-control>
      <button
        type="button"
        className="ask-sheet__scrim"
        aria-label={c.close}
        tabIndex={-1}
        onClick={() => answer.current("later")}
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
        <Image src="/brand/mark.png" alt="" width={64} height={47} className="h-[47px] w-16" />
        <h2 id={`${id}-title`} className="ask-sheet__title">
          {c.askTitle}
        </h2>
        <p id={`${id}-body`} className="ask-sheet__body">
          {c.askBody}
        </p>
        <button ref={yes} type="button" className="btn btn-primary ask-sheet__yes" onClick={() => answer.current("yes")}>
          {c.askYes}
        </button>
        <button type="button" className="btn btn-text ask-sheet__no" onClick={() => answer.current("no")}>
          {c.askNo}
        </button>
      </div>
    </div>
  );
}
