"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { useLanguage } from "@/components/LanguageProvider";
import {
  nextSleepEvening,
  readMeditationStats,
  readPracticeDays,
  readSilentSetup,
  readSleepEvenings,
  weekPracticeMarks,
} from "@/lib/meditation-stats";
import { Icon } from "@/components/Icon";
import JourneyTiles from "@/components/practice/JourneyTiles";
import PracticeSwitch from "@/components/practice/PracticeSwitch";
import { sleepTracks } from "@/lib/meditation-audio";
import {
  SITTING_COURSE_ID,
  isDayUnlocked,
  sittingSectionForDay,
  type MeditationProgram,
  type MeditationSession,
} from "@/lib/meditation-core";
import {
  readGuestJourneyDays,
  readAllGuestJourneys,
  clearGuestJourney,
} from "@/lib/journeys/local";

type Progress = {
  currentDay: number;
  completedDays: number[];
  guest: boolean;
  streak: { current: number; longest: number } | null;
};

type Catalog = {
  program: MeditationProgram;
  dailies: {
    title_en: string;
    title_hi: string;
    intro_en: string;
    intro_hi: string;
    sessions: MeditationSession[];
  };
};

const LEGACY_GUEST_KEY = "mindkshetra-meditation-run-foundation-7";
const GUEST_QUEUE_KEY = "mindkshetra-meditation-queue";

function readGuestRun(daysCount: number): number[] {
  const fromJourney = readGuestJourneyDays(SITTING_COURSE_ID, daysCount);
  if (fromJourney.length) return fromJourney;
  try {
    const raw = localStorage.getItem(LEGACY_GUEST_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as { completedDays?: unknown };
    if (!Array.isArray(parsed.completedDays)) return [];
    return parsed.completedDays.filter(
      (d): d is number => typeof d === "number" && Number.isInteger(d)
    );
  } catch {
    return [];
  }
}

type VotdLite = {
  id: number;
  ref: string;
  sloka: { sanskrit_devanagari: string; english_translation: string; hindi_translation: string };
};

/** First pada of a verse, for a one-line preview. */
function splitFirstLine(devanagari: string): string {
  const first = devanagari.split(/[।\n]/)[0]?.trim() ?? devanagari;
  return `${first}।`;
}

function fill(template: string, vars: Record<string, string | number>) {
  return Object.entries(vars).reduce(
    (s, [k, v]) => s.replace(`{${k}}`, String(v)),
    template
  );
}

function sectionLabel(
  id: "foundation" | "habit" | "deepening",
  t: (k: "medSectionFoundation" | "medSectionHabit" | "medSectionDeepening") => string
) {
  if (id === "foundation") return t("medSectionFoundation");
  if (id === "habit") return t("medSectionHabit");
  return t("medSectionDeepening");
}

function nearbyDays(
  days: MeditationSession[],
  continueDay: number,
  windowSize = 7
): MeditationSession[] {
  if (!days.length) return [];
  const half = Math.floor(windowSize / 2);
  let start = Math.max(1, continueDay - half);
  let end = start + windowSize - 1;
  if (end > days.length) {
    end = days.length;
    start = Math.max(1, end - windowSize + 1);
  }
  return days.filter((d) => d.day_number >= start && d.day_number <= end);
}

export default function MeditationHubClient({
  initialCatalog,
}: {
  initialCatalog: Catalog;
}) {
  const { lang, t } = useLanguage();
  const { user } = useAuth();
  const [progress, setProgress] = useState<Progress | null>(null);
  const [showAll, setShowAll] = useState(false);
  // Practice's two halves are two routes now, so there is no view state here
  // at all: PracticeSwitch links to them and the browser keeps the rest.
  const program = initialCatalog.program;
  const dailies = initialCatalog.dailies;

  const loadProgress = useCallback(async () => {
    try {
      const res = await fetch(
        `/api/meditation/progress?program=${SITTING_COURSE_ID}`
      );
      if (!res.ok) throw new Error();
      const data = (await res.json()) as Progress & { guest?: boolean };
      if (data.guest) {
        const completedDays = readGuestRun(program.days_count);
        setProgress({
          currentDay: Math.min(
            program.days_count,
            Math.max(
              1,
              (completedDays[completedDays.length - 1] ?? 0) + 1
            )
          ),
          completedDays,
          guest: true,
          streak: null,
        });
        return;
      }
      setProgress({
        currentDay: data.currentDay ?? 1,
        completedDays: data.completedDays ?? [],
        guest: false,
        streak: data.streak,
      });
    } catch {
      const completedDays = readGuestRun(program.days_count);
      setProgress({
        currentDay: Math.min(
          program.days_count,
          Math.max(1, (completedDays[completedDays.length - 1] ?? 0) + 1)
        ),
        completedDays,
        guest: true,
        streak: null,
      });
    }
  }, [program.days_count]);

  useEffect(() => {
    void loadProgress();
  }, [loadProgress, user]);

  useEffect(() => {
    if (!user || user.is_anonymous) return;
    try {
      const raw = localStorage.getItem(GUEST_QUEUE_KEY);
      if (raw) {
        const completions = JSON.parse(raw) as unknown[];
        if (Array.isArray(completions) && completions.length) {
          fetch("/api/meditation/merge", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ completions }),
          })
            .then((res) => {
              if (res.ok) localStorage.removeItem(GUEST_QUEUE_KEY);
            })
            .catch(() => {});
        }
      }
      const journeys = readAllGuestJourneys().filter(
        (j) =>
          j.journeyId === SITTING_COURSE_ID ||
          j.journeyId === "foundation-7" ||
          j.journeyId === "meditation-21"
      );
      const legacy = readGuestRun(program.days_count);
      const payload = [...journeys];
      if (
        legacy.length &&
        !payload.some((j) => j.journeyId === SITTING_COURSE_ID)
      ) {
        payload.push({
          journeyId: SITTING_COURSE_ID,
          completedDays: legacy,
        });
      }
      if (payload.length) {
        fetch("/api/journeys/merge", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ journeys: payload }),
        })
          .then((res) => {
            if (res.ok) {
              clearGuestJourney(SITTING_COURSE_ID);
              clearGuestJourney("foundation-7");
              localStorage.removeItem(LEGACY_GUEST_KEY);
              void loadProgress();
            }
          })
          .catch(() => {});
      }
    } catch {
      /* ignore */
    }
  }, [user, program.days_count, loadProgress]);

  const completed = new Set(progress?.completedDays ?? []);
  const continueDay =
    progress?.completedDays.length === program.days_count
      ? program.days_count
      : Math.min(
          program.days_count,
          Math.max(1, progress?.currentDay ?? 1)
        );

  const continueSession =
    program.days.find((d) => d.day_number === continueDay) ?? program.days[0];
  const continueTitle = continueSession
    ? lang === "hi"
      ? continueSession.title_hi
      : continueSession.title_en
    : "";
  const continueTheme = continueSession
    ? lang === "hi"
      ? continueSession.theme_hi
      : continueSession.theme_en
    : "";

  const title = lang === "hi" ? program.title_hi : program.title_en;
  const intro = lang === "hi" ? program.intro_hi : program.intro_en;
  const doneCount = completed.size;
  const courseOpen = doneCount > 0 && doneCount < program.days_count;
  const pathPct = Math.round((doneCount / program.days_count) * 100);

  const sections = useMemo(() => {
    const groups: Array<{
      id: "foundation" | "habit" | "deepening";
      end: number;
      days: MeditationSession[];
    }> = [];
    for (const day of program.days) {
      const sec = sittingSectionForDay(day.day_number);
      const last = groups[groups.length - 1];
      if (!last || last.id !== sec.id) {
        groups.push({ id: sec.id, end: sec.end, days: [day] });
      } else {
        last.days.push(day);
      }
    }
    return groups;
  }, [program.days]);

  const [tally, setTally] = useState({ dayMinutes: 0, daySits: 0, lifetimeMinutes: 0, lifetimeSits: 0 });
  const [againMin, setAgainMin] = useState(10);
  const [sleepNight, setSleepNight] = useState(1);

  useEffect(() => {
    const s = readMeditationStats();
    setTally(s);
    setAgainMin(readSilentSetup().minutes);
    if (!user) {
      setSleepNight(nextSleepEvening(readSleepEvenings()));
      return;
    }
    void fetch("/api/meditation/progress?program=sleep-7")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { currentDay?: number } | null) => {
        if (typeof data?.currentDay === "number") setSleepNight(data.currentDay);
      })
      .catch(() => undefined);
  }, [progress, user]);
  const tr = (en: string, hi: string) => (lang === "hi" ? hi : en);
  const [week, setWeek] = useState<boolean[]>(() => Array(7).fill(false));
  const [votd, setVotd] = useState<VotdLite | null>(null);
  useEffect(() => {
    setWeek(weekPracticeMarks(readPracticeDays()));
    let alive = true;
    fetch("/api/votd/today?full=1")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: VotdLite | null) => {
        if (alive && d?.sloka) setVotd(d);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);
  const activeSection = sittingSectionForDay(continueDay).id;
  const windowDays = nearbyDays(program.days, continueDay, 7);

  return (
    <div className="med-hub pb-16">
      <h1 className="t-page pt-6 lg:pt-10">{tr("Practice", "अभ्यास")}</h1>

      <PracticeSwitch />


      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_330px] lg:gap-14">
        <div className="min-w-0">
          {/* Continue your course: the one primary action on this screen. */}
          <section className="relative flex min-h-[300px] items-end overflow-hidden rounded-[28px] bg-[#0c1418] text-[#f6f3ec]">
            <Image
              src="/images/web/meditation-2x1.jpg"
              alt=""
              fill
              priority
              sizes="(min-width: 1024px) 760px, 100vw"
              className="object-cover"
            />
            <span
              aria-hidden
              className="absolute inset-0"
              style={{
                background:
                  "linear-gradient(180deg, rgba(7,9,15,0.06) 0%, rgba(7,9,15,0.30) 45%, rgba(7,9,15,0.88) 100%)",
              }}
            />
            <div className="relative w-full p-5 sm:p-5">
              <div className="flex items-baseline justify-between gap-3">
                <p className="text-[13px] font-semibold leading-[18px] text-[#e9cd6a]">
                  {doneCount > 0 ? tr("Continue your course", "अपना कोर्स जारी रखें") : tr("Begin the course", "कोर्स शुरू करें")}
                </p>
                <p className="text-[13px] leading-[18px] text-[rgba(246,243,236,0.82)]">
                  {tr(`Day ${continueDay} of ${program.days_count}`, `दिन ${continueDay} / ${program.days_count}`)}
                </p>
              </div>
              <p className="mt-1.5 font-display text-[24px] font-semibold leading-[30px]">{continueTitle}</p>
              <p className="mt-1 text-[15px] leading-[22px] text-[rgba(246,243,236,0.82)]">
                {continueSession?.duration_minutes ?? ""} {tr("min", "मिनट")}
                {continueTheme ? ` · ${continueTheme}` : ""}
              </p>
              <div
                className="mt-3 h-[3px] w-full overflow-hidden rounded-full bg-[rgba(246,243,236,0.22)]"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={program.days_count}
                aria-valuenow={doneCount}
                aria-label={tr("Course progress", "कोर्स की प्रगति")}
              >
                <span className="block h-full bg-[var(--brass)]" style={{ width: `${Math.max(pathPct, 2)}%` }} />
              </div>
              <Link href={`/meditation/${continueDay}`} className="btn btn-primary mt-4 w-full">
                {tr(`Begin Day ${continueDay}`, `दिन ${continueDay} शुरू करें`)}
              </Link>
            </div>
          </section>

          {/* Learning to sit is a library of long talks, not a view of today's
              practice, so it is a page you go to rather than a tab you flip.
              A quiet row: the brass on this screen stays on the next sit. */}
          <Link
            href="/meditation/learn"
            className="mt-4 flex items-center gap-4 rounded-2xl border border-[var(--line)] bg-[var(--field)] p-4 transition hover:bg-[var(--surface-hover)]"
          >
            <span className="flex-grow">
              <span className="t-body block font-medium text-[var(--text)]">
                {tr(
                  "Learn meditation from Guruji Om Swami",
                  "गुरुजी ओम स्वामी से ध्यान सीखें"
                )}
              </span>
              <span className="t-body2 mt-0.5 block text-[var(--text-muted)]">
                {tr("Eleven talks, in order", "ग्यारह वार्ताएँ, क्रम में")}
              </span>
            </span>
            <span aria-hidden="true" className="text-[var(--brass-soft)]">
              →
            </span>
          </Link>

          <h2 className="t-section mb-3.5 mt-10">{tr("Other ways", "अन्य तरीके")}</h2>
          <div className="grid grid-cols-3 gap-3">
            {[
              { href: "/meditation/silent", icon: "timer" as const, en: "Silent sit", hi: "मौन बैठक", subEn: `A timer and a bell · ${againMin} min`, subHi: `टाइमर और घंटी · ${againMin} मिनट` },
              { href: "/pranayama", icon: "wind" as const, en: "Breathe", hi: "श्वास", subEn: "Box, calm or even", subHi: "बॉक्स, शांत या सम" },
              { href: `/meditation/sleep/${sleepNight}`, icon: "moon" as const, en: "Sleep", hi: "नींद", subEn: "Seven evenings", subHi: "सात शामें" },
            ].map((tool) => (
              <Link
                key={tool.href}
                href={tool.href}
                className="flex flex-col gap-3 rounded-[20px] bg-[var(--field)] p-4 shadow-[inset_0_0_0_1px_var(--card-edge)] transition hover:bg-[var(--surface-hover)]"
              >
                <span className="icon-tile">
                  <Icon name={tool.icon} size={20} />
                </span>
                <span>
                  <span className="t-head block">{tr(tool.en, tool.hi)}</span>
                  <span className="t-caption block">{tr(tool.subEn, tool.subHi)}</span>
                </span>
              </Link>
            ))}
          </div>

          <div className="mb-3.5 mt-10 flex items-baseline justify-between">
            <h2 className="t-section">{tr("Your journeys", "आपकी यात्राएँ")}</h2>
            <Link href="/paths" className="link-brass text-[15px]">{tr("All", "सभी")}</Link>
          </div>
          <JourneyTiles />

          <div className="mb-3.5 mt-10 flex items-baseline justify-between">
            <h2 className="t-section">{lang === "hi" ? dailies.title_hi : dailies.title_en}</h2>
          </div>
          <div className="list-group">
            {dailies.sessions.map((sit) => (
              <Link key={sit.id} href={`/meditation/daily/${sit.id}`} className="row">
                <span className="icon-tile">
                  <Icon name="sit" size={20} />
                </span>
                <span className="t-body flex-1">{lang === "hi" ? sit.title_hi : sit.title_en}</span>
                <span className="t-caption">
                  {sit.duration_minutes} {tr("min", "मिनट")}
                </span>
                <Icon name="chevronRight" size={20} color="var(--text-muted)" />
              </Link>
            ))}
          </div>

          <h2 className="t-section mb-3.5 mt-10">{tr("Together", "साथ")}</h2>
          <Link href="/community" className="relative flex h-[240px] items-end overflow-hidden rounded-[28px] bg-[#0c1418] text-[#f6f3ec]">
            <Image src="/images/web/community-3x1.jpg" alt="" fill sizes="(min-width: 1024px) 760px, 100vw" className="object-cover" />
            <span aria-hidden className="absolute inset-0 bg-gradient-to-b from-transparent via-[rgba(7,9,15,0.3)] to-[rgba(7,9,15,0.88)]" />
            <span className="relative p-5">
              <span className="block text-[13px] font-semibold leading-[18px] text-[#e9cd6a]">
                {tr("Every Sunday · 19:00", "हर रविवार · 19:00")}
              </span>
              <span className="mt-0.5 block font-display text-[22px] font-semibold leading-7">{tr("Sit together", "साथ बैठें")}</span>
              <span className="mt-1 block text-[15px] leading-[22px] text-[rgba(246,243,236,0.82)]">
                {tr("A live sit under one sky. Join the channel, sit, mark that you came.", "एक आकाश के नीचे साथ बैठना। चैनल से जुड़ें, बैठें, आने का निशान लगाएँ।")}
              </span>
              <span className="mt-2 inline-flex items-center gap-1 text-[15px] font-semibold text-[#e9cd6a]">
                {tr("See this week’s sit", "इस हफ़्ते की बैठक देखें")}
                <Icon name="chevronRight" size={16} />
              </span>
            </span>
          </Link>
        </div>

        <aside className="flex flex-col gap-5" aria-label={tr("This week", "यह सप्ताह")}>
          <div className="card p-5">
            <h2 className="t-section">{tr("This week", "यह सप्ताह")}</h2>
            <ol className="mt-3 flex justify-between" aria-label={tr(`${week.filter(Boolean).length} days with a sit`, `${week.filter(Boolean).length} दिन बैठक हुई`)}>
              {week.map((on, i) => (
                <li key={i} className="flex flex-col items-center gap-1.5">
                  <span
                    className={`h-7 w-7 rounded-full ${on ? "bg-[var(--teal-tint)] shadow-[inset_0_0_0_1.5px_var(--teal-glow)]" : "shadow-[inset_0_0_0_1px_var(--line)]"}`}
                  />
                  <span className="text-[13px] leading-[18px] text-[var(--text-muted)]">
                    {(lang === "hi" ? ["सो", "मं", "बु", "गु", "शु", "श", "र"] : ["M", "T", "W", "T", "F", "S", "S"])[i]}
                  </span>
                </li>
              ))}
            </ol>
            <p className="t-caption mt-3">
              {week.some(Boolean)
                ? tr(
                    `${week.filter(Boolean).length} quiet ${week.filter(Boolean).length === 1 ? "day" : "days"}. A missed day never resets anything.`,
                    `${week.filter(Boolean).length} शांत दिन। एक दिन छूटने से कुछ भी शून्य नहीं होता।`
                  )
                : tr("Sit once and the first day lights. A missed day never resets anything.", "एक बार बैठें, पहला दिन जल उठेगा। एक दिन छूटने से कुछ भी शून्य नहीं होता।")}
            </p>
            <Link href="/account/progress" className="link-brass mt-3 inline-flex items-center gap-1 text-[15px]">
              {tr("Your practice record", "आपका अभ्यास रिकॉर्ड")}
              <Icon name="chevronRight" size={16} />
            </Link>
          </div>
          {votd ? (
            <div className="card p-5">
              <h2 className="t-section">{tr("Today’s verse", "आज का श्लोक")}</h2>
              <p lang="sa" className="mt-2 font-devanagari text-[17px] leading-[30px] text-[var(--text)]">
                {splitFirstLine(votd.sloka.sanskrit_devanagari)}
              </p>
              <p className="t-body2 mt-2 text-[var(--text-soft)]">
                {lang === "hi" ? votd.sloka.hindi_translation : votd.sloka.english_translation}
              </p>
              <Link href={`/sloka/${votd.id}`} className="link-brass mt-3 inline-flex items-center gap-1 text-[15px]">
                {tr(`Gita ${votd.ref} · read it`, `गीता ${votd.ref} · पढ़ें`)}
                <Icon name="chevronRight" size={16} />
              </Link>
            </div>
          ) : null}
        </aside>
      </div>

      <h2 className="t-section-lg mb-4 mt-14">{title}</h2>
      <p className="t-body2 mb-2 max-w-2xl text-[var(--text-soft)]">{intro}</p>
      <p className="t-caption mb-8">
        {t("medTodayLine")
          .replace("{min}", String(tally.dayMinutes))
          .replace("{sits}", String(tally.daySits))
          .replace("{life}", String(tally.lifetimeMinutes))}
        {progress?.streak && progress.streak.current > 0 ? ` · ${fill(t("medStreak"), { n: progress.streak.current })}` : ""}
      </p>

      <section className="mb-12">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="eyebrow text-[var(--brass)]">{t("medNearYou")}</p>
            <h2 className="mt-2 font-display text-2xl text-[var(--text)]">
              {t("medPathTitle")}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setShowAll((v) => !v)}
            className="text-sm text-[var(--brass-soft)] underline-offset-2 hover:underline"
          >
            {showAll ? t("medHideAllDays") : t("medShowAllDays")}
          </button>
        </div>

        <div className="med-hub__days">
          {(showAll ? program.days : windowDays).map((day) => {
            const done = completed.has(day.day_number);
            const unlocked = isDayUnlocked(
              day.day_number,
              progress?.completedDays ?? [],
              program.days_count
            );
            const current = day.day_number === continueDay;
            const dayTitle = lang === "hi" ? day.title_hi : day.title_en;
            const className = `med-hub__day ${done ? "is-done" : ""} ${
              current ? "is-current" : ""
            } ${!unlocked ? "is-locked" : ""}`;

            if (!unlocked) {
              return (
                <div key={day.id} className={className} aria-disabled>
                  <p className="text-[11px] tracking-[0.16em] text-[var(--text-muted)]">
                    Day {day.day_number}
                  </p>
                  <p className="mt-2 font-display text-lg text-[var(--text-muted)]">
                    {dayTitle}
                  </p>
                  <p className="mt-3 text-xs text-[var(--text-muted)]">
                    {t("medDayLocked")}
                  </p>
                </div>
              );
            }

            return (
              <Link
                key={day.id}
                href={`/meditation/${day.day_number}`}
                className={className}
              >
                <p className="text-[11px] tracking-[0.16em] text-[var(--brass-soft)]">
                  Day {day.day_number} · {day.duration_minutes} min
                </p>
                <p className="mt-2 font-display text-lg text-[var(--text)]">
                  {dayTitle}
                </p>
                <p className="mt-3 text-xs text-[var(--text-muted)]">
                  {done
                    ? t("medDayComplete")
                    : current
                      ? t("medDayAvailable")
                      : t("medDayAvailable")}
                </p>
              </Link>
            );
          })}
        </div>

      </section>

      <p className="mt-10 text-sm text-[var(--text-muted)]">
        <Link
          href="/support"
          className="text-[var(--brass-soft)] underline-offset-2 hover:underline"
        >
          {t("medBridgeSupport")}
        </Link>
        {" · "}
        <Link
          href="/paths"
          className="text-[var(--brass-soft)] underline-offset-2 hover:underline"
        >
          {t("medBridgePaths")}
        </Link>
      </p>
    </div>
  );
}
