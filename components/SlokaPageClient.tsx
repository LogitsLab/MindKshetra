"use client";

import Image from "next/image";
import Link from "next/link";
import { Icon } from "@/components/Icon";
import SlokaDetail from "@/components/SlokaDetail";
import { useLanguage, useLocalizedHref } from "@/components/LanguageProvider";
import { chapterTitle, getChapterMetas, type ChapterMeta } from "@/lib/chapters";
import type { VerseCredits } from "@/lib/commentary-sources";
import type { Sloka } from "@/lib/types";
import type {
  MoodLink,
  RelatedVersePreview,
  TeachingPassage,
} from "@/lib/sloka-utils";

type Props = {
  sloka: Sloka;
  chapterMeta?: ChapterMeta;
  prev?: Sloka | null;
  next?: Sloka | null;
  passage?: TeachingPassage | null;
  related?: RelatedVersePreview[];
  popularName?: string;
  credits?: VerseCredits;
  moodLinks?: MoodLink[];
  /** "h2" where the page already has its own H1 (verse of the day). */
  headingLevel?: "h1" | "h2";
};

export default function SlokaPageClient({
  sloka,
  chapterMeta,
  prev,
  next,
  passage,
  related,
  popularName,
  credits,
  moodLinks,
  headingLevel,
}: Props) {
  const { lang } = useLanguage();
  const localize = useLocalizedHref();
  const tr = (en: string, hi: string) => (lang === "hi" ? hi : en);
  const ref = `${sloka.chapter}.${sloka.verse_number}`;
  const alongside = (related ?? []).slice(0, 3);
  const askHref = `/madhav?new=1&sloka=${sloka.id}`;

  /* Design v3 (Verse board): chapters on the left, the verse in the middle,
     Ask Madhav and verses to read alongside on the right. Below xl the rails
     fold away and the reading column takes the width. */
  return (
    <div className="pb-10 pt-6 lg:pt-10 xl:grid xl:grid-cols-[216px_minmax(0,1fr)_300px] xl:gap-12">
      <nav aria-label={tr("Chapters", "अध्याय")} className="hidden xl:block xl:pt-[136px]">
        <p className="t-label mb-2">{tr("Chapters", "अध्याय")}</p>
        <ol className="space-y-0.5">
          {getChapterMetas().map((c) => {
            const here = c.number === sloka.chapter;
            return (
              <li key={c.number}>
                <Link
                  href={localize(`/explore/${c.number}`)}
                  aria-current={here ? "page" : undefined}
                  className={`flex gap-3 rounded-[12px] px-3 py-2 text-[15px] leading-5 transition ${
                    here
                      ? "bg-[var(--brass-tint)] font-semibold text-[var(--text)]"
                      : "text-[var(--text-soft)] hover:bg-[var(--surface-hover)]"
                  }`}
                >
                  <span className={`w-5 flex-none text-right ${here ? "text-[var(--brass-soft)]" : "text-[var(--text-muted)]"}`}>
                    {c.number}
                  </span>
                  <span className="min-w-0">{chapterTitle(c, lang)}</span>
                </Link>
              </li>
            );
          })}
        </ol>
      </nav>

      <div className="min-w-0">
        <SlokaDetail
          sloka={sloka}
          chapterMeta={chapterMeta}
          prev={prev}
          next={next}
          passage={passage}
          related={related}
          popularName={popularName}
          credits={credits}
          moodLinks={moodLinks}
          headingLevel={headingLevel}
        />
      </div>

      <aside className="hidden xl:block xl:pt-[136px]" aria-label={tr("Alongside this verse", "इस श्लोक के साथ")}>
        <div className="sticky top-[100px] space-y-5">
          <div className="card p-5">
            <h2 className="t-section">{tr("Ask Madhav", "माधव से पूछें")}</h2>
            <Link href={askHref} rel="nofollow" className="mt-3 flex items-center gap-3">
              <Image
                src="/brand/madhav.jpg"
                alt=""
                width={48}
                height={48}
                className="h-12 w-12 flex-none rounded-full object-cover shadow-[0_0_0_1px_var(--brass-outline)]"
              />
              <span className="min-w-0 flex-1">
                <span className="t-head block">{tr(`About ${ref}`, `${ref} के बारे में`)}</span>
                <span className="t-caption block">
                  {tr("Every answer names the verses it uses.", "हर जवाब में उन श्लोकों का नाम होता है जिन पर वह टिका है।")}
                </span>
              </span>
              <Icon name="chevronRight" size={20} color="var(--text-muted)" />
            </Link>
          </div>
          {alongside.length ? (
            <div className="card p-5">
              <h2 className="t-section">{tr("Read alongside", "साथ में पढ़ें")}</h2>
              <ul className="mt-4 space-y-3">
                {alongside.map((r) => (
                  <li key={r.id}>
                    <Link
                      href={localize(`/sloka/${r.id}`)}
                      className="block rounded-[16px] p-4 shadow-[inset_0_0_0_1px_var(--card-edge)] transition hover:bg-[var(--surface-hover)]"
                    >
                      <span className="block text-[13px] font-semibold leading-[18px] text-[var(--brass-soft)]">
                        {tr("Gita", "गीता")} {r.chapter}.{r.verse_number}
                      </span>
                      <span className="mt-1.5 block text-[15px] leading-[22px] text-[var(--text-soft)]">
                        {lang === "hi" ? r.previewHi : r.previewEn}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      </aside>
    </div>
  );
}
