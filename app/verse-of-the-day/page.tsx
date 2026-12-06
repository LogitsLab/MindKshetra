import type { Metadata } from "next";
import { VotdContent, votdMetadata } from "./votd-content";

// Matches the home page's cadence so the two surfaces rotate together.
// force-static: the content layer's DB fetches are no-store, which would
// otherwise keep this page dynamic despite the revalidate window.
// The Hindi twin (app/hi/verse-of-the-day) repeats this config.
export const dynamic = "force-static";
export const revalidate = 3600;

export async function generateMetadata(): Promise<Metadata> {
  return votdMetadata("en");
}

export default function VerseOfTheDayPage() {
  return <VotdContent />;
}
