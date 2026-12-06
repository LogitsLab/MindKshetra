import type { Metadata } from "next";
import { VotdContent, votdMetadata } from "@/app/verse-of-the-day/votd-content";

// Same static + hourly ISR config as the English page (app/verse-of-the-day).
export const dynamic = "force-static";
export const revalidate = 3600;

export async function generateMetadata(): Promise<Metadata> {
  return votdMetadata("hi");
}

export default function HindiVerseOfTheDayPage() {
  return <VotdContent />;
}
