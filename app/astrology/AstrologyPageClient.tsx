"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useState } from "react";
import BirthForm from "@/components/astrology/BirthForm";
import ChartHub from "@/components/astrology/ChartHub";
import { useAuth } from "@/components/AuthProvider";
import { useLanguage } from "@/components/LanguageProvider";
import { Icon, type IconName } from "@/components/Icon";
import { SkyCard, useDay } from "@/components/home/HomeV3";
import { rahuKaal } from "@/lib/panchang-city";
import type { ChartPayload } from "@/lib/astrology/types";

const useIsomorphicLayoutEffect =
  typeof window === "undefined" ? useEffect : useLayoutEffect;

const SESSION_KEY = "mindkshetra-astro-incognito";
const PENDING_SAVE_KEY = "mindkshetra-astro-pending-save";
const RETURN_TO_KEY = "mindkshetra-return-to";

/**
 * sessionStorage shape. The field stays `sessionId` deliberately: renaming it
 * would invalidate every live incognito chart on deploy for zero benefit. The
 * WIRE field is `chartSessionId` (see lib/astrology/incognito.ts).
 */
type StoredSession = {
  sessionId: string;
  birth?: ChartPayload["birth"];
};

type PendingSave = {
  name: string;
  relationship: string;
  dob: string;
  tob: string | null;
  tobUnknown: boolean;
  tobPrecision?: "exact" | "approx" | "unknown";
  tobWindowMinutes?: number | null;
  gender: string | null;
  placeLabel: string;
  lat: number;
  lng: number;
  ianaTz: string;
};

function readStoredSession(): StoredSession | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    if (!raw.startsWith("{")) return { sessionId: raw };
    return JSON.parse(raw) as StoredSession;
  } catch {
    return null;
  }
}

function writeStoredSession(sessionId: string, birth: ChartPayload["birth"]) {
  sessionStorage.setItem(
    SESSION_KEY,
    JSON.stringify({ sessionId, birth } satisfies StoredSession)
  );
}

export default function AstrologyLanding() {
  const { t, lang } = useLanguage();
  const { user } = useAuth();
  const router = useRouter();
  const signedIn = Boolean(user && !user.is_anonymous);
  const [chartSessionId, setChartSessionId] = useState<string | null>(null);
  const [chart, setChart] = useState<ChartPayload | null>(null);
  // Starts false so the server renders the landing (headline, form, privacy
  // copy) instead of a bare "Loading…" — that was all a crawler ever saw of
  // /astrology. A same-tab return with a stored chart flips it on before the
  // first client paint (layout effect), then restores the chart.
  const [restoring, setRestoring] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [saveBusy, setSaveBusy] = useState(false);

  useIsomorphicLayoutEffect(() => {
    const existing = readStoredSession();
    if (!existing?.sessionId) return;
    setRestoring(true);
    fetch("/api/astrology/compute", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chartSessionId: existing.sessionId,
        ...(existing.birth ? { birth: existing.birth } : {}),
      }),
    })
      .then(async (res) => {
        if (!res.ok) {
          // Legacy entries without `birth` cannot rehydrate; the server says so
          // via `recoverable`. Either way the chart is gone — say it, don't
          // just blank the page.
          sessionStorage.removeItem(SESSION_KEY);
          setNotice(t("astroSessionExpiredNotice"));
          return;
        }
        const data = await res.json();
        // Accept either name while the previous server build may still be live.
        const id = data.chartSessionId ?? data.sessionId;
        setChartSessionId(id);
        setChart(data.chart);
        if (data.chart?.birth) {
          writeStoredSession(id, data.chart.birth);
        }
      })
      .catch(() => {
        sessionStorage.removeItem(SESSION_KEY);
        setNotice(t("astroSessionExpiredNotice"));
      })
      .finally(() => setRestoring(false));
    // t is stable enough for a mount-only effect; re-running on language
    // switch would re-POST the chart for no reason.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!signedIn) return;
    let pending: PendingSave | null = null;
    try {
      const raw = sessionStorage.getItem(PENDING_SAVE_KEY);
      if (!raw) return;
      pending = JSON.parse(raw) as PendingSave;
    } catch {
      sessionStorage.removeItem(PENDING_SAVE_KEY);
      return;
    }
    if (!pending?.dob) return;

    let cancelled = false;
    setSaveBusy(true);
    fetch("/api/astrology/members", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(pending),
    })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Save failed");
        sessionStorage.removeItem(PENDING_SAVE_KEY);
        sessionStorage.removeItem(SESSION_KEY);
        if (!cancelled) {
          router.push(`/astrology/members/${data.member.id}`);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Save failed");
          setSaveBusy(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [signedIn, router]);

  function clearSession() {
    sessionStorage.removeItem(SESSION_KEY);
    setChartSessionId(null);
    setChart(null);
    setError(null);
  }

  async function postMemberSave(payload: PendingSave) {
    const res = await fetch("/api/astrology/members", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Save failed");
    sessionStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(PENDING_SAVE_KEY);
    router.push(`/astrology/members/${data.member.id}`);
  }

  async function saveAsMember() {
    if (!chart) return;
    const payload: PendingSave = {
      name: chart.birth.name?.trim() || t("astroGuestChart"),
      relationship: "self",
      dob: chart.birth.dob,
      tob: chart.birth.tob,
      tobUnknown: chart.tobUnknown,
      tobPrecision: chart.birth.tobPrecision,
      tobWindowMinutes: chart.birth.tobWindowMinutes ?? null,
      gender: chart.birth.gender || null,
      placeLabel: chart.birth.placeLabel,
      lat: chart.birth.lat,
      lng: chart.birth.lng,
      ianaTz: chart.birth.ianaTz,
    };
    if (!signedIn) {
      sessionStorage.setItem(PENDING_SAVE_KEY, JSON.stringify(payload));
      sessionStorage.setItem(RETURN_TO_KEY, "/astrology");
      router.push("/account?intent=save-chart");
      return;
    }
    setSaveBusy(true);
    setError(null);
    try {
      await postMemberSave(payload);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaveBusy(false);
    }
  }

  const { day, city } = useDay();
  const rahu = day
    ? rahuKaal(day.sunrise, day.sunset, new Date(`${day.date}T12:00:00Z`).getUTCDay())
    : null;

  if (restoring) {
    return (
      <p className="py-28 text-center text-sm tracking-[0.18em] text-[var(--text-muted)]">
        {t("loading")}
      </p>
    );
  }

  if (chart && chartSessionId) {
    return (
      <div className="animate-fade py-6 sm:py-10">
        <div className="mx-auto mb-6 flex max-w-3xl flex-wrap items-center justify-between gap-3 lg:max-w-none">
          {error ? (
            <p className="text-sm text-red-400" role="alert">
              {error}
            </p>
          ) : (
            <span className="eyebrow text-[var(--brass)]">
              {t("astroEyebrow")}
            </span>
          )}
          <button
            type="button"
            onClick={clearSession}
            className="text-sm text-[var(--text-muted)] underline-offset-4 transition hover:text-[var(--brass-soft)] hover:underline"
          >
            {t("astroNewChart")}
          </button>
        </div>
        <ChartHub
          chart={chart}
          title={chart.birth.name || t("astroGuestChart")}
          subtitle={`${chart.birth.dob} · ${chart.birth.placeLabel}`}
          incognito
          chartSessionId={chartSessionId}
          showGuidedPath
          onSaveAsMember={saveAsMember}
          saveBusy={saveBusy}
          onAsOfDateChange={async (asOfDate) => {
            const res = await fetch("/api/astrology/compute", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                chartSessionId,
                birth: chart.birth,
                asOfDate,
              }),
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || "Failed");
            setChart(data.chart);
            return data.chart;
          }}
          onRequestPredictions={async (force) => {
            const res = await fetch("/api/astrology/predictions", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                chartSessionId,
                language: lang,
                force,
                birth: chart.birth,
              }),
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || "Failed");
            setChart(data.chart);
            return data.chart;
          }}
        />
      </div>
    );
  }

  const tr = (en: string, h: string) => (lang === "hi" ? h : en);
  const tools: { href: string; icon: IconName; en: string; hi: string; subEn: string; subHi: string }[] = [
    { href: "/panchang", icon: "calendar", en: "Panchang", hi: "पंचांग", subEn: "Tithi, nakshatra, times of day", subHi: "तिथि, नक्षत्र, दिन के समय" },
    { href: "/astrology/muhurat", icon: "clock", en: "Muhurat", hi: "मुहूर्त", subEn: "Good and difficult windows today", subHi: "आज के शुभ और कठिन समय" },
    { href: "/astrology/transits", icon: "moonStar", en: "Transits", hi: "गोचर", subEn: "Where the planets are now", subHi: "ग्रह अभी कहाँ हैं" },
    { href: "/astrology/horoscope", icon: "moon", en: "Daily horoscope", hi: "दैनिक राशिफल", subEn: "By Moon sign, for everyone", subHi: "चंद्र राशि से, सबके लिए" },
    { href: "/astrology/milan", icon: "people", en: "Kundli Milan", hi: "कुंडली मिलान", subEn: "A gentle count between two charts", subHi: "दो कुंडलियों के बीच एक सौम्य गणना" },
  ];

  /* Design v3 (Jyotish board): the cast form is the one next step; the
     everyday tools and today's sky sit beside it. */
  return (
    <div className="pb-16 pt-6 lg:pt-10">
      <h1 className="t-page">{tr("Jyotish", "ज्योतिष")}</h1>

      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-16">
        <div className="min-w-0 space-y-3">
          <Link href="/panchang" className="group flex items-center gap-3.5 rounded-[20px] bg-[var(--field)] px-4 py-3 shadow-[inset_0_0_0_1px_var(--card-edge)] transition hover:bg-[var(--surface-hover)]">
            <span className="icon-tile">
              <Icon name="moon" size={20} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="t-body block">
                {day ? `${day.tithi} · ${day.nakshatra}` : tr("Today’s panchang", "आज का पंचांग")}
              </span>
              <span className="t-caption block">
                {tr("Rahu kaal", "राहु काल")} {rahu ?? "—"} · {lang === "hi" ? city.nameHi ?? city.name : city.name}
              </span>
            </span>
            <Icon name="chevronRight" size={20} color="var(--text-muted)" />
          </Link>

          <section id="cast" className="card-lamp card scroll-mt-24 p-5 sm:p-7">
            <h2 className="t-section-lg">{t("astroCastTitle")}</h2>
            <p className="t-body2 mt-1.5 text-[var(--text-soft)]">{t("astroCastBlurb")}</p>

            {notice ? (
              <p className="banner mt-4 text-sm" role="status">
                {notice}
              </p>
            ) : null}
            {error ? (
              <p className="mt-4 text-sm text-[var(--danger)]" role="alert">
                {error}
              </p>
            ) : null}

            <div className="mt-6">
              <BirthForm
                mode="incognito"
                compact
                submitLabel={t("astroCast")}
                onSubmit={async (values) => {
                  setError(null);
                  setNotice(null);
                  const res = await fetch("/api/astrology/compute", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      ...values,
                      gender: values.gender || null,
                    }),
                  });
                  const data = await res.json();
                  if (!res.ok) throw new Error(data.error || "Compute failed");
                  const id = data.chartSessionId ?? data.sessionId;
                  writeStoredSession(id, data.chart.birth);
                  setChartSessionId(id);
                  setChart(data.chart);
                }}
              />
            </div>
            <p className="t-caption mt-6">{t("astroEngineNote")}</p>
          </section>

          <h2 className="t-section !mt-10 mb-3.5">{tr("Charts", "कुंडलियाँ")}</h2>
          <div className="list-group">
            <Link href={signedIn ? "/astrology/members" : "/account"} className="row">
              <span className="icon-tile">
                <Icon name="user" size={20} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="t-body block">{signedIn ? tr("Saved charts", "सहेजी कुंडलियाँ") : tr("Sign in to save charts", "कुंडलियाँ सहेजने के लिए साइन इन करें")}</span>
                <span className="t-caption block">
                  {signedIn
                    ? tr("Yours and your family’s", "आपकी और परिवार की")
                    : tr("Keep a chart for yourself and the people you care for", "अपनी और अपनों की कुंडली रखें")}
                </span>
              </span>
              <Icon name="chevronRight" size={20} color="var(--text-muted)" />
            </Link>
            <a href="#cast" className="row">
              <span className="icon-tile">
                <Icon name="eyeOff" size={20} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="t-body block">{tr("Just look, without saving", "बस देखें, बिना सहेजे")}</span>
                <span className="t-caption block">{tr("Nothing is kept after this session", "इस सत्र के बाद कुछ नहीं रखा जाता")}</span>
              </span>
              <Icon name="chevronRight" size={20} color="var(--text-muted)" />
            </a>
          </div>
          <p className="t-caption !mt-5">
            {tr(
              "Informational only, never medical, legal or financial advice. Swiss Ephemeris, Lahiri ayanamsa.",
              "केवल जानकारी के लिए, कभी भी चिकित्सा, कानूनी या वित्तीय सलाह नहीं। स्विस एफ़ेमेरिस, लाहिड़ी अयनांश।"
            )}
          </p>
        </div>

        <aside className="flex flex-col gap-6">
          <div>
            <h2 className="t-section mb-3.5">{tr("Tools for everyone", "सबके लिए साधन")}</h2>
            <div className="list-group">
              {tools.map((tool) => (
                <Link key={tool.href} href={tool.href} className="row">
                  <span className="icon-tile">
                    <Icon name={tool.icon} size={20} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="t-body block">{tr(tool.en, tool.hi)}</span>
                    <span className="t-caption block">{tr(tool.subEn, tool.subHi)}</span>
                  </span>
                  <Icon name="chevronRight" size={20} color="var(--text-muted)" />
                </Link>
              ))}
            </div>
          </div>
          <SkyCard day={day} cityName={lang === "hi" ? city.nameHi ?? city.name : city.name} />
        </aside>
      </div>
    </div>
  );
}
