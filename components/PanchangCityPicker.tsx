"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/Icon";
import { useLanguage } from "@/components/LanguageProvider";
import {
  DEFAULT_PANCHANG_CITY,
  usePanchangCity,
  type PanchangCity,
} from "@/lib/panchang-city";

const SHORT_LIST: PanchangCity[] = [
  DEFAULT_PANCHANG_CITY,
  { name: "Mumbai", nameHi: "मुंबई", lat: 19.076, lng: 72.8777, tz: "Asia/Kolkata" },
  { name: "Bengaluru", nameHi: "बेंगलुरु", lat: 12.9716, lng: 77.5946, tz: "Asia/Kolkata" },
  { name: "Jaipur", nameHi: "जयपुर", lat: 26.9124, lng: 75.7873, tz: "Asia/Kolkata" },
  { name: "Kolkata", nameHi: "कोलकाता", lat: 22.5726, lng: 88.3639, tz: "Asia/Kolkata" },
  { name: "Chennai", nameHi: "चेन्नई", lat: 13.0827, lng: 80.2707, tz: "Asia/Kolkata" },
  { name: "Varanasi", nameHi: "वाराणसी", lat: 25.3176, lng: 82.9739, tz: "Asia/Kolkata" },
];

type GeocodeHit = { label: string; lat: number; lng: number; ianaTz: string };

/** Great-circle distance in km. */
function kmBetween(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const rad = Math.PI / 180;
  const dLat = (bLat - aLat) * rad;
  const dLng = (bLng - aLng) * rad;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(aLat * rad) * Math.cos(bLat * rad) * Math.sin(dLng / 2) ** 2;
  return 12_742 * Math.asin(Math.sqrt(h));
}

/**
 * A city from the browser's position, rounded to 0.1° (about 11 km, finer
 * than a minute of sunrise). Named after a listed city within 40 km, else
 * "Your location". Nothing but the rounded point is kept, in this browser.
 */
function cityFromPosition(lat: number, lng: number): PanchangCity {
  const round = (n: number) => Math.round(n * 10) / 10;
  const point = { lat: round(lat), lng: round(lng) };
  const near = SHORT_LIST.map((c) => ({ c, km: kmBetween(point.lat, point.lng, c.lat, c.lng) }))
    .sort((a, b) => a.km - b.km)[0];
  let tz: string | undefined;
  try {
    tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    tz = undefined;
  }
  return near && near.km <= 40
    ? { ...near.c, lat: point.lat, lng: point.lng }
    : { name: "Your location", nameHi: "आपका स्थान", ...point, tz };
}

/**
 * Panchang city (design v3). Sunrise, the end of each tithi and Rahu kaal
 * depend on where you are; New Delhi is used until a city is chosen. Only the
 * city name and its coordinates are kept, in this browser.
 */
export default function PanchangCityPicker() {
  const router = useRouter();
  const { lang } = useLanguage();
  const tr = (en: string, hi: string) => (lang === "hi" ? hi : en);
  const { city, choose } = usePanchangCity();
  const [q, setQ] = useState("");
  const [results, setResults] = useState<PanchangCity[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const [locateError, setLocateError] = useState<string | null>(null);
  const reqId = useRef(0);
  // Known only in the browser; the server render shows no button, so the
  // first client render matches it and the button appears after mount.
  const [canLocate, setCanLocate] = useState(false);
  useEffect(() => setCanLocate("geolocation" in navigator), []);

  useEffect(() => {
    const term = q.trim();
    // Every keystroke invalidates the search before it, including clearing
    // the field, so a late reply can't refill an empty list.
    const id = ++reqId.current;
    if (term.length < 2) {
      setResults([]);
      setError(null);
      setBusy(false);
      return;
    }
    const timer = setTimeout(() => {
      setBusy(true);
      fetch("/api/astrology/geocode", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: term }),
      })
        .then((res) => (res.ok ? res.json() : Promise.reject(new Error())))
        .then((data: { results?: GeocodeHit[] }) => {
          if (id !== reqId.current) return;
          setResults(
            (data.results ?? []).slice(0, 8).map((x) => ({
              name: x.label,
              lat: x.lat,
              lng: x.lng,
              tz: x.ianaTz,
            }))
          );
          setError(null);
        })
        .catch(() => {
          if (id === reqId.current) {
            setError(
              lang === "hi"
                ? "अभी खोज नहीं हो पाई। सूची से कोई शहर चुनें।"
                : "Couldn’t search right now. Try a city from the list."
            );
          }
        })
        .finally(() => {
          if (id === reqId.current) setBusy(false);
        });
    }, 350);
    return () => clearTimeout(timer);
  }, [q, lang]);

  const isCurrent = (c: PanchangCity) =>
    Math.abs(c.lat - city.lat) < 1e-3 && Math.abs(c.lng - city.lng) < 1e-3;

  const pick = (c: PanchangCity) => {
    choose(c);
    router.push("/panchang");
  };

  const locate = () => {
    if (!canLocate || locating) return;
    setLocating(true);
    setLocateError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        pick(cityFromPosition(pos.coords.latitude, pos.coords.longitude));
      },
      (err) => {
        setLocating(false);
        setLocateError(
          err.code === err.PERMISSION_DENIED
            ? tr(
                "Location is off for this site. Allow it in your browser, or choose a city below.",
                "इस साइट के लिए स्थान बंद है। ब्राउज़र में अनुमति दें, या नीचे से शहर चुनें।"
              )
            : tr(
                "Couldn’t find where you are. Choose a city below.",
                "आपका स्थान नहीं मिल सका। नीचे से शहर चुनें।"
              )
        );
      },
      { enableHighAccuracy: false, timeout: 15_000, maximumAge: 600_000 }
    );
  };

  const row = (c: PanchangCity, sub?: string) => (
    <button
      key={`${c.lat},${c.lng},${c.name}`}
      type="button"
      role="radio"
      aria-checked={isCurrent(c)}
      onClick={() => pick(c)}
      className="row w-full text-left"
    >
      <span className="icon-tile">
        <Icon name="pin" size={20} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="t-body block">{lang === "hi" ? c.nameHi ?? c.name : c.name}</span>
        {sub ? <span className="t-caption block">{sub}</span> : null}
      </span>
      {isCurrent(c) ? <Icon name="check" size={20} color="var(--brass-soft)" /> : null}
    </button>
  );

  return (
    <div className="mx-auto w-full max-w-[640px] px-5 pb-16 pt-6 sm:pt-10">
      <Link href="/panchang" className="btn-text btn -ml-2 inline-flex items-center gap-1">
        <Icon name="chevronLeft" size={18} />
        {tr("Panchang", "पंचांग")}
      </Link>
      <h1 className="t-page mt-4">{tr("Panchang city", "पंचांग शहर")}</h1>
      <p className="t-body2 mt-3 text-[var(--text-soft)]">
        {tr(
          "Sunrise, the end of each tithi and Rahu kaal depend on where you are. Choose your city; New Delhi is used until you do.",
          "सूर्योदय, हर तिथि का अंत और राहु काल इस पर निर्भर करते हैं कि आप कहाँ हैं। अपना शहर चुनें; तब तक नई दिल्ली का उपयोग होता है।"
        )}
      </p>

      {canLocate ? (
        <>
          <div className="list-group mt-6">
            <button
              type="button"
              onClick={locate}
              disabled={locating}
              className="row w-full text-left"
            >
              <span className="icon-tile">
                <Icon name="compass" size={20} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="t-body block">
                  {locating
                    ? tr("Finding where you are…", "आपका स्थान खोज रहे हैं…")
                    : tr("Use my current location", "मेरा वर्तमान स्थान लें")}
                </span>
                <span className="t-caption block">
                  {tr(
                    "Rounded to about 11 km and kept only in this browser",
                    "लगभग 11 किमी तक गोल किया गया, केवल इसी ब्राउज़र में रखा जाता है"
                  )}
                </span>
              </span>
            </button>
          </div>
          {locateError ? (
            <p className="t-caption mt-2 !text-[var(--danger)]" role="alert">
              {locateError}
            </p>
          ) : null}
        </>
      ) : null}

      <label className="field mt-6" data-invalid={error ? "true" : undefined}>
        <Icon name="search" size={20} color="var(--text-muted)" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={tr("Search any city", "कोई भी शहर खोजें")}
          aria-label={tr("Search any city", "कोई भी शहर खोजें")}
          autoComplete="off"
          type="search"
        />
        {busy ? <span className="t-caption" aria-live="polite">…</span> : null}
      </label>
      {error ? (
        <p className="t-caption mt-2 !text-[var(--danger)]" role="alert">
          {error}
        </p>
      ) : null}

      <div role="radiogroup" aria-label={tr("Panchang city", "पंचांग शहर")}>
        {results.length ? (
          <>
            <h2 className="t-section mb-3 mt-8">{tr("Results", "परिणाम")}</h2>
            <div className="list-group">{results.map((c) => row(c, c.tz))}</div>
          </>
        ) : null}

        <h2 className="t-section mb-3 mt-8">{tr("Cities", "शहर")}</h2>
        <div className="list-group">
          {SHORT_LIST.map((c, i) =>
            row(c, i === 0 ? tr("Default · the reference sky", "डिफ़ॉल्ट · संदर्भ आकाश") : undefined)
          )}
        </div>
      </div>
      <p className="t-caption mt-4">
        {tr(
          "Outside India? Search any city; its times follow its own time zone.",
          "भारत के बाहर हैं? कोई भी शहर खोजें; उसका समय उसके अपने समय क्षेत्र से चलता है।"
        )}
      </p>
    </div>
  );
}
