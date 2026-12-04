import type { Metadata } from "next";
import TodayPageClient from "@/components/home/TodayPageClient";
import { getFeaturedVerse } from "@/lib/featured-verse";
import { pageMetadata } from "@/lib/seo";

// Like "/": nothing is per-user on the server (the greeting, streak and
// practice load in the browser), and the hourly revalidate rolls the verse
// over with the home page.
export const dynamic = "force-static";
export const revalidate = 3600;

// A personal page: the home page is the one search engines should show.
export const metadata: Metadata = pageMetadata({
  title: "Today",
  description:
    "Today's verse, today's practice and today's sky: the tithi, nakshatra, sunrise, sunset and Rahu kaal where you are.",
  path: "/today",
  noindex: true,
});

export default async function TodayPage() {
  return <TodayPageClient featured={await getFeaturedVerse()} />;
}
