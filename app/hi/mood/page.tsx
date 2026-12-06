import type { Metadata } from "next";
import { moodIndexMetadata } from "@/app/mood/mood-index-meta";
import MoodPageClient from "@/app/mood/MoodPageClient";

export const metadata: Metadata = moodIndexMetadata("hi");

export default function HindiMoodPage() {
  return <MoodPageClient />;
}
