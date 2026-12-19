"use client";

import { useState } from "react";
import Image from "next/image";
import { useLanguage } from "@/components/LanguageProvider";
import GuruStory from "@/components/guru/GuruStory";
import { OM_SWAMI_URL } from "@/lib/guru-story";

/**
 * /guru — where "His story" from the last slide lands.
 *
 * Deliberately short and link-out. This is a dedication by the person who
 * built MindKshetra, and the honest thing for it to do is say so, say why,
 * and then send people to his own writing rather than keeping them here. It
 * carries no sign-up, no donation ask and nothing to tap but a way out.
 */
export default function GuruPageClient() {
  const { t, lang } = useLanguage();
  const [storyOpen, setStoryOpen] = useState(false);

  return (
    <div className="mx-auto w-full max-w-[720px] px-5 pb-20 sm:px-6">
      <figure className="relative isolate -mx-5 flex min-h-[46vh] flex-col justify-end overflow-hidden sm:-mx-6 sm:rounded-2xl">
        <Image
          src="/images/guru/om-swami.jpg"
          alt=""
          fill
          priority
          sizes="100vw"
          className="-z-10 object-cover object-[50%_20%]"
        />
        <div
          className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgba(7,9,15,0.45)_0%,rgba(7,9,15,0.1)_30%,rgba(7,9,15,0.85)_78%,rgba(7,9,15,0.98)_100%)]"
          aria-hidden="true"
        />
        <figcaption className="mx-auto w-full max-w-[1248px] px-5 py-10 sm:px-6">
          <p
            className="font-[family-name:var(--font-devanagari)] text-[28px] leading-[46px] text-[var(--brass-soft)]"
            lang="sa"
          >
            {t("guruSlide1Mantra")}
          </p>
          <h1 className="font-[family-name:var(--font-display)] text-[34px] font-semibold leading-[43px] text-[var(--on-media)]">
            {t("guruPageTitle")}
          </h1>
        </figcaption>
      </figure>

      <p className="mt-8 text-[15px] leading-[25px] text-[var(--text-soft)]">{t("guruPageLede")}</p>

      <h2 className="mt-10 font-[family-name:var(--font-display)] text-[22px] font-semibold">
        {t("guruPageWhyTitle")}
      </h2>
      <p className="mt-3 text-[15px] leading-[25px] text-[var(--text-soft)]">
        {t("guruPageWhyBody")}
      </p>

      <h2 className="mt-10 font-[family-name:var(--font-display)] text-[22px] font-semibold">
        {t("guruPageReadTitle")}
      </h2>
      <p className="mt-3 text-[15px] leading-[25px] text-[var(--text-soft)]">
        {t("guruPageReadBody")}
      </p>
      <a
        href={OM_SWAMI_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="btn btn-primary mt-4 inline-flex"
      >
        {t("guruPageReadLink")} &nearr;
      </a>

      <button
        type="button"
        onClick={() => setStoryOpen(true)}
        className="mt-10 block text-[14px] font-semibold text-[var(--brass-soft)] underline underline-offset-4"
      >
        {t("guruPageBackToSlides")}
      </button>

      <p className="mt-12 text-[12px] leading-[19px] text-[var(--text-muted)]" lang={lang}>
        {t("guruDisclaimer")}
      </p>

      {storyOpen ? <GuruStory onClose={() => setStoryOpen(false)} /> : null}
    </div>
  );
}
