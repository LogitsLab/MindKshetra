import type { Metadata } from "next";
import { moodIndexMetadata } from "./mood-index-meta";
import MoodPageClient from "./MoodPageClient";

// Server wrapper so this route can export metadata; the page itself is the
// client component next to it.
export const metadata: Metadata = moodIndexMetadata("en");

export default function Page() {
  return <MoodPageClient />;
}
