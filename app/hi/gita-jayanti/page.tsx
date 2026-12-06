import type { Metadata } from "next";
import JsonLd from "@/components/JsonLd";
import GitaJayantiView from "@/components/festival/GitaJayantiView";
import {
  gitaJayantiGraph,
  gitaJayantiMetadata,
} from "@/components/festival/gitaJayantiSeo";
import { gitaReadingPlan, nextGitaJayanti } from "@/lib/gita-jayanti";

/**
 * Hindi twin of /gita-jayanti: the same view, forced to Hindi, so Hindi
 * searchers land on Hindi HTML whatever their stored preference. Same date
 * engine and cadence as the English route (see app/gita-jayanti/page.tsx).
 */
export const dynamic = "force-static";
export const revalidate = 86400;

export function generateMetadata(): Metadata {
  return gitaJayantiMetadata("hi", nextGitaJayanti());
}

export default function GitaJayantiHindiPage() {
  const date = nextGitaJayanti();
  const plan = gitaReadingPlan();
  return (
    <>
      <JsonLd graph={gitaJayantiGraph("hi", date, plan)} />
      <GitaJayantiView date={date} plan={plan} lang="hi" />
    </>
  );
}
