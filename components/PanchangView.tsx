"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { cityQuery, usePanchangCity } from "@/lib/panchang-city";
import ImmersiveHero from "@/components/ImmersiveHero";
import { useLanguage, useLocalizedHref } from "@/components/LanguageProvider";
import EmptyState from "@/components/EmptyState";
import SpeakButton from "@/components/SpeakButton";
import { SkeletonPanel } from "@/components/Skeleton";
import { keepsEkadashi as keepsEkadashiToday } from "@/lib/astrology/keeps-ekadashi";
import { loreForPanchang, pickBlurb } from "@/lib/panchang-lore";

export type DailyPanchang = {
  tithi: string;
  tithiIndex: number;
  nakshatra: string;
  pada: number;
  yoga: string;
  karana: string;
  vaar: string;
  date: string;
  ianaTz: string;
  sunrise: string | null;
  sunset: string | null;
  tithiEndsAt: string | null;
  nakshatraEndsAt: string | null;
  isEkadashi: boolean;
  isPurnima: boolean;
  isAmavasya: boolean;
  // Optional: a payload cached before the server sent them has none.
  moonrise?: string | null;
  moonset?: string | null;
  yogaEndsAt?: string | null;
  karanaEndsAt?: string | null;
  masa?: { nameEn: string; nameHi: string; adhika: boolean };
  samvat?: { vikram: number; shaka: number };
  ekadashi?: { id: string; nameEn: string; nameHi: string } | null;
  festivals?: Array<{
    id: string;
    labelEn: string;
    labelHi: string;
    storyEn?: string;
    storyHi?: string;
    verseRef?: string;
  }>;
};

export type VotdPayload = {
  id: number;
  ref: string;
  sloka?: {
    chapter: number;
    verse_number: number;
    sanskrit_devanagari: string;
    english_translation: string;
    hindi_translation: string;
  };
};

/** "2026-07-31T18:42:10+05:30" → "18:42" (already in the location's zone). */
function clockOf(iso: string | null): string | null {
  const m = iso?.match(/T(\d{2}):(\d{2})/);
  return m ? `${m[1]}:${m[2]}` : null;
}

/** Today in the panchang's zone (IST for the default New Delhi sky). */
function todayIn(timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone }).format(new Date());
}

type Props = {
  /**
   * Today's panchang rendered on the server (New Delhi, IST), so the page
   * ships the tithi, nakshatra and timings in its HTML instead of a loading
   * skeleton. The client refetches only if that render is from a previous day.
   */
  initialPanchang?: DailyPanchang | null;
  initialVotd?: VotdPayload | null;
};

export default function PanchangView({
  initialPanchang = null,
  initialVotd = null,
}: Props) {
  const { t, lang } = useLanguage();
  const localize = useLocalizedHref();
  const [panchang, setPanchang] = useState<DailyPanchang | null>(
    initialPanchang
  );
  const [state, setState] = useState<"loading" | "ready" | "error">(
    initialPanchang ? "ready" : "loading"
  );
  const [votd, setVotd] = useState<VotdPayload | null>(initialVotd);

  const { city, isDefault } = usePanchangCity();
  const cityLabel = lang === "hi" ? city.nameHi ?? city.name : city.name;

  // The server render is the default sky (New Delhi). A chosen city, or a
  // render from a previous day, is fetched for here.
  useEffect(() => {
    let cancelled = false;
    const fresh =
      initialPanchang && initialPanchang.date === todayIn(initialPanchang.ianaTz);
    if (isDefault && fresh && initialVotd) return;
    if (!isDefault || !fresh) {
      if (!isDefault) setState("loading");
      const q = cityQuery(city);
      fetch(`/api/panchang${q ? `?${q}` : ""}`)
        .then((res) => (res.ok ? res.json() : Promise.reject(new Error())))
        .then((data) => {
          if (cancelled) return;
          setPanchang(data as DailyPanchang);
          setState("ready");
        })
        .catch(() => {
          if (!cancelled) setState("error");
        });
    }
    if (!initialVotd) {
      fetch("/api/votd/today?full=1")
        .then((res) => (res.ok ? res.json() : Promise.reject(new Error())))
        .then((data) => {
          if (!cancelled) setVotd(data as VotdPayload);
        })
        .catch(() => {
          /* verse card is optional */
        });
    }
    return () => {
      cancelled = true;
    };
    // Refetches when the chosen city changes; the server props never change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [city.lat, city.lng]);

  const cityLine = (
    <p className="text-sm text-white/70">
      {cityLabel}
      {isDefault ? (lang === "hi" ? " · डिफ़ॉल्ट आकाश" : " · the default sky") : ""}
      {" · "}
      <Link href="/panchang/city" className="text-[var(--brass-soft)] underline-offset-4 hover:underline">
        {lang === "hi" ? "बदलें" : "Change"}
      </Link>
    </p>
  );

  if (state === "loading") {
    return (
      <div className="life-hub pb-10">
        <ImmersiveHero
          image="/images/paths/panchang-ring.jpg"
          eyebrow={t("panchangEyebrow")}
          title={t("panchangTitle")}
          intro={t("panchangIntro")}
        />
        <SkeletonPanel label={t("loading")} />
      </div>
    );
  }

  if (state === "error" || !panchang) {
    return (
      <div className="life-hub pb-10">
        <ImmersiveHero
          image="/images/paths/panchang-ring.jpg"
          eyebrow={t("panchangEyebrow")}
          title={t("panchangTitle")}
          intro={t("panchangIntro")}
        />
        <EmptyState
          title={t("panchangUnavailable")}
          body={t("panchangUnavailableBody")}
        />
      </div>
    );
  }

  // The Ekadashi kept today by the engine's rule, as /ekadashi and the
  // calendar list it: a tithi at two sunrises on the first day, one that meets
  // no sunrise on the day it runs. A payload without the field (cached before
  // it existed) falls back to the sunrise tithi.
  const keepsEkadashi = keepsEkadashiToday(panchang);
  const ekadashiName = panchang.ekadashi
    ? lang === "hi"
      ? panchang.ekadashi.nameHi
      : panchang.ekadashi.nameEn
    : panchang.tithi;
  const special = keepsEkadashi
    ? t("panchangEkadashiToday").replace("{tithi}", ekadashiName)
    : panchang.isPurnima
      ? t("panchangPurnimaToday")
      : panchang.isAmavasya
        ? t("panchangAmavasyaToday")
        : null;

  // The Ekadashi note follows the kept day too, not the tithi at sunrise.
  const lore = loreForPanchang({ ...panchang, isEkadashi: keepsEkadashi });
  const festival = panchang.festivals?.[0];
  const festivalStory =
    festival && (lang === "hi" ? festival.storyHi : festival.storyEn);

  const limbs: Array<{ label: string; value: string; until?: string | null }> =
    [
      {
        label: t("astroTithi"),
        value: panchang.tithi,
        until: clockOf(panchang.tithiEndsAt),
      },
      {
        label: t("astroNakshatra"),
        value: `${panchang.nakshatra} · ${t("panchangPada")} ${panchang.pada}`,
        until: clockOf(panchang.nakshatraEndsAt),
      },
      {
        label: t("astroYoga"),
        value: panchang.yoga,
        until: clockOf(panchang.yogaEndsAt ?? null),
      },
      {
        label: t("astroKarana"),
        value: panchang.karana,
        until: clockOf(panchang.karanaEndsAt ?? null),
      },
      { label: t("panchangVaar"), value: panchang.vaar },
    ];

  const monthLine = panchang.masa
    ? [
        lang === "hi" ? panchang.masa.nameHi : panchang.masa.nameEn,
        panchang.samvat
          ? t("panchangSamvat").replace("{n}", String(panchang.samvat.vikram))
          : null,
      ]
        .filter(Boolean)
        .join(" · ")
    : null;

  // Moon times only when the server sent them (a cached older payload has
  // no key at all; null means the Moon does not rise or set today).
  const moonLine =
    "moonrise" in panchang
      ? [
          panchang.moonrise
            ? `${t("panchangMoonrise")} ${clockOf(panchang.moonrise)}`
            : t("panchangNoMoonrise"),
          panchang.moonset
            ? `${t("panchangMoonset")} ${clockOf(panchang.moonset)}`
            : t("panchangNoMoonset"),
        ].join(" · ")
      : null;

  return (
    <div className="life-hub pb-10">
      <ImmersiveHero
        image="/images/paths/panchang-ring.jpg"
        eyebrow={t("panchangEyebrow")}
        title={t("panchangTitle")}
        intro={t("panchangIntro")}
        meta={
          <div>
            {cityLine}
            <p className="mt-2 font-display text-2xl text-white">
              {panchang.tithi}
              <span className="text-white/50"> · </span>
              {panchang.nakshatra}
            </p>
            {monthLine ? (
              <p className="mt-1 text-sm text-white/70">{monthLine}</p>
            ) : null}
            {special ? (
              <p className="mt-2 text-sm text-[var(--brass-soft)]">
                {special}
                {keepsEkadashi ? (
                  <>
                    {" "}
                    <Link
                      href={localize("/ekadashi")}
                      className="underline underline-offset-4 hover:text-white"
                    >
                      {lang === "hi" ? "एकादशी की सभी तिथियाँ" : "All Ekadashi dates"} →
                    </Link>
                  </>
                ) : null}
              </p>
            ) : null}
            <p className="mt-3 text-sm text-white/60">
              {t("panchangSunrise")} {clockOf(panchang.sunrise) ?? "—"}
              {" · "}
              {t("panchangSunset")} {clockOf(panchang.sunset) ?? "—"}
            </p>
            {moonLine ? (
              <p className="mt-1 text-sm text-white/60">{moonLine}</p>
            ) : null}
          </div>
        }
        actions={
          <Link
            href="/panchang/calendar"
            className="inline-flex min-h-12 items-center bg-[var(--brass)] px-6 py-3 text-sm font-medium text-[var(--on-brass)] transition hover:bg-[var(--brass-hover)]"
          >
            {t("panchangCalendarLink")}
          </Link>
        }
      />

      <section className="mt-10">
        <p className="eyebrow text-[var(--brass)]">{t("panchangWhyTitle")}</p>
        <h2 className="mt-2 font-display text-2xl text-[var(--text)]">
          {t("panchangWhyTitle")}
        </h2>
        {festival ? (
          <div className="mt-6 border border-[var(--line)] px-5 py-5">
            <p className="text-xs uppercase tracking-[0.16em] text-[var(--brass-soft)]">
              {t("panchangFestivalStory")}
            </p>
            <p className="mt-2 font-display text-xl text-[var(--text)]">
              {lang === "hi" ? festival.labelHi : festival.labelEn}
            </p>
            {festivalStory ? (
              <p className="mt-3 max-w-2xl text-[15px] font-light leading-relaxed text-[var(--text-muted)]">
                {festivalStory}
              </p>
            ) : null}
            {festival.id === "gita-jayanti" ? (
              <Link
                href={localize("/gita-jayanti")}
                className="mt-4 inline-block text-sm text-[var(--brass-soft)] underline-offset-4 hover:underline"
              >
                {lang === "hi"
                  ? "18 दिन की गीता पाठ योजना"
                  : "The 18-day Gita reading plan"}{" "}
                →
              </Link>
            ) : null}
          </div>
        ) : null}
        <div className="mt-6 max-w-2xl space-y-4 text-[15px] font-light leading-relaxed text-[var(--text-muted)]">
          {lore.special ? <p>{pickBlurb(lore.special, lang)}</p> : null}
          {lore.tithi ? <p>{pickBlurb(lore.tithi, lang)}</p> : null}
          {lore.nakshatra ? <p>{pickBlurb(lore.nakshatra, lang)}</p> : null}
          {lore.vaar ? <p>{pickBlurb(lore.vaar, lang)}</p> : null}
        </div>
      </section>

      {votd?.sloka ? (
        <section className="mt-10">
          <p className="eyebrow text-[var(--brass)]">{t("panchangVotdTitle")}</p>
          <h2 className="mt-2 font-display text-2xl text-[var(--text)]">
            {votd.ref}
          </h2>
          <p className="mt-4 font-display text-xl text-[var(--text)]">
            {votd.sloka.sanskrit_devanagari}
          </p>
          <p className="mt-3 max-w-2xl text-[15px] font-light text-[var(--text-muted)]">
            {lang === "hi"
              ? votd.sloka.hindi_translation
              : votd.sloka.english_translation}
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-4">
            <SpeakButton
              text={votd.sloka.sanskrit_devanagari}
              lang={lang}
              listenLabel={t("verseListen")}
              stopLabel={t("verseStop")}
              unsupportedLabel={t("ttsUnsupported")}
              chapter={votd.sloka.chapter}
              verseNumber={votd.sloka.verse_number}
              recitationOnly
            />
            <Link
              href={localize(`/sloka/${votd.id}`)}
              className="text-sm text-[var(--brass-soft)] hover:underline"
            >
              {t("homeFeaturedDetail")} →
            </Link>
          </div>
        </section>
      ) : null}

      <section>
        <p className="eyebrow text-[var(--brass)]">{t("panchangEyebrow")}</p>
        <h2 className="mt-2 font-display text-2xl text-[var(--text)]">
          {t("panchangTitle")}
        </h2>
        <div className="med-hub__days mt-6">
          {limbs.map((limb) => (
            <div key={limb.label} className="med-hub__day">
              <p className="text-[11px] tracking-[0.16em] text-[var(--brass-soft)]">
                {limb.label}
              </p>
              <p className="mt-2 font-display text-xl text-[var(--text)]">
                {limb.value}
              </p>
              {limb.until ? (
                <p className="mt-3 text-xs text-[var(--text-muted)]">
                  {t("panchangUntilTime").replace("{time}", limb.until)}
                </p>
              ) : (
                <p className="mt-3 text-xs text-[var(--text-muted)]">&nbsp;</p>
              )}
            </div>
          ))}
        </div>
      </section>

      <p className="mt-10 max-w-2xl text-sm font-light text-[var(--text-muted)]">
        {t("panchangConvention")}
        {panchang.masa ? ` ${t("panchangMonthConvention")}` : ""}
      </p>
      <p className="mt-6 text-sm text-[var(--text-muted)]">
        <Link
          href="/astrology"
          className="text-[var(--brass-soft)] underline-offset-2 hover:underline"
        >
          {t("homeAstroTitle")}
        </Link>
        {" · "}
        <Link
          href="/sadhana"
          className="text-[var(--brass-soft)] underline-offset-2 hover:underline"
        >
          {t("sadhanaTitle")}
        </Link>
      </p>
    </div>
  );
}
