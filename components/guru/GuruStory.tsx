"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useLanguage, useLocalizedHref } from "@/components/LanguageProvider";
import { useDialogFocus, useModalSlot } from "@/lib/dialog";
import {
  GURU_SLIDES,
  GURU_SLIDE_COUNT,
  clampSlide,
  writeGuruSeen,
  INVOCATION,
} from "@/lib/guru-story";

/**
 * The four slides, over a dimmed page on web and full screen on a phone.
 *
 * Portalled to <body>. This is opened from a button inside the header, and
 * the header is a fixed, stacking-context ancestor -- rendered in place the
 * dialog was trapped inside it: no scrim over the page, and the card clipped
 * to the header's box. Caught by screenshotting the running page, not by any
 * test.
 *
 * It takes the shared modal slot (lib/dialog), so it cannot stack scrims with
 * the first-visit flute question or Today's offer to sign in; whichever asks
 * second waits for the first to close.
 *
 * Tap-to-advance only, no timer. An auto-advancing story is right for content
 * people flick past; this is four paragraphs about a person, and taking it
 * away mid-sentence would be the wrong manners. It also means nothing moves
 * for someone who has prefers-reduced-motion set.
 *
 * Reaching the last slide marks the story seen, which clears the dot on the
 * button. Leaving early does not: the invitation stands until it is taken.
 */
export default function GuruStory({ onClose }: { onClose: () => void }) {
  const showing = useModalSlot("guru-story", true);
  if (!showing || typeof document === "undefined") return null;
  // The dialog is a separate component so its hooks mount with the DOM it
  // needs. Run in this one, useDialogFocus fired on the first render -- while
  // the slot was still unclaimed and this returned null -- so it focused a
  // close button that did not exist yet, and never ran again.
  return createPortal(<GuruStoryDialog onClose={onClose} />, document.body);
}

function GuruStoryDialog({ onClose }: { onClose: () => void }) {
  const { t, lang } = useLanguage();
  const localize = useLocalizedHref();
  const [i, setI] = useState(0);
  const card = useRef<HTMLElement>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);

  const go = useCallback((next: number) => {
    const n = clampSlide(next);
    setI(n);
    if (n === GURU_SLIDE_COUNT - 1) writeGuruSeen();
  }, []);

  // Focus, Escape, scroll lock and focus restore all come from the shared
  // helper, so this dialog behaves like every other one on the site.
  useDialogFocus(card, closeBtn, onClose);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") go(i + 1);
      else if (e.key === "ArrowLeft") go(i - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [i, go]);

  const slide = GURU_SLIDES[i];
  const last = i === GURU_SLIDE_COUNT - 1;

  return (
    <div
      className="guru-story"
      role="dialog"
      aria-modal="true"
      aria-label={t("guruTitle")}
    >
      <button
        type="button"
        className="guru-story__scrim"
        onClick={onClose}
        aria-label={t("guruClose")}
        tabIndex={-1}
      />
      <article className="guru-story__card" ref={card}>
        <div
          className="guru-story__art"
          style={{ backgroundImage: "url(/brand/guru-1024.jpg)" }}
          aria-hidden="true"
        />
        <div className="guru-story__veil" aria-hidden="true" />

        <div className="guru-story__pips" aria-hidden="true">
          {GURU_SLIDES.map((s, n) => (
            <span key={s.id} data-on={n <= i ? "1" : undefined} />
          ))}
        </div>

        <p className="sr-only" aria-live="polite">
          {t("guruSlideCount")
            .replace("{n}", String(i + 1))
            .replace("{total}", String(GURU_SLIDE_COUNT))}
        </p>

        <button
          ref={closeBtn}
          type="button"
          className="guru-story__close"
          onClick={onClose}
          aria-label={t("guruClose")}
        >
          &times;
        </button>

        {/* Tap zones sit under the text so the link stays clickable. */}
        <button
          type="button"
          className="guru-story__zone guru-story__zone--prev"
          onClick={() => go(i - 1)}
          aria-label={t("guruPrevious")}
          disabled={i === 0}
        />
        <button
          type="button"
          className="guru-story__zone guru-story__zone--next"
          onClick={() => (last ? onClose() : go(i + 1))}
          aria-label={last ? t("guruClose") : t("guruNext")}
        />

        <div className="guru-story__body">
          {slide.mantra ? (
            <>
              <p className="guru-story__mantra" lang="sa">
                {INVOCATION}
              </p>
              <p className="guru-story__gloss">{t("guruGloss")}</p>
              <h2 className="guru-story__name">{t("guruTitle")}</h2>
            </>
          ) : (
            <>
              <h2 className={slide.closing ? "guru-story__closing" : "guru-story__title"}>
                {t(slide.titleKey!)
                  .split("\n")
                  .map((line, n) => (
                    <span key={n} className="block">
                      {line}
                    </span>
                  ))}
              </h2>
              <p className="guru-story__text">{t(slide.bodyKey!)}</p>
            </>
          )}

          {slide.closing ? (
            <>
              <Link
                href={localize("/guru")}
                onClick={onClose}
                className="btn btn-primary guru-story__cta"
              >
                {t("guruSlide4Cta")} &rarr;
              </Link>
              <p className="guru-story__fine" lang={lang}>
                {t("guruDisclaimer")}
              </p>
            </>
          ) : null}
        </div>
      </article>
    </div>
  );
}
