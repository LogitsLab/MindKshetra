"use client";

import { useEffect, useState } from "react";
import { useLanguage } from "@/components/LanguageProvider";
import {
  COURSE_CREDIT,
  COURSE_EPISODES,
  COURSE_PAPER_URL,
  COURSE_PLAYLIST_URL,
  courseEmbedUrl,
  courseWatchUrl,
  getWatchedEpisodes,
  toggleWatchedEpisode,
} from "@/lib/meditation-course";

/**
 * Om Swami's eleven-part meditation course, with a tick per talk.
 *
 * The ticks are the point: these are 18-48 minute talks, so a reader comes
 * back across weeks and needs to see where they stopped. They are stored on
 * this device only — `medCourseLocalNote` says so, because a checklist that
 * silently fails to follow someone to their laptop is worse than one that
 * admits it won't.
 *
 * At most one player is mounted at a time, and none until a reader presses
 * Watch: eleven always-mounted iframes would phone home to Google on every
 * visit to the meditation page.
 */
export default function MeditationCourse() {
  const { t } = useLanguage();
  const [watched, setWatched] = useState<number[]>([]);
  /** False until localStorage has been read, so progress never flashes 0. */
  const [ready, setReady] = useState(false);
  const [open, setOpen] = useState<number | null>(null);

  useEffect(() => {
    setWatched(getWatchedEpisodes());
    setReady(true);
  }, []);

  const total = COURSE_EPISODES.length;
  const done = watched.length;
  const fill = (key: Parameters<typeof t>[0], vars: Record<string, number>) =>
    Object.entries(vars).reduce(
      (acc, [k, v]) => acc.replace(`{${k}}`, String(v)),
      t(key)
    );

  return (
    // Without the rail beside it this section would run the full 1200, which
    // throws each Watch button a long way from the title it belongs to. The
    // cap matches the main column of the Practise view.
    <section className="mb-12 lg:max-w-[814px]" aria-labelledby="meditation-course">
      <h2 className="t-section-lg mb-3 mt-10" id="meditation-course">
        {t("medCourseEyebrow")}
      </h2>
      <p className="t-body2 max-w-2xl text-[var(--text-soft)]">
        {t("medCourseIntro")}
      </p>

      {/* The sentence above names a study. A reader should be one click from
          checking it, rather than taking our word for a claim about someone
          else's life. */}
      <a
        className="link-brass mt-2 inline-flex items-center gap-1 text-sm"
        href={COURSE_PAPER_URL}
        rel="noopener noreferrer"
        target="_blank"
        title={t("medCoursePaperTitle")}
      >
        {t("medCoursePaper")}
        <span aria-hidden="true">↗</span>
      </a>

      <p className="mt-4 text-sm text-[var(--text-muted)]">
        {ready && done > 0
          ? fill("medCourseProgress", { done, total })
          : fill("medCourseNoneYet", { total })}
        {" · "}
        {t("medCourseLocalNote")}
      </p>

      <ul className="mt-5 divide-y divide-[var(--line)] border-y border-[var(--line)]">
        {COURSE_EPISODES.map((ep) => {
          const isDone = watched.includes(ep.n);
          const isOpen = open === ep.n;
          return (
            <li key={ep.n} className="py-3">
              <div className="flex items-start gap-3">
                <input
                  type="checkbox"
                  id={`course-ep-${ep.n}`}
                  checked={isDone}
                  onChange={() => setWatched(toggleWatchedEpisode(ep.n))}
                  aria-label={
                    isDone ? t("medCourseTickOff") : t("medCourseTickOn")
                  }
                  className="mt-1 h-5 w-5 shrink-0 cursor-pointer accent-[var(--brass)]"
                />
                <label
                  htmlFor={`course-ep-${ep.n}`}
                  className={`min-w-0 grow cursor-pointer text-sm ${
                    isDone
                      ? "text-[var(--text-muted)]"
                      : "text-[var(--text-soft)]"
                  }`}
                >
                  <span className="text-[var(--brass-soft)]">{ep.n}.</span>{" "}
                  {ep.title}
                  <span className="block text-xs text-[var(--text-muted)]">
                    {fill("medCourseMinutes", { n: ep.minutes })}
                  </span>
                </label>
                <button
                  type="button"
                  onClick={() => setOpen(isOpen ? null : ep.n)}
                  className="min-h-11 shrink-0 border border-[var(--line)] px-3 text-xs text-[var(--brass-soft)] transition hover:border-[var(--brass-soft)]"
                >
                  {isOpen ? t("medCourseClose") : t("medCourseWatch")}
                </button>
              </div>

              {isOpen ? (
                // Visible and un-obscured, with the 200px floor held on a
                // narrow phone where 16:9 would collapse below it.
                <div className="mt-3 aspect-video min-h-[200px] w-full bg-black">
                  <iframe
                    src={courseEmbedUrl(ep)}
                    title={t("medCourseFrameTitle")}
                    className="h-full w-full"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                    allowFullScreen
                  />
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>

      <p className="mt-4 text-xs text-[var(--text-muted)]">
        {t("medCourseCredit").replace("{name}", COURSE_CREDIT)}
      </p>
      <a
        href={COURSE_PLAYLIST_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-1 inline-flex min-h-11 items-center text-sm text-[var(--brass-soft)] underline underline-offset-4 transition hover:text-[var(--brass)]"
      >
        {t("medCourseOpen")}
      </a>
    </section>
  );
}
