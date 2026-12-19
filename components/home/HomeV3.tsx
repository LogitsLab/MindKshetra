"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { useLanguage, useLocalizedHref } from "@/components/LanguageProvider";
import { Icon } from "@/components/Icon";
import { MoonPhase, SunArc } from "@/components/home/Sky";
import JourneyTiles from "@/components/practice/JourneyTiles";
import type { FeaturedVerse } from "@/components/HomePageClient";
import { moods } from "@/lib/moods-data";
import { cityQuery, rahuKaal, usePanchangCity, wallClock } from "@/lib/panchang-city";

/**
 * Design v3, rows W1–W2.
 * "/" — the Landing, for everyone, signed in or not: Krishna in the glade
 * beside the headline, today's verse with today's sky, four ways in, dāna
 * and the app. The wordmark in the header is its tab.
 * "/today" — Today (TodayView, app/today): today's verse first, then today's
 * practice with your journeys and feelings; the day (greeting, sun, moon and
 * sky, said once) heads the rail. Sign-in lands there.
 */

export type Day = {
  date: string;
  tithi: string;
  tithiIndex?: number;
  nakshatra: string;
  vaar?: string;
  sunrise: string | null;
  sunset: string | null;
  nakshatraEndsAt?: string | null;
};

const FEELINGS: { id: string; dot: string }[] = [
  { id: "anxious", dot: "#4a8fa3" },
  { id: "hopeful", dot: "#d4a84a" },
  { id: "confused", dot: "#9a8450" },
  { id: "grateful", dot: "#2f8a6a" },
  { id: "lonely", dot: "#6b8fc9" },
];

/**
 * The time, once the page is in the browser: null while it is rendered on
 * the server and hydrated. "/" and /today are static pages rendered in UTC,
 * so a date or greeting written there disagrees with the reader's clock
 * (India is 5½ hours ahead) and React throws away the page to re-render it.
 */
function useClientNow(): Date | null {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => setNow(new Date()), []);
  return now;
}

export function useDay() {
  const { city } = usePanchangCity();
  const [day, setDay] = useState<Day | null>(null);
  useEffect(() => {
    let alive = true;
    const q = cityQuery(city);
    fetch(`/api/panchang${q ? `?${q}` : ""}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (alive && d?.tithi) setDay(d as Day);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [city]);
  return { day, city };
}

export default function HomeV3({ featured }: { featured: FeaturedVerse }) {
  return <LandingView featured={featured} />;
}

/* ------------------------------------------------------------------ Today */

export function TodayView({ featured }: { featured: FeaturedVerse }) {
  const { lang } = useLanguage();
  const localize = useLocalizedHref();
  const { user } = useAuth();
  const hi = lang === "hi";
  const tr = (en: string, h: string) => (hi ? h : en);
  const { day, city } = useDay();
  const [streak, setStreak] = useState(0);
  const [done, setDone] = useState(false);

  useEffect(() => {
    let tz: string | undefined;
    try {
      tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    } catch {
      tz = undefined;
    }
    fetch(`/api/sadhana${tz ? `?tz=${encodeURIComponent(tz)}` : ""}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d) return;
        const flow = (d.streaks ?? []).find((s: { practice?: string }) => s.practice === "flow");
        setStreak(Number(flow?.current) || 0);
        setDone(Boolean(d.doneToday?.includes?.("flow")));
      })
      .catch(() => undefined);
  }, []);

  const meta = ((user as { user_metadata?: Record<string, unknown> } | null)?.user_metadata ?? {}) as Record<string, unknown>;
  const first = String(meta.display_name || meta.full_name || "").trim().split(/\s+/)[0] || "";

  return (
    <div className="v3-page pb-[132px] pt-8 lg:pb-16">
      {/* Desktop: the verse leads on the left; the day (greeting and sky,
          once) heads the rail. Phone: the day first, then the verse. */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:grid-rows-[auto_1fr] lg:gap-x-16 lg:gap-y-6">
        <div className="lg:col-start-2 lg:row-start-1">
          <DayCard day={day} cityName={hi ? city.nameHi ?? city.name : city.name} first={first} />
        </div>

        <div className="lg:col-start-1 lg:row-span-2 lg:row-start-1">
          <h1 className="sr-only">{tr("Today", "आज")}</h1>
          <VerseCard featured={featured} />

          <div className="mb-3.5 mt-10 flex items-baseline justify-between gap-4">
            <h2 className="t-section">{tr("Today’s practice", "आज का अभ्यास")}</h2>
            <Link href="/paths" className="link-brass text-[15px]">
              {tr("All journeys", "सभी यात्राएँ")}
            </Link>
          </div>
          <JourneyTiles done={done} />
          <p className="t-caption mt-3">
            {streak > 1
              ? tr(`${streak} days in a row. Any practice counts.`, `लगातार ${streak} दिन। कोई भी अभ्यास गिना जाता है।`)
              : tr("Any practice counts. No pressure.", "कोई भी अभ्यास गिना जाता है। कोई दबाव नहीं।")}
          </p>

          <h2 className="t-section mb-3.5 mt-10">{tr("How is your mind?", "मन कैसा है?")}</h2>
          <div className="flex flex-wrap gap-x-2 gap-y-0.5" role="group" aria-label={tr("Feelings", "भावनाएँ")}>
            {FEELINGS.map((f) => {
              const m = moods.find((x) => x.id === f.id);
              if (!m) return null;
              return (
                <Link key={f.id} href={localize(`/mood/${f.id}`)} className="chip-tap">
                  <span className="chip">
                    <span className="mood-dot" style={{ background: f.dot }} />
                    {hi ? m.labelHi : m.label}
                  </span>
                </Link>
              );
            })}
            <Link href={localize("/mood")} className="chip-tap">
              <span className="chip">
                <Icon name="plus" size={16} />
                {tr("More", "और")}
              </span>
            </Link>
          </div>
        </div>

        <div className="self-start lg:col-start-2 lg:row-start-2">
          <div className="list-group">
            <Link href="/meditation" className="row">
              <span className="thumb">
                <Image src="/images/web/meditation-1x1.jpg" alt="" fill sizes="44px" className="object-cover" />
              </span>
              <span className="flex-1">
                <span className="t-body block">{tr("Forty-five days of sitting", "बैठने के पैंतालीस दिन")}</span>
                <span className="t-caption block">{tr("Continue the course", "पाठ्यक्रम जारी रखें")}</span>
              </span>
              <Icon name="chevronRight" size={18} color="var(--text-muted)" />
            </Link>
            <Link href={localize("/explore")} className="row">
              <span className="thumb">
                <Image src="/images/web/explore-1x1.jpg" alt="" fill sizes="44px" className="object-cover" />
              </span>
              <span className="flex-1">
                <span className="t-body block">{tr("Bhagavad Gita", "भगवद्गीता")}</span>
                <span className="t-caption block">{tr("18 chapters · 701 verses", "18 अध्याय · 701 श्लोक")}</span>
              </span>
              <Icon name="chevronRight" size={18} color="var(--text-muted)" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * The day, said once: the lotus at dawn with the date, the greeting, the sun's
 * arc and the moon; below it only what the painting doesn't already show.
 */
function DayCard({ day, cityName, first }: { day: Day | null; cityName: string; first: string }) {
  const { lang } = useLanguage();
  const localize = useLocalizedHref();
  const hi = lang === "hi";
  const tr = (en: string, h: string) => (hi ? h : en);
  const vaarIndex = useMemo(() => (day?.date ? new Date(`${day.date}T12:00:00Z`).getUTCDay() : new Date().getDay()), [day?.date]);
  const now = useClientNow();
  const hour = now?.getHours() ?? 0;
  const greeting = hour < 12 ? tr("Good morning", "सुप्रभात") : hour < 17 ? tr("Good afternoon", "नमस्ते") : tr("Good evening", "शुभ संध्या");
  const dateLine = now?.toLocaleDateString(hi ? "hi-IN" : "en-GB", { weekday: "long", day: "numeric", month: "long" });
  const skyLine = day ? (hi ? `${day.tithi} · चंद्र ${day.nakshatra} में` : `${day.tithi} · Moon in ${day.nakshatra}`) : tr("Today’s sky", "आज का आकाश");
  const rows: [string, string | null][] = [
    [
      tr("Nakshatra", "नक्षत्र"),
      day ? (day.nakshatraEndsAt ? `${day.nakshatra}, ${tr("until", "तक")} ${wallClock(day.nakshatraEndsAt)}` : day.nakshatra) : null,
    ],
    [tr("Rahu kaal", "राहु काल"), day ? rahuKaal(day.sunrise, day.sunset, vaarIndex) : null],
  ];
  return (
    <section className="card overflow-hidden" aria-label={tr("Today", "आज")}>
      <div className="relative bg-[var(--track)] text-[var(--on-media)]">
        <Image src="/images/web/mood-5x4.jpg" alt="" fill sizes="(min-width: 1024px) 400px, 100vw" className="object-cover" priority />
        <span
          className="absolute inset-0"
          style={{ background: "linear-gradient(180deg, rgba(7,9,15,0.12) 0%, rgba(7,9,15,0.36) 40%, rgba(7,9,15,0.88) 100%)" }}
        />
        <div className="relative flex min-h-[260px] flex-col justify-end p-[22px]">
          <p className="text-[14px] font-semibold leading-5 text-[var(--on-media-muted)]">
            {dateLine ? `${dateLine} · ${cityName}` : "\u00a0"}
          </p>
          <p className="mt-1 font-display text-[28px] font-semibold leading-[34px]">
            {now ? (first ? `${greeting}, ${first}` : greeting) : "\u00a0"}
          </p>
          <div className="mt-3">
            <SunArc
              sunriseIso={day?.sunrise ?? null}
              sunsetIso={day?.sunset ?? null}
              riseLabel={wallClock(day?.sunrise)}
              setLabel={wallClock(day?.sunset)}
            />
            <Link href={localize("/panchang")} className="flex min-h-11 items-center gap-2.5 text-[var(--on-media)] no-underline">
              <MoonPhase tithiIndex={day?.tithiIndex} />
              <span className="flex-1 text-[15px] leading-[22px]">{skyLine}</span>
              <Icon name="chevronRight" size={18} color="var(--on-media-muted)" />
            </Link>
          </div>
        </div>
      </div>
      <div className="px-[22px] pb-3 pt-1.5">
        {rows.map(([k, v], i) => (
          <div key={k} className={`flex gap-3 py-2.5 ${i ? "shadow-[inset_0_1px_0_var(--hairline)]" : ""}`}>
            <span className="t-caption flex-1 !text-[var(--text-soft)]">{k}</span>
            <span className="text-right text-[15px] font-semibold leading-[22px] text-[var(--text)]">{v ?? "—"}</span>
          </div>
        ))}
        <Link href={localize("/panchang")} className="link-brass inline-flex min-h-11 items-center gap-1.5 text-[14px] no-underline">
          {tr("Open Panchang", "पंचांग खोलें")}
          <Icon name="chevronRight" size={16} />
        </Link>
      </div>
    </section>
  );
}

/** Today's verse on its own: Sanskrit, the meaning, and why this one today. */
function VerseCard({ featured }: { featured: FeaturedVerse }) {
  const { lang } = useLanguage();
  const localize = useLocalizedHref();
  const hi = lang === "hi";
  const tr = (en: string, h: string) => (hi ? h : en);
  return (
    <section className="card-lamp p-[22px] pt-3" aria-label={tr("Today’s verse", "आज का श्लोक")}>
      <div className="flex items-center gap-1">
        <h2 className="t-label flex-1 !font-body !text-[13px] text-[var(--brass-soft)]">{tr("Today’s verse", "आज का श्लोक")}</h2>
        <Link
          href={localize(`/sloka/${featured.id}`)}
          aria-label={tr("Listen to the verse", "श्लोक सुनें")}
          className="inline-flex h-11 w-11 items-center justify-center rounded-full text-[var(--text-soft)] hover:bg-[var(--surface-hover)]"
        >
          <Icon name="play" size={20} />
        </Link>
        <Link
          href={localize("/verse-of-the-day")}
          aria-label={tr("Share verse", "श्लोक साझा करें")}
          className="inline-flex h-11 w-11 items-center justify-center rounded-full text-[var(--text-soft)] hover:bg-[var(--surface-hover)]"
        >
          <Icon name="share" size={20} />
        </Link>
      </div>
      <Link href={localize(`/sloka/${featured.id}`)} className="block text-center no-underline">
        <p lang="sa" className="t-sanskrit mt-1.5 text-[var(--text)]">
          {featured.sanskritLines.map((l, i) => (
            <span key={i} className="block">
              {l}
            </span>
          ))}
        </p>
        <p className={`mt-3.5 text-[17px] text-[var(--text-soft)] ${hi ? "font-devanagari leading-[30px]" : "font-display leading-[27px]"}`}>
          {hi ? featured.hindi : featured.english}
        </p>
      </Link>
      <Link href={localize("/verse-of-the-day")} className="mt-3.5 flex min-h-11 items-center justify-center gap-1.5 text-[13px] font-semibold text-[var(--brass-soft)] no-underline">
        {tr("Gita", "गीता")} {featured.ref} · {tr("why this verse today", "आज यही श्लोक क्यों")}
        <Icon name="chevronRight" size={14} />
      </Link>
    </section>
  );
}

export function SkyCard({ day, cityName }: { day: Day | null; cityName: string }) {
  const { lang } = useLanguage();
  const localize = useLocalizedHref();
  const hi = lang === "hi";
  const tr = (en: string, h: string) => (hi ? h : en);
  const vaarIndex = useMemo(() => (day?.date ? new Date(`${day.date}T12:00:00Z`).getUTCDay() : new Date().getDay()), [day?.date]);
  const rows: [string, string | null][] = [
    [tr("Tithi", "तिथि"), day?.tithi ?? null],
    [
      tr("Nakshatra", "नक्षत्र"),
      day ? (day.nakshatraEndsAt ? `${day.nakshatra}, ${tr("until", "तक")} ${wallClock(day.nakshatraEndsAt)}` : day.nakshatra) : null,
    ],
    [tr("Sunrise · sunset", "सूर्योदय · सूर्यास्त"), day ? `${wallClock(day.sunrise) ?? "—"} · ${wallClock(day.sunset) ?? "—"}` : null],
    [tr("Rahu kaal", "राहु काल"), day ? rahuKaal(day.sunrise, day.sunset, vaarIndex) : null],
  ];
  const dateLabel = useClientNow()?.toLocaleDateString(hi ? "hi-IN" : "en-GB", { weekday: "long", day: "numeric", month: "long" });
  return (
    <section className="card p-[22px]">
      <h2 className="t-section mb-3">{tr("Today’s sky", "आज का आकाश")}</h2>
      <p className="t-caption mb-1.5">{dateLabel ? `${dateLabel} · ${cityName}` : "\u00a0"}</p>
      {rows.map(([k, v], i) => (
        <div key={k} className={`flex gap-3 py-2.5 ${i ? "shadow-[inset_0_1px_0_var(--hairline)]" : ""}`}>
          <span className="t-caption flex-1 !text-[var(--text-soft)]">{k}</span>
          <span className="text-right text-[15px] font-semibold leading-[22px] text-[var(--text)]">{v ?? "—"}</span>
        </div>
      ))}
      <div className="mt-1.5">
        <Link href={localize("/panchang")} className="link-brass inline-flex min-h-11 items-center gap-1.5 text-[14px] no-underline">
          {tr("Open Panchang", "पंचांग खोलें")}
          <Icon name="chevronRight" size={16} />
        </Link>
      </div>
    </section>
  );
}

/* ---------------------------------------------------------------- Landing */

function LandingView({ featured }: { featured: FeaturedVerse }) {
  const { lang } = useLanguage();
  const localize = useLocalizedHref();
  const { user, loading } = useAuth();
  const hi = lang === "hi";
  const tr = (en: string, h: string) => (hi ? h : en);
  const signedIn = Boolean(user && !(user as { is_anonymous?: boolean }).is_anonymous);
  const { day, city } = useDay();
  const today = useClientNow()?.toLocaleDateString(hi ? "hi-IN" : "en-GB", { weekday: "long", day: "numeric", month: "long" });
  const ways = [
    { href: localize("/explore"), img: "/images/web/explore-1x1.jpg", title: tr("The Gita", "गीता"), body: tr("701 verses in Sanskrit, Hindi and English, with words, meaning and commentary.", "संस्कृत, हिंदी और अंग्रेज़ी में 701 श्लोक, शब्दार्थ, अर्थ और टीका के साथ।") },
    { href: "/madhav", img: "/images/web/madhav-1x1.jpg", title: tr("Madhav", "माधव"), body: tr("Ask anything. Every answer names the verses it draws on.", "कुछ भी पूछें। हर उत्तर उन श्लोकों का नाम बताता है जिनसे वह आता है।") },
    { href: "/meditation", img: "/images/web/meditation-1x1.jpg", title: tr("Practice", "अभ्यास"), body: tr("Five quiet minutes a day: sit, breathe, count a mala.", "रोज़ पाँच शांत मिनट: बैठें, साँस लें, माला जपें।") },
    { href: "/astrology", img: "/images/web/astrology-1x1.jpg", title: tr("Jyotish", "ज्योतिष"), body: tr("Your chart on Swiss Ephemeris, read gently and tied back to the Gita.", "स्विस एफ़ेमेरिस पर आपकी कुंडली, नरमी से पढ़ी गई और गीता से जोड़ी गई।") },
  ];
  return (
    <div className="pb-[132px] lg:pb-0">
      {/* Hero: Krishna and the deer right of the headline (21:9); on a phone
          the 9:16 copy with Krishna above the words. */}
      <section className="landing-hero page-hero-full relative overflow-hidden bg-[var(--track)] text-[var(--on-media)]">
        <picture>
          <source media="(min-width: 1024px)" srcSet="/images/web/krishna-glade-21x9.jpg" />
          <img src="/images/web/krishna-glade-9x16.jpg" alt="" className="absolute inset-0 h-full w-full object-cover object-top lg:object-center" />
        </picture>
        <span className="landing-veil absolute inset-0" />
        <div className="relative mx-auto flex min-h-[620px] w-[calc(100%-40px)] flex-col justify-end pb-12 pt-[300px] lg:w-[min(1200px,calc(100%-48px))] lg:justify-center lg:pb-0 lg:pt-0">
          <div className="max-w-[560px]">
            <Image src="/brand/mark.png" alt="" width={64} height={47} className="h-[47px] w-16" priority />
            <h1 className="mt-[18px] font-display text-[36px] font-semibold leading-[44px] lg:text-[56px] lg:leading-[64px]">
              {tr("Clarity from the Gita, for the battlefield of the mind.", "गीता से स्पष्टता, मन के कुरुक्षेत्र के लिए।")}
            </h1>
            <p className="mt-4 text-[17px] leading-[27px] text-[var(--on-media-muted)] lg:text-[19px] lg:leading-[29px]">
              {tr(
                "A free Bhagavad Gita companion in English and Hindi: one verse and one small practice each day, Madhav to ask, and Jyotish read with care.",
                "अंग्रेज़ी और हिंदी में एक निःशुल्क भगवद्गीता साथी: रोज़ एक श्लोक और एक छोटा अभ्यास, पूछने के लिए माधव, और ध्यान से पढ़ा गया ज्योतिष।"
              )}
            </p>
            <div className="mt-[26px] flex flex-wrap items-center gap-3.5">
              <Link href={localize("/verse-of-the-day")} className="btn btn-primary">
                {tr("Read today’s verse", "आज का श्लोक पढ़ें")}
              </Link>
              {/* Signed in, the way on is your Today; otherwise, signing in.
                  Hidden until the session is known, so neither flashes. */}
              <Link
                href={signedIn ? "/today" : "/account"}
                className={`inline-flex min-h-11 items-center gap-1.5 text-[14px] font-semibold text-[var(--on-painting-brass)] no-underline${loading ? " invisible" : ""}`}
              >
                {signedIn ? tr("Go to Today", "आज के पेज पर जाएँ") : tr("Sign in or create an account", "साइन इन करें या खाता बनाएँ")}
                <Icon name="chevronRight" size={16} />
              </Link>
            </div>
          </div>
        </div>
      </section>

      <div className="v3-page pt-14">
        <section>
          <h2 className="t-section-lg mb-[18px]">{tr("Today’s verse", "आज का श्लोक")}</h2>
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:gap-16">
            <div className="card-lamp p-7">
              <p className="t-label !text-[var(--brass-soft)]">
                {tr("Today’s verse", "आज का श्लोक")}
                {today ? ` · ${today}` : null}
              </p>
              <Link href={localize(`/sloka/${featured.id}`)} className="mt-3.5 block no-underline">
                <p lang="sa" className="t-sanskrit text-[var(--text)] lg:t-sanskrit-hero">
                  {featured.sanskritLines.map((l, i) => (
                    <span key={i} className="block">
                      {l}
                    </span>
                  ))}
                </p>
                <p className={`mt-3.5 text-[18px] text-[var(--text-soft)] ${hi ? "font-devanagari leading-[32px]" : "font-display leading-7"}`}>
                  {hi ? featured.hindi : featured.english}
                </p>
                <p className="t-label mt-3 !text-[var(--brass-soft)]">
                  {tr("Gita", "गीता")} {featured.ref}
                </p>
              </Link>
              {featured.nakshatra ? (
                <div className="mt-4 pt-3.5 shadow-[inset_0_1px_0_var(--hairline)]">
                  <p className="t-body2">
                    {tr(
                      `Why this verse today: the Moon is in ${featured.nakshatra}.`,
                      `आज यही श्लोक क्यों: चंद्रमा ${featured.nakshatra} में है।`
                    )}
                  </p>
                </div>
              ) : null}
            </div>
            <SkyCard day={day} cityName={hi ? city.nameHi ?? city.name : city.name} />
          </div>
        </section>

        <section className="v3-band mt-14">
          <h2 className="t-section-lg mb-[18px]">{tr("Four ways in", "चार रास्ते")}</h2>
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {ways.map((w) => (
              <Link
                key={w.href}
                href={w.href}
                aria-label={w.title}
                className="relative flex h-[300px] items-end overflow-hidden rounded-[24px] bg-[var(--track)] text-[var(--on-media)] no-underline"
              >
                <Image src={w.img} alt="" fill sizes="(min-width:1024px) 280px, 100vw" className="object-cover" />
                <span
                  className="absolute inset-0"
                  style={{ background: "linear-gradient(180deg, rgba(7,9,15,0.10) 0%, rgba(7,9,15,0.28) 40%, rgba(7,9,15,0.86) 100%)" }}
                />
                <span className="relative p-5">
                  <span className="block font-display text-[24px] font-semibold leading-[30px]">{w.title}</span>
                  <span className="mt-1.5 block text-[15px] leading-[22px] text-[var(--on-media-muted)]">{w.body}</span>
                </span>
              </Link>
            ))}
          </div>
        </section>

        <div className="card mt-14 flex flex-col gap-5 p-7 lg:flex-row lg:items-center">
          <div className="flex-1">
            <h3 className="t-section">{tr("Free, without ads or paywalls. Always.", "निःशुल्क, बिना विज्ञापन या पेवॉल के। हमेशा।")}</h3>
            <p className="t-body2 mt-2">
              {tr(
                "MindKshetra is a nonprofit, funded by dāna. Nothing is behind a paywall, and no advertiser ever tracks you. The code is open source under AGPL-3.0.",
                "MindKshetra एक गैर-लाभकारी है, दान से चलता है। कुछ भी पेवॉल के पीछे नहीं, और कोई विज्ञापनदाता आपको ट्रैक नहीं करता। कोड AGPL-3.0 के अंतर्गत ओपन सोर्स है।"
              )}
            </p>
          </div>
          <div className="flex gap-5">
            <Link href="/support" className="link-brass inline-flex min-h-11 items-center gap-1.5 text-[14px] no-underline">
              {tr("Give dāna", "दान दें")}
              <Icon name="chevronRight" size={16} />
            </Link>
            <a
              href="https://github.com/LogitsLab/MindKshetra"
              target="_blank"
              rel="noopener noreferrer"
              className="link-brass inline-flex min-h-11 items-center gap-1.5 text-[14px] no-underline"
            >
              {tr("Read the code", "कोड पढ़ें")}
              <Icon name="external" size={16} />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
