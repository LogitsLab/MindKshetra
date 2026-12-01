"use client";

import { useCallback, useEffect, useState } from "react";

/**
 * Panchang city (design v3). Panchang uses the person's city once they choose
 * one — the panchang API already takes lat/lng — and New Delhi until then.
 * Only the city name and its coordinates are kept, in this browser.
 */
export type PanchangCity = { name: string; nameHi?: string; lat: number; lng: number; tz?: string };

export const DEFAULT_PANCHANG_CITY: PanchangCity = {
  name: "New Delhi",
  nameHi: "नई दिल्ली",
  lat: 28.6139,
  lng: 77.209,
  tz: "Asia/Kolkata",
};

export const PANCHANG_CITY_KEY = "mindkshetra-panchang-city";
const EVENT = "mk:panchang-city";

export function readPanchangCity(): PanchangCity {
  try {
    const raw = localStorage.getItem(PANCHANG_CITY_KEY);
    if (raw) {
      const c = JSON.parse(raw) as PanchangCity;
      if (c && typeof c.lat === "number" && typeof c.lng === "number" && c.name) return c;
    }
  } catch {
    /* default sky */
  }
  return DEFAULT_PANCHANG_CITY;
}

export function isDefaultCity(c: PanchangCity): boolean {
  return Math.abs(c.lat - DEFAULT_PANCHANG_CITY.lat) < 1e-3 && Math.abs(c.lng - DEFAULT_PANCHANG_CITY.lng) < 1e-3;
}

/** `lat=…&lng=…` for the panchang APIs, or "" for the default sky. */
export function cityQuery(c: PanchangCity): string {
  return isDefaultCity(c) ? "" : `lat=${c.lat.toFixed(4)}&lng=${c.lng.toFixed(4)}`;
}

export function usePanchangCity() {
  const [city, setCity] = useState<PanchangCity>(DEFAULT_PANCHANG_CITY);
  useEffect(() => {
    setCity(readPanchangCity());
    const on = () => setCity(readPanchangCity());
    window.addEventListener(EVENT, on);
    window.addEventListener("storage", on);
    return () => {
      window.removeEventListener(EVENT, on);
      window.removeEventListener("storage", on);
    };
  }, []);
  const choose = useCallback((c: PanchangCity | null) => {
    try {
      if (c && !isDefaultCity(c)) localStorage.setItem(PANCHANG_CITY_KEY, JSON.stringify(c));
      else localStorage.removeItem(PANCHANG_CITY_KEY);
    } catch {
      /* private mode */
    }
    window.dispatchEvent(new Event(EVENT));
  }, []);
  return { city, choose, isDefault: isDefaultCity(city) };
}

/** "2026-11-30T06:57:10+05:30" → "06:57", the city's wall clock. */
export function wallClock(iso: string | null | undefined): string | null {
  const m = iso?.match(/T(\d{2}):(\d{2})/);
  return m ? `${m[1]}:${m[2]}` : null;
}

/**
 * Rahu kaal from sunrise/sunset: the day split into eight parts; the part
 * depends on the weekday (Mon 2, Sat 3, Fri 4, Wed 5, Thu 6, Tue 7, Sun 8).
 */
export function rahuKaal(sunriseIso: string | null, sunsetIso: string | null, vaarIndex: number): string | null {
  if (!sunriseIso || !sunsetIso) return null;
  const rise = Date.parse(sunriseIso);
  const set = Date.parse(sunsetIso);
  if (!Number.isFinite(rise) || !Number.isFinite(set) || set <= rise) return null;
  const part = [8, 2, 7, 5, 6, 4, 3][vaarIndex] ?? 1; // Sun..Sat
  const len = (set - rise) / 8;
  const start = rise + (part - 1) * len;
  const end = start + len;
  const offset = sunriseIso.match(/([+-]\d{2}):?(\d{2})$/);
  const offMin = offset ? (Number(offset[1]) * 60 + Math.sign(Number(offset[1]) || 1) * Number(offset[2])) : 0;
  const fmt = (ms: number) => {
    const d = new Date(ms + offMin * 60_000);
    return `${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`;
  };
  return `${fmt(start)}–${fmt(end)}`;
}
