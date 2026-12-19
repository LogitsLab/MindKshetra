"use client";

import Image from "next/image";
import { useLanguage } from "@/components/LanguageProvider";
import { INVOCATION } from "@/lib/guru-story";

/**
 * /guru — gratitude, not a profile. The dedication comes first and the
 * biography serves it, so the page opens with the bow rather than arriving
 * at it. Mirrors app/guru.tsx in MindKshetra-app.
 *
 * The hero is bespoke rather than ImmersiveHero: that component's eyebrow is
 * uppercased and letter-spaced, which breaks Devanagari conjuncts, and the
 * invocation has to sit in the hero.
 */
const OS_ME = "https://os.me";

export default function GuruClient() {
  const { t } = useLanguage();

  const brief = [
    [t("guruBornLabel"), t("guruBornValue")],
    [t("guruRenouncedLabel"), t("guruRenouncedValue")],
    [t("guruSadhanaLabel"), t("guruSadhanaValue")],
    [t("guruMeditationLabel"), t("guruMeditationValue")],
    [t("guruBooksLabel"), t("guruBooksValue")],
    [t("guruAshramLabel"), t("guruAshramValue")],
  ];

  return (
    <div className="pb-10">
      <section className="relative mb-10 aspect-[3/2] max-h-[46rem] w-full overflow-hidden">
        <Image
          src="/brand/guru-1024.jpg"
          alt=""
          fill
          priority
          sizes="100vw"
          className="object-cover"
          style={{ objectPosition: "50% 12%" }}
        />
        <div
          aria-hidden
          className="absolute inset-0"
          style={{
            background:
              // Fixed dark, not var(--void): the painting is dark in both
              // themes, so fading to the light-theme page colour would put
              // the invocation on cream and lose it.
              "linear-gradient(to bottom, rgba(7,9,15,0.45) 0%, rgba(7,9,15,0) 30%, rgba(7,9,15,0.62) 72%, rgba(7,9,15,0.94) 100%)",
          }}
        />
        <div className="absolute inset-x-0 bottom-10 text-center">
          {/* Sanskrit: never uppercased, never letter-spaced. */}
          <p
            lang="sa"
            // #e2c45a, not var(--brass-soft): this text sits on the painting,
            // not on the page, so it must not follow the theme.
            className="font-devanagari text-[clamp(1.3rem,3vw,1.9rem)] leading-[1.6] text-[#e2c45a]"
          >
            {INVOCATION}
          </p>
          <p className="mt-1 text-sm text-white/75">{t("guruGloss")}</p>
        </div>
      </section>

      <div className="mx-auto max-w-4xl px-6">
        <h1 className="font-display text-[clamp(2rem,4vw,2.75rem)] leading-tight text-[var(--text)]">
          {t("guruTitle")}
        </h1>

        <div className="mt-7 border border-[var(--brass-outline)] bg-[var(--brass-tint)] p-6">
          <p className="text-[var(--text-soft)]">{t("guruDedication1")}</p>
          <p className="mt-3 text-[var(--text-soft)]">{t("guruDedication2")}</p>
          <p className="mt-3 text-[var(--text-soft)]">{t("guruDedication3")}</p>
        </div>
        <p className="mt-3 text-right text-sm text-[var(--text-muted)]">MindKshetra</p>

        <div className="mt-10 flex flex-wrap gap-10">
          <div className="min-w-0 flex-[999_1_28rem]">
            <p className="text-[var(--text-soft)]">{t("guruBio1")}</p>
            <p className="mt-4 text-[var(--text-soft)]">{t("guruBio2")}</p>
          </div>

          <div className="min-w-0 flex-[1_1_18rem]">
            <p className="eyebrow text-[var(--brass)]">{t("guruBriefTitle")}</p>
            <dl className="mt-3">
              {brief.map(([label, value]) => (
                <div
                  key={label}
                  className="flex gap-4 border-b border-[var(--hairline)] py-3 last:border-b-0"
                >
                  <dt className="w-28 shrink-0 text-sm font-medium text-[var(--text)]">
                    {label}
                  </dt>
                  <dd className="text-sm text-[var(--text-muted)]">{value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>

        <div className="mt-10 flex flex-wrap gap-5">
          <a
            href={OS_ME}
            target="_blank"
            rel="noreferrer"
            className="min-w-0 flex-[1_1_20rem] border border-[var(--line)] bg-[var(--field)] p-5 transition hover:border-[var(--brass-outline)]"
          >
            <span className="block font-medium text-[var(--text)]">os.me</span>
            <span className="mt-1 block text-sm text-[var(--text-muted)]">
              {t("guruOsMe")}
            </span>
          </a>
          <p className="min-w-0 flex-[1_1_20rem] border border-[var(--line)] p-5 text-sm leading-relaxed text-[var(--text-soft)]">
            {t("guruDisclaimer")}
          </p>
        </div>
      </div>
    </div>
  );
}
