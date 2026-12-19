"use client";

import Image from "next/image";
import type { ReactNode } from "react";

/**
 * Shared field hero for lifestyle surfaces (sādhana, panchang, community…).
 * Matches the meditation / paths hub language: tall image, scrim, brass CTAs.
 */
export default function ImmersiveHero({
  image,
  eyebrow,
  title,
  intro,
  meta,
  actions,
  children,
  compact,
}: {
  image: string;
  eyebrow: string;
  title: string;
  intro?: string;
  meta?: ReactNode;
  actions?: ReactNode;
  children?: ReactNode;
  /** Slightly shorter — for quiet pages like Care. */
  compact?: boolean;
}) {
  return (
    <section className="med-hub__hero page-hero-full relative mb-12 overflow-hidden">
      <Image
        src={image}
        alt=""
        fill
        priority
        sizes="(max-width: 768px) 100vw, 80rem"
        className="object-cover object-center"
      />
      <div className="med-hub__hero-scrim absolute inset-0" aria-hidden />
      <div
        /* Full-bleed now, so the hero's own words must land on the same grid
           as the page content below it — the container maths here mirrors
           <main> exactly. Without this the title sat at 48 and everything
           under it at 120. */
        className={`relative z-10 mx-auto flex w-full max-w-[1248px] flex-col justify-end px-5 py-8 sm:px-6 sm:py-10 ${
          compact
            ? "min-h-[18rem] sm:min-h-[20rem]"
            : "min-h-[22rem] sm:min-h-[26rem]"
        }`}
      >
        <p className="text-[11px] uppercase tracking-[0.22em] text-[var(--brass-soft)]">
          {eyebrow}
        </p>
        <h1 className="mt-3 max-w-xl font-display text-[clamp(2rem,4vw,3.25rem)] leading-[1.05] tracking-[-0.02em] text-white">
          {title}
        </h1>
        {intro ? (
          <p className="mt-3 max-w-lg text-sm font-light leading-relaxed text-white/75 sm:text-base">
            {intro}
          </p>
        ) : null}
        {meta ? <div className="mt-6 max-w-md">{meta}</div> : null}
        {actions ? (
          <div className="mt-8 flex flex-wrap items-end gap-4">{actions}</div>
        ) : null}
        {children}
      </div>
    </section>
  );
}
