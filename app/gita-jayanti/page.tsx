import type { Metadata } from "next";
import JsonLd from "@/components/JsonLd";
import GitaJayantiView from "@/components/festival/GitaJayantiView";
import {
  gitaJayantiGraph,
  gitaJayantiMetadata,
} from "@/components/festival/gitaJayantiSeo";
import { gitaReadingPlan, nextGitaJayanti } from "@/lib/gita-jayanti";

/**
 * Gita Jayanti: the next date (computed by the festival engine for New Delhi,
 * the /panchang default sky) and the 18-day reading plan. The date is in the
 * HTML, not fetched after hydration. A daily revalidate moves the page to the
 * next year's date the day after the festival. Needs ./ephemeris traced for
 * this route (next.config.mjs), or the regeneration runs under Moshier.
 */
export const dynamic = "force-static";
export const revalidate = 86400;

export function generateMetadata(): Metadata {
  return gitaJayantiMetadata("en", nextGitaJayanti());
}

export default function GitaJayantiPage() {
  const date = nextGitaJayanti();
  const plan = gitaReadingPlan();
  return (
    <>
      <JsonLd graph={gitaJayantiGraph("en", date, plan)} />
      {/* No lang: follows the reader's preference, so Hindi readers here
          still read Hindi. /hi/gita-jayanti forces it. */}
      <GitaJayantiView date={date} plan={plan} />
    </>
  );
}
