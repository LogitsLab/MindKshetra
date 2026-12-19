"use client";

import { useState } from "react";
import { useLanguage } from "@/components/LanguageProvider";
import {
  CHAPTER_AUDIO_CREDIT,
  chapterAudioEmbedUrl,
  chapterAudioPlaylistUrl,
  chapterAudioTrack,
  chapterAudioWatchUrl,
} from "@/lib/chapter-audio";

type Props = {
  chapter: number;
};

const PANEL =
  "mt-6 border border-[var(--line)] bg-[var(--panel)]/50 p-4 sm:p-5";

/**
 * The whole chapter in one sitting: Sanskrit recitation with spoken
 * translation, in the reader's own language, from the rights holder's own
 * YouTube recording.
 *
 * The player is a facade — the iframe is not mounted until the reader presses
 * play, so a chapter page makes no request to Google unless it is asked to.
 * That keeps the "no advertiser tracking" posture honest: an always-mounted
 * embed would phone home on every chapter view, recorded or not.
 *
 * Chapters without a recording say so plainly and point at the series, rather
 * than hiding the section — a reader who heard chapter 1 here should not be
 * left wondering whether chapter 9 is broken or simply not made yet.
 */
export default function ChapterTranslationAudio({ chapter }: Props) {
  const { lang, t } = useLanguage();
  const [playing, setPlaying] = useState(false);
  const track = chapterAudioTrack(chapter, lang);

  if (!track) {
    return (
      <section className={PANEL} aria-labelledby={`chapter-audio-${chapter}`}>
        <p
          className="eyebrow text-[var(--brass-soft)]"
          id={`chapter-audio-${chapter}`}
        >
          {t("chapterTranslationSoon")}
        </p>
        <p className="mt-2 text-sm font-light text-[var(--text-soft)]">
          {t("chapterTranslationSoonBlurb")}
        </p>
        <a
          href={chapterAudioPlaylistUrl(lang)}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-3 inline-flex min-h-11 items-center text-sm text-[var(--brass-soft)] underline underline-offset-4 transition hover:text-[var(--brass)]"
        >
          {t("chapterTranslationOpen")}
        </a>
      </section>
    );
  }

  const minutes = t("chapterTranslationMinutes").replace(
    "{n}",
    String(track.minutes)
  );
  // Chapters 5-10 are sung and a third of the length, and their Hindi card
  // carries an English translation — saying "spoken Hindi translation" there
  // would be plainly untrue.
  const blurb =
    track.kind === "chanting"
      ? t("chapterTranslationBlurbChanting")
      : t("chapterTranslationBlurb");
  const credit = CHAPTER_AUDIO_CREDIT[track.kind];

  return (
    <section className={PANEL} aria-labelledby={`chapter-audio-${chapter}`}>
      <p
        className="eyebrow text-[var(--brass-soft)]"
        id={`chapter-audio-${chapter}`}
      >
        {t("chapterTranslationEyebrow")}
      </p>
      <p className="mt-2 text-sm font-light text-[var(--text-soft)]">{blurb}</p>

      {playing ? (
        // The frame stays visible and un-obscured on purpose. YouTube's
        // Required Minimum Functionality sets a 200x200 floor and its
        // Developer Policies (III.I) forbid a background player, so a 0x0
        // iframe driven by our own brass transport — the obvious way to make
        // this "audio only" — is the exact pattern they prohibit.
        // `aspect-video` keeps 16:9 on a wide screen; `min-h-[200px]` holds
        // the floor on a 320px phone, where 16:9 would collapse to 180px tall.
        <div className="mt-4 aspect-video min-h-[200px] w-full bg-black">
          <iframe
            src={chapterAudioEmbedUrl(track)}
            title={t("chapterTranslationFrameTitle")}
            className="h-full w-full"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
          />
        </div>
      ) : (
        // The player sits on the page rather than behind a text button, so the
        // recording reads as part of the chapter. It is still a facade: the
        // same 16:9 frame the iframe will fill, and nothing is fetched from
        // YouTube until the reader presses it.
        <div className="relative mt-4 aspect-video min-h-[200px] w-full bg-black">
          <button
            type="button"
            onClick={() => setPlaying(true)}
            className="group absolute inset-0 flex flex-col items-center justify-center gap-3 text-[var(--on-media)] transition hover:bg-white/5"
          >
            <span
              aria-hidden="true"
              className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-[var(--brass)] bg-black/55 transition group-hover:bg-black/30"
            >
              <svg viewBox="0 0 24 24" className="ml-1 h-6 w-6 fill-[var(--brass-soft)]">
                <path d="M8 5l11 7-11 7z" />
              </svg>
            </span>
            <span className="text-sm font-medium">
              {t("chapterTranslationPlay")}
            </span>
            <span className="text-xs text-[var(--on-media-muted)]">{minutes}</span>
          </button>
        </div>
      )}

      <p className="mt-3 text-xs text-[var(--text-muted)]">
        {t("chapterTranslationCredit").replace("{name}", credit)}
        {playing ? null : ` ${t("chapterTranslationPrivacy")}`}
      </p>
      <a
        href={chapterAudioWatchUrl(track)}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-1 inline-flex min-h-11 items-center text-sm text-[var(--brass-soft)] underline underline-offset-4 transition hover:text-[var(--brass)]"
      >
        {t("chapterTranslationOpen")}
      </a>
    </section>
  );
}
