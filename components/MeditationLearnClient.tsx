"use client";

import Link from "next/link";
import { useLanguage } from "@/components/LanguageProvider";
import MeditationCourse from "@/components/MeditationCourse";
import PracticeSwitch from "@/components/practice/PracticeSwitch";

/**
 * The course was a tab inside Practice. Eleven talks running five and a half
 * hours is a library, not a view of today's practice, so it is its own page:
 * linkable, backed by the back button, and out of the way of the next sit.
 */
export default function MeditationLearnClient() {
  const { lang } = useLanguage();
  const tr = (en: string, hi: string) => (lang === "hi" ? hi : en);

  return (
    <div className="pb-24">
      <h1 className="t-page pt-6 lg:pt-10">{tr("Practice", "अभ्यास")}</h1>
      <PracticeSwitch />

      <Link
        href="/meditation"
        className="link-brass t-body2 mb-6 inline-flex items-center gap-1"
      >
        <span aria-hidden="true">←</span>
        {tr("Back to Meditation", "ध्यान पर वापस")}
      </Link>

      <MeditationCourse />
    </div>
  );
}
