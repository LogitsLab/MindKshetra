"use client";

import { useEffect, useRef, useState } from "react";
import type { GeocodeResult, Relationship, Gender } from "@/lib/astrology/types";
import { Icon } from "@/components/Icon";
import { useLanguage } from "@/components/LanguageProvider";

export type BirthFormValues = {
  name: string;
  relationship: Relationship;
  dob: string;
  tob: string;
  tobUnknown: boolean;
  /** exact ("I know it"), approx (a part of the day or "around"), unknown. */
  tobPrecision?: "exact" | "approx" | "unknown";
  /** Half-width of the approx window in minutes. */
  tobWindowMinutes?: number | null;
  gender: Gender | "";
  placeLabel: string;
  lat: number;
  lng: number;
  ianaTz: string;
};

type Props = {
  mode: "member" | "incognito";
  initial?: Partial<BirthFormValues>;
  submitLabel: string;
  /** Tighter two-column layout for the landing cast form */
  compact?: boolean;
  onSubmit: (values: BirthFormValues) => Promise<void>;
};

const RELATIONS: Relationship[] = [
  "self",
  "spouse",
  "child",
  "friend",
  "other",
];

/*
 * Honest privacy copy for the incognito cast, verified against the code: the
 * birth details live in this tab's sessionStorage, and the cast chart in a
 * server-side incognito session that expires after 6 hours
 * (INCOGNITO_TTL_SEC in lib/astrology/incognito.ts). Nothing touches an
 * account unless the user chooses to save. Kept inline rather than in the
 * i18n dictionary only because this change is scoped to this component and
 * the landing page; fold into lib/i18n/namespaces/astrology.ts when that
 * file is next open.
 */
const PRIVACY_NOTE = {
  en: "Your birth details stay in this browser tab; the cast chart lives in a temporary session that expires after 6 hours. Nothing is saved to an account unless you choose to save it.",
  hi: "आपके जन्म विवरण इसी ब्राउज़र टैब में रहते हैं; बनी कुंडली एक अस्थायी सत्र में रहती है जो 6 घंटे बाद समाप्त हो जाता है। जब तक आप स्वयं सहेजना न चुनें, खाते में कुछ नहीं सहेजा जाता।",
} as const;

/**
 * "Roughly when?" under "Not sure or unknown". Each part of the day is a
 * 4-hour block: the chart is drawn for its middle and every reading is checked
 * across the whole block (lib/astrology/time-certainty.ts). "Around a time"
 * means ±30 minutes.
 */
type Rough =
  | "after_midnight"
  | "early_morning"
  | "morning"
  | "afternoon"
  | "evening"
  | "night"
  | "around"
  | "none";

const PARTS: Array<{ id: Exclude<Rough, "around" | "none">; middle: string; en: string; hi: string }> = [
  { id: "after_midnight", middle: "02:00", en: "After midnight · 12–4", hi: "आधी रात के बाद · 12–4" },
  { id: "early_morning", middle: "06:00", en: "Early morning · 4–8", hi: "तड़के · 4–8" },
  { id: "morning", middle: "10:00", en: "Morning · 8–12", hi: "सुबह · 8–12" },
  { id: "afternoon", middle: "14:00", en: "Afternoon · 12–4", hi: "दोपहर · 12–4" },
  { id: "evening", middle: "18:00", en: "Evening · 4–8", hi: "शाम · 4–8" },
  { id: "night", middle: "22:00", en: "Night · 8–12", hi: "रात · 8–12" },
];
const PART_HALF = 120;
const AROUND_HALF = 30;

function shiftTime(hhmm: string, minutes: number): string {
  const [h, m] = hhmm.split(":").map(Number);
  const total = (((h * 60 + m + minutes) % 1440) + 1440) % 1440;
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

function initialRough(initial?: Partial<BirthFormValues>): Rough {
  if (initial?.tobPrecision !== "approx" || !initial.tob) return "none";
  const middle = initial.tob.slice(0, 5);
  const part = PARTS.find((p) => p.middle === middle);
  return part && (initial.tobWindowMinutes ?? PART_HALF) === PART_HALF ? part.id : "around";
}

const fieldClass =
  "w-full min-h-[52px] rounded-[16px] border border-[var(--line)] bg-[var(--input-bg)] px-4 py-3 text-[16px] text-[var(--text)] outline-none transition placeholder:text-[var(--text-muted)] focus:border-[var(--brass-outline)]";

const selectClass =
  "w-full min-h-[52px] appearance-none rounded-[16px] border border-[var(--line)] bg-[var(--input-bg)] px-4 py-3 text-[16px] text-[var(--text)] outline-none transition focus:border-[var(--brass-outline)]";

export default function BirthForm({
  mode,
  initial,
  submitLabel,
  compact,
  onSubmit,
}: Props) {
  const { t, lang } = useLanguage();
  const [name, setName] = useState(initial?.name || "");
  const [relationship, setRelationship] = useState<Relationship>(
    initial?.relationship || "self"
  );
  const [dob, setDob] = useState(initial?.dob || "");
  const [tob, setTob] = useState(initial?.tob || "12:00");
  const [tobUnknown, setTobUnknown] = useState(initial?.tobUnknown || false);
  const [rough, setRough] = useState<Rough>(initialRough(initial));
  const [aroundTob, setAroundTob] = useState(
    initial?.tobPrecision === "approx" && initial.tob ? initial.tob.slice(0, 5) : "12:00"
  );
  const roughPart = PARTS.find((p) => p.id === rough);
  const approxMiddle = roughPart ? roughPart.middle : rough === "around" ? aroundTob : null;
  const approxHalf = roughPart ? PART_HALF : AROUND_HALF;
  const [gender, setGender] = useState<Gender | "">(initial?.gender || "");
  const [placeQuery, setPlaceQuery] = useState(initial?.placeLabel || "");
  const [selected, setSelected] = useState<GeocodeResult | null>(
    initial?.lat != null
      ? {
          label: initial.placeLabel || "",
          lat: initial.lat,
          lng: initial.lng!,
          ianaTz: initial.ianaTz || "UTC",
        }
      : null
  );
  const [suggestions, setSuggestions] = useState<GeocodeResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [coordsOpen, setCoordsOpen] = useState(false);
  const [latText, setLatText] = useState("");
  const [lngText, setLngText] = useState("");
  const [coordError, setCoordError] = useState<string | null>(null);
  const [coordBusy, setCoordBusy] = useState(false);
  const [searchedFor, setSearchedFor] = useState("");
  // Only after a finished search for exactly what is typed, never mid-typing.
  const noMatch =
    !searching && !selected && !coordsOpen && suggestions.length === 0 &&
    searchedFor.length > 0 && searchedFor === placeQuery.trim();

  async function applyCoordinates() {
    const lat = Number(latText.replace(",", "."));
    const lng = Number(lngText.replace(",", "."));
    if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
      setCoordError(
        lang === "hi"
          ? "अक्षांश −90 से 90 के बीच और देशांतर −180 से 180 के बीच होता है।"
          : "Latitude is between −90 and 90; longitude between −180 and 180."
      );
      return;
    }
    if (!dob) {
      // The offset (and any historical change to it) depends on the date.
      setCoordError(
        lang === "hi"
          ? "पहले जन्म तिथि जोड़ें: समय क्षेत्र का अंतर उसी पर निर्भर करता है।"
          : "Add the date of birth first: the time zone’s offset depends on it."
      );
      return;
    }
    setCoordError(null);
    setCoordBusy(true);
    const label = formatCoords(lat, lng);
    try {
      const res = await fetch("/api/astrology/resolve-birth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dob,
          tob: tobUnknown ? null : tob,
          tobUnknown,
          lat,
          lng,
          placeLabel: label,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ianaTz) throw new Error(data.error || "resolve failed");
      setSelected({ label, lat, lng, ianaTz: data.ianaTz });
      setPlaceQuery(label);
      setSuggestions([]);
      setCoordsOpen(false);
    } catch {
      setCoordError(lang === "hi" ? "समय क्षेत्र नहीं मिला। अंक जाँचें।" : "Couldn’t find the time zone. Check the numbers.");
    } finally {
      setCoordBusy(false);
    }
  }
  const placeRequestId = useRef(0);

  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  async function fetchGeocode(q: string): Promise<GeocodeResult[]> {
    const res = await fetch("/api/astrology/geocode", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query: q }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Geocode failed");
    return data.results || [];
  }

  async function searchPlace(query: string) {
    const q = query.trim();
    if (q.length < 2) {
      setSuggestions([]);
      return;
    }
    const reqId = ++placeRequestId.current;
    setSearching(true);
    setError(null);
    try {
      const results = await fetchGeocode(q);
      if (reqId !== placeRequestId.current) return;
      setSuggestions(results);
      setSearchedFor(q);
    } catch (err) {
      if (reqId !== placeRequestId.current) return;
      setError(err instanceof Error ? err.message : "Geocode failed");
    } finally {
      if (reqId === placeRequestId.current) setSearching(false);
    }
  }

  function onPlaceChange(value: string) {
    setPlaceQuery(value);
    setSelected(null);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => searchPlace(value), 380);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!dob) {
      setError(t("astroDobRequired"));
      return;
    }
    setBusy(true);
    try {
      // If the user typed a place but never picked a suggestion, resolve the
      // top geocode hit instead of erroring. setSelected keeps the resolved
      // place + timezone visible in the brass confirm panel so a wrong guess
      // can be corrected after the fact.
      let place = selected;
      if (!place) {
        const q = placeQuery.trim();
        if (q.length < 2) {
          setError(t("astroPlaceRequired"));
          return;
        }
        if (debounceRef.current) clearTimeout(debounceRef.current);
        placeRequestId.current++; // drop any in-flight suggestion search
        setSearching(false);
        const results = await fetchGeocode(q);
        if (results.length === 0) {
          setError(t("astroPlaceRequired"));
          return;
        }
        place = results[0];
        setSelected(place);
        setPlaceQuery(place.label);
        setSuggestions([]);
      }
      const approx = tobUnknown && approxMiddle != null;
      await onSubmit({
        name: name.trim() || (mode === "incognito" ? "Guest" : "Member"),
        relationship,
        dob,
        tob: !tobUnknown ? tob : approx ? approxMiddle! : "",
        tobUnknown,
        tobPrecision: !tobUnknown ? "exact" : approx ? "approx" : "unknown",
        tobWindowMinutes: approx ? approxHalf : null,
        gender,
        placeLabel: place.label,
        lat: place.lat,
        lng: place.lng,
        ianaTz: place.ianaTz,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Submit failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className={`space-y-6 ${compact ? "max-w-none" : "mx-auto max-w-lg"}`}
    >
      {mode === "member" ? (
        <div className="grid gap-5 sm:grid-cols-2">
          <label className="block space-y-2">
            <span className="t-label block">
              {t("astroName")}
            </span>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={fieldClass}
            />
          </label>
          <label className="block space-y-2">
            <span className="t-label block">
              {t("astroRelationship")}
            </span>
            <select
              value={relationship}
              onChange={(e) =>
                setRelationship(e.target.value as Relationship)
              }
              className={selectClass}
            >
              {RELATIONS.map((r) => (
                <option key={r} value={r}>
                  {t(`astroRel_${r}` as "astroRel_self")}
                </option>
              ))}
            </select>
          </label>
        </div>
      ) : (
        <label className="block space-y-2">
          <span className="t-label block">
            {t("astroNameOptional")}
          </span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t("astroNameOptionalPh")}
            className={fieldClass}
          />
        </label>
      )}

      <div className="grid gap-5 sm:grid-cols-2">
        <label className="block space-y-2">
          <span className="t-label block">
            {t("astroDob")}
          </span>
          <input
            required
            type="date"
            value={dob}
            onChange={(e) => setDob(e.target.value)}
            min="1800-01-01"
            max="2100-12-31"
            className={fieldClass}
          />
        </label>
        <div className="space-y-2">
          {/* Design v3: "I know it" or "Not sure or unknown" (noon, approximate). */}
          <span className="t-label block">{t("astroTob")}</span>
          <div className="flex flex-wrap gap-x-2" role="radiogroup" aria-label={t("astroTob")}>
            <button
              type="button"
              role="radio"
              aria-checked={!tobUnknown}
              onClick={() => setTobUnknown(false)}
              className="chip-tap"
            >
              <span className={`chip ${!tobUnknown ? "is-selected" : ""}`}>
                {!tobUnknown ? <Icon name="check" size={16} /> : null}
                {lang === "hi" ? "मुझे पता है" : "I know it"}
              </span>
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={tobUnknown}
              onClick={() => setTobUnknown(true)}
              className="chip-tap"
            >
              <span className={`chip ${tobUnknown ? "is-selected" : ""}`}>
                {tobUnknown ? <Icon name="check" size={16} /> : null}
                {lang === "hi" ? "पक्का नहीं या पता नहीं" : "Not sure or unknown"}
              </span>
            </button>
          </div>
          {!tobUnknown ? (
            <>
              <input
                type="time"
                step="60"
                value={tob}
                onChange={(e) => setTob(e.target.value)}
                aria-label={t("astroTob")}
                className={fieldClass}
              />
              <p className="t-caption">
                {lang === "hi"
                  ? "हो सके तो जन्म प्रमाणपत्र से। कुछ मिनट भी लग्न बदल सकते हैं।"
                  : "From a birth certificate if you can. A few minutes can change the ascendant."}
              </p>
            </>
          ) : (
            <>
              <div className="field !bg-[var(--raised)]">
                <Icon name="clock" size={18} color="var(--text-muted)" />
                <span>
                  {approxMiddle
                    ? lang === "hi"
                      ? `${approxMiddle} के लिए बनाई जाएगी; ${shiftTime(approxMiddle, -approxHalf)}–${shiftTime(approxMiddle, approxHalf)} तक जाँची जाएगी`
                      : `Drawn for ${approxMiddle}; checked across ${shiftTime(approxMiddle, -approxHalf)}–${shiftTime(approxMiddle, approxHalf)}`
                    : lang === "hi"
                      ? "दोपहर 12:00 · डिफ़ॉल्ट रूप से"
                      : "12:00 PM · noon, used by default"}
                </span>
              </div>
              <div className="space-y-1">
                <p className="t-label">{lang === "hi" ? "मोटे तौर पर कब?" : "Roughly when?"}</p>
                <p className="t-caption">
                  {lang === "hi" ? "दिन का हिस्सा भी काफ़ी है।" : "Even a part of the day is enough."}
                </p>
                <div
                  className="flex flex-wrap gap-x-2"
                  role="radiogroup"
                  aria-label={lang === "hi" ? "मोटे तौर पर कब?" : "Roughly when?"}
                >
                  {[
                    ...PARTS.map((p) => ({ id: p.id as Rough, label: lang === "hi" ? p.hi : p.en })),
                    { id: "around" as Rough, label: lang === "hi" ? "लगभग किसी समय…" : "Around a time…" },
                    { id: "none" as Rough, label: lang === "hi" ? "बिल्कुल पता नहीं" : "No idea" },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      role="radio"
                      aria-checked={rough === opt.id}
                      onClick={() => setRough(opt.id)}
                      className="chip-tap"
                    >
                      <span className={`chip ${rough === opt.id ? "is-selected" : ""}`}>
                        {rough === opt.id ? <Icon name="check" size={16} /> : null}
                        {opt.label}
                      </span>
                    </button>
                  ))}
                </div>
                {rough === "around" ? (
                  <input
                    type="time"
                    step="60"
                    value={aroundTob}
                    onChange={(e) => setAroundTob(e.target.value)}
                    aria-label={lang === "hi" ? "लगभग समय (±30 मिनट)" : "Rough time (±30 minutes)"}
                    className={fieldClass}
                  />
                ) : null}
              </div>
              <div className="banner !items-start">
                <Icon name="info" size={18} />
                <div>
                  <p className="t-head !text-[15px] text-[var(--text)]">
                    {lang === "hi" ? "सटीकता के लिए जन्म समय ज़रूरी है" : "Birth time matters for accuracy"}
                  </p>
                  <p className="mt-1 text-[14px] leading-5">
                    {lang === "hi"
                      ? "समय के बिना कुछ बातें नहीं पढ़ी जा सकतीं: लग्न और भाव, नवांश लग्न, KP समय, और अक्सर दशा की तिथियाँ। ग्रहों की राशियाँ और ग्रहों के आपसी संबंध पूरे दिन वही रहते हैं, इसलिए वे पठन बने रहते हैं। जन्म प्रमाणपत्र, अस्पताल का रिकॉर्ड या परिवार के कोई बड़े अक्सर जानते हैं।"
                      : "Without the time, some details can’t be read: the ascendant and houses, the navamsa ascendant, KP timing, and usually the dasha dates. Planet signs and the links between planets stay the same all day, so those readings stay. A birth certificate, a hospital record or an elder in the family often knows."}
                  </p>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <label className="block space-y-2">
          <span className="t-label block">
            {t("astroGender")}
          </span>
          <select
            value={gender}
            onChange={(e) => setGender(e.target.value as Gender | "")}
            className={selectClass}
          >
            <option value="">{t("astroGenderSkip")}</option>
            <option value="female">{t("astroGenderFemale")}</option>
            <option value="male">{t("astroGenderMale")}</option>
            <option value="other">{t("astroGenderOther")}</option>
          </select>
        </label>

        <div className="relative space-y-2">
          <label className="block space-y-2">
            <span className="t-label block">
              {t("astroPlace")}
              {searching ? (
                <span className="ml-2 text-[var(--brass-soft)]">
                  …
                </span>
              ) : null}
            </span>
            <input
              required
              value={placeQuery}
              onChange={(e) => onPlaceChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  if (debounceRef.current) clearTimeout(debounceRef.current);
                  searchPlace(placeQuery);
                }
              }}
              placeholder={t("astroPlacePh")}
              autoComplete="off"
              className={fieldClass}
            />
          </label>
          {suggestions.length > 0 && !selected ? (
            <ul className="absolute z-20 mt-1 max-h-56 w-full overflow-auto rounded-[16px] border border-[var(--line)] bg-[var(--panel-strong)] py-1 shadow-lg backdrop-blur-xl">
              {suggestions.map((s) => (
                <li key={`${s.lat},${s.lng},${s.label}`}>
                  <button
                    type="button"
                    className="min-h-[44px] w-full px-4 py-2.5 text-left text-[15px] text-[var(--text)] transition hover:bg-[var(--brass-tint)]"
                    onClick={() => {
                      setSelected(s);
                      setPlaceQuery(s.label);
                      setSuggestions([]);
                    }}
                  >
                    {s.label}
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </div>

      {selected ? (
        <p className="t-caption flex items-start gap-2">
          <Icon name="globe" size={16} color="var(--teal-glow)" />
          <span>
            {formatCoords(selected.lat, selected.lng)} · {selected.ianaTz}
          </span>
        </p>
      ) : noMatch ? (
        <div>
          <p className="t-head !text-[15px]">{lang === "hi" ? "इस नाम की कोई जगह नहीं" : "No place by that name"}</p>
          <p className="t-caption mt-1">
            {lang === "hi"
              ? "वर्तनी जाँचें, या पास का कस्बा या ज़िला खोजें। पास का कस्बा वही कुंडली देता है।"
              : "Check the spelling, or search for the nearest town or district. A nearby town gives the same chart."}
          </p>
        </div>
      ) : (
        <p className="t-caption">{t("astroPlaceHint")}</p>
      )}

      {/* Birthplace not listed: latitude and longitude; the time zone comes
          from the coordinates, with historical changes applied. */}
      {!selected || coordsOpen ? (
        <button
          type="button"
          aria-expanded={coordsOpen}
          onClick={() => setCoordsOpen((o) => !o)}
          className="btn-text btn inline-flex items-center gap-1.5"
        >
          {lang === "hi" ? "या उसके निर्देशांक डालें" : "Or enter its coordinates"}
          <Icon name={coordsOpen ? "chevronUp" : "chevronDown"} size={16} />
        </button>
      ) : null}
      {coordsOpen ? (
        <div className="card space-y-3 p-4">
          <p className="t-caption">
            {lang === "hi" ? "मैप ऐप में जगह को दबाए रखें, निर्देशांक दिख जाएँगे।" : "In a maps app, press and hold the place to see them."}
          </p>
          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-2">
              <span className="t-label block">{lang === "hi" ? "अक्षांश" : "Latitude"}</span>
              <input
                inputMode="decimal"
                value={latText}
                onChange={(e) => setLatText(e.target.value)}
                placeholder="26.9124"
                className={fieldClass}
              />
            </label>
            <label className="block space-y-2">
              <span className="t-label block">{lang === "hi" ? "देशांतर" : "Longitude"}</span>
              <input
                inputMode="decimal"
                value={lngText}
                onChange={(e) => setLngText(e.target.value)}
                placeholder="75.7873"
                className={fieldClass}
              />
            </label>
          </div>
          <p className={`t-caption ${coordError ? "!text-[var(--danger)]" : ""}`} role={coordError ? "alert" : undefined}>
            {coordError ??
              (lang === "hi"
                ? "समय क्षेत्र निर्देशांकों से आता है। जन्म तिथि के लिए ऐतिहासिक बदलाव लागू होते हैं।"
                : "The time zone comes from the coordinates. Historical changes are applied for the birth date.")}
          </p>
          <button
            type="button"
            disabled={!latText.trim() || !lngText.trim() || coordBusy}
            onClick={() => void applyCoordinates()}
            className="btn btn-secondary w-full"
          >
            {lang === "hi" ? "ये निर्देशांक इस्तेमाल करें" : "Use these coordinates"}
          </button>
        </div>
      ) : null}

      {error ? (
        <p className="text-sm text-[var(--danger)]" role="alert">
          {error}
        </p>
      ) : null}

      <div className="mt-2 space-y-3">
        <button
          type="submit"
          disabled={busy}
          className="btn btn-primary w-full"
        >
          {busy ? t("astroWorking") : submitLabel}
        </button>
        {mode === "incognito" ? (
          <p className="text-[11px] leading-relaxed text-[var(--text-muted)]">
            {PRIVACY_NOTE[lang] ?? PRIVACY_NOTE.en}
          </p>
        ) : null}
      </div>
    </form>
  );
}

/** 26.9124, 75.7873 → "26.91° N, 75.79° E" */
function formatCoords(lat: number, lng: number): string {
  return `${Math.abs(lat).toFixed(2)}° ${lat >= 0 ? "N" : "S"}, ${Math.abs(lng).toFixed(2)}° ${lng >= 0 ? "E" : "W"}`;
}
