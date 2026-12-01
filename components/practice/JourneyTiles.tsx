"use client";

import Image from "next/image";
import Link from "next/link";
import { useLanguage } from "@/components/LanguageProvider";

/**
 * "Your journeys": today's practice and a seven-day path, as two painted
 * tiles. Shared by Practice (the hub) and Today (under today's practice).
 * `done` turns the first tile into the gentle next step once today's
 * practice is complete.
 */
export default function JourneyTiles({ done = false }: { done?: boolean }) {
  const { lang } = useLanguage();
  const tr = (en: string, hi: string) => (lang === "hi" ? hi : en);
  const tiles = [
    done
      ? {
          href: "/meditation",
          img: "/images/web/sadhana-2x1.jpg",
          kicker: tr("Done for today ✓", "आज का अभ्यास हो गया ✓"),
          title: tr("Sit a little longer", "थोड़ा और बैठें"),
        }
      : {
          href: "/sadhana",
          img: "/images/web/sadhana-2x1.jpg",
          kicker: tr("Today · 8 min", "आज · 8 मिनट"),
          title: tr("Today’s practice", "आज का अभ्यास"),
        },
    {
      href: "/paths/anxiety-7",
      img: "/images/web/mood-2x1.jpg",
      kicker: tr("Seven days", "सात दिन"),
      title: tr("Seven days with anxiety", "चिंता के साथ सात दिन"),
    },
  ];
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {tiles.map((j) => (
        <Link key={j.href} href={j.href} className="relative flex h-[172px] items-end overflow-hidden rounded-[20px] bg-[#0c1418] text-[#f6f3ec]">
          <Image src={j.img} alt="" fill sizes="(min-width: 640px) 380px, 100vw" className="object-cover" />
          <span aria-hidden className="absolute inset-0 bg-gradient-to-b from-transparent via-[rgba(7,9,15,0.25)] to-[rgba(7,9,15,0.85)]" />
          <span className="relative p-4">
            <span className="block text-[13px] font-semibold leading-[18px] text-[#e9cd6a]">{j.kicker}</span>
            <span className="mt-0.5 block font-display text-[18px] font-semibold leading-6">{j.title}</span>
          </span>
        </Link>
      ))}
    </div>
  );
}
