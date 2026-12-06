"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { cityQuery, usePanchangCity } from "@/lib/panchang-city";
import ImmersiveHero from "@/components/ImmersiveHero";
import { useLanguage, useLocalizedHref } from "@/components/LanguageProvider";
import EmptyState from "@/components/EmptyState";
import { SkeletonPanel } from "@/components/Skeleton";

type CalDay = {
  date: string;
  tithi: string;
  tithiIndex: number;
  nakshatra: string;
  vaar: string;
  isEkadashi: boolean;
  isPurnima: boolean;
  isAmavasya: boolean;
};

type Observance = {
  date: string;
  kind: string;
  label: string;
  labelHi?: string;
  festivalId?: string;
};

/** Named festivals that have a page of their own. */
const FESTIVAL_PAGES: Record<string, string> = {
  "gita-jayanti": "/gita-jayanti",
};

/** The page an observance links to: its festival's, or the Ekadashi list. */
function observancePage(o: Observance): string | undefined {
  if (o.festivalId) return FESTIVAL_PAGES[o.festivalId];
  return o.kind === "ekadashi" ? "/ekadashi" : undefined;
}

type MonthPayload = {
  month: string;
  ianaTz: string;
  days: CalDay[];
  observances: Observance[];
  lunarMonths?: Array<{ from: string; nameEn: string; nameHi: string }>;
};

function shiftMonth(ym: string, delta: number): string {
  const [y, m] = ym.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  const yy = d.getUTCFullYear();
  const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
  return `${yy}-${mm}`;
}

function currentMonthStamp(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

/** Pad to Monday-start weeks, then chunk into 7. */
function weeksFromDays(days: CalDay[]): Array<Array<CalDay | null>> {
  if (days.length === 0) return [];
  const first = new Date(`${days[0].date}T12:00:00`);
  // JS: 0=Sun … 6=Sat → Mon=0 … Sun=6
  const mondayOffset = (first.getDay() + 6) % 7;
  const cells: Array<CalDay | null> = [
    ...Array.from({ length: mondayOffset }, () => null),
    ...days,
  ];
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks: Array<Array<CalDay | null>> = [];
  for (let i = 0; i < cells.length; i += 7) {
    weeks.push(cells.slice(i, i + 7));
  }
  return weeks;
}

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export default function PanchangCalendarView() {
  const { t, lang } = useLanguage();
  const localize = useLocalizedHref();
  const { city, isDefault } = usePanchangCity();
  const [month, setMonth] = useState(currentMonthStamp);
  const [data, setData] = useState<MonthPayload | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");

  useEffect(() => {
    let cancelled = false;
    setState("loading");
    const q = cityQuery(city);
    fetch(`/api/panchang/calendar?month=${encodeURIComponent(month)}${q ? `&${q}` : ""}`)
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error())))
      .then((json: MonthPayload) => {
        if (cancelled) return;
        setData(json);
        setState("ready");
      })
      .catch(() => {
        if (!cancelled) {
          setData(null);
          setState("error");
        }
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [month, city.lat, city.lng]);

  const weeks = useMemo(
    () => (data ? weeksFromDays(data.days) : []),
    [data]
  );

  if (state === "error") {
    return (
      <div className="life-hub pb-10">
        <ImmersiveHero
          compact
          image="/images/paths/panchang-ring.jpg"
          eyebrow={t("panchangCalendarEyebrow")}
          title={t("panchangCalendarTitle")}
          intro={t("panchangCalendarIntro")}
        />
        <EmptyState
          title={t("panchangUnavailable")}
          body={t("panchangUnavailableBody")}
        />
      </div>
    );
  }

  return (
    <div className="life-hub pb-10">
      <ImmersiveHero
        compact
        image="/images/paths/panchang-ring.jpg"
        eyebrow={t("panchangCalendarEyebrow")}
        title={t("panchangCalendarTitle")}
        intro={t("panchangCalendarIntro")}
        meta={
          <div>
            <p className="font-display text-2xl text-white">{month}</p>
            {data?.month === month && data.lunarMonths?.length ? (
              <p className="mt-1 text-sm text-white/70">
                {data.lunarMonths
                  .map((m) => (lang === "hi" ? m.nameHi : m.nameEn))
                  .join(" → ")}
              </p>
            ) : null}
            <p className="mt-2 text-sm text-white/70">
              {lang === "hi" ? city.nameHi ?? city.name : city.name}
              {isDefault ? (lang === "hi" ? " · डिफ़ॉल्ट आकाश" : " · the default sky") : ""}
              {" · "}
              <Link href="/panchang/city" className="text-[var(--brass-soft)] underline-offset-4 hover:underline">
                {lang === "hi" ? "बदलें" : "Change"}
              </Link>
            </p>
          </div>
        }
        actions={
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => setMonth((m) => shiftMonth(m, -1))}
              className="inline-flex min-h-11 items-center border border-white/25 px-4 py-2 text-sm text-white/80 transition hover:border-[var(--brass)]/50 hover:text-[var(--brass-soft)]"
            >
              ← {t("panchangCalendarPrev")}
            </button>
            <button
              type="button"
              onClick={() => setMonth((m) => shiftMonth(m, 1))}
              className="inline-flex min-h-11 items-center border border-white/25 px-4 py-2 text-sm text-white/80 transition hover:border-[var(--brass)]/50 hover:text-[var(--brass-soft)]"
            >
              {t("panchangCalendarNext")} →
            </button>
          </div>
        }
      />

      <div className="max-w-3xl">

      {state === "loading" && !data ? (
        <SkeletonPanel widths={["w-40", "w-56"]} label={t("loading")} />
      ) : data ? (
        <>
          <div className="overflow-x-auto">
            <div className="grid min-w-[36rem] grid-cols-7 gap-px border border-[var(--hairline)] bg-[var(--hairline)]">
              {WEEKDAYS.map((d) => (
                <div
                  key={d}
                  className="bg-[var(--surface)] px-2 py-2 text-center text-[10px] uppercase tracking-[0.14em] text-[var(--text-muted)]"
                >
                  {d}
                </div>
              ))}
              {weeks.flatMap((week, wi) =>
                week.map((day, di) => (
                  <div
                    key={day?.date ?? `e-${wi}-${di}`}
                    className="min-h-[4.5rem] bg-[var(--surface)] px-2 py-2"
                  >
                    {day ? (
                      <>
                        <p className="text-xs tabular-nums text-[var(--text)]">
                          {day.date.slice(8)}
                        </p>
                        <p className="mt-1 text-[11px] leading-snug text-[var(--text-muted)]">
                          {day.tithi}
                        </p>
                        <p className="text-[10px] text-[var(--brass-soft)]">
                          {day.nakshatra}
                        </p>
                      </>
                    ) : null}
                  </div>
                ))
              )}
            </div>
          </div>

          {data.observances.length > 0 ? (
            <section className="mt-10 border-t border-[var(--hairline)] pt-8">
              <h2 className="font-display text-2xl text-[var(--text)]">
                {t("panchangObservances")}
              </h2>
              <ul className="mt-4 space-y-3">
                {data.observances.map((o) => (
                  <li
                    key={`${o.date}-${o.kind}-${o.label}`}
                    className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[var(--hairline)] py-2"
                  >
                    {observancePage(o) ? (
                      <Link
                        href={localize(observancePage(o)!)}
                        className="font-display text-[var(--brass-soft)] underline-offset-4 hover:underline"
                      >
                        {lang === "hi" ? o.labelHi ?? o.label : o.label} →
                      </Link>
                    ) : (
                      <span className="font-display text-[var(--text)]">
                        {lang === "hi" ? o.labelHi ?? o.label : o.label}
                      </span>
                    )}
                    <span className="text-sm tabular-nums text-[var(--text-muted)]">
                      {o.date}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </>
      ) : null}

      <p className="mt-10">
        <Link
          href="/panchang"
          className="text-sm text-[var(--brass-soft)] underline-offset-2 hover:underline"
        >
          ← {t("panchangBackToday")}
        </Link>
      </p>
      </div>
    </div>
  );
}
