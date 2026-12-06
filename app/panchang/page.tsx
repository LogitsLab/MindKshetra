import type { Metadata } from "next";
import { PanchangContent, panchangMetadata } from "./panchang-content";

/**
 * Hourly ISR keeps today's server-rendered panchang current: the date rolls
 * within an hour of IST midnight, and the client refetches if it lands on a
 * stale render. The Hindi twin (app/hi/panchang) repeats this config.
 */
export const dynamic = "force-static";
export const revalidate = 3600;

export const metadata: Metadata = panchangMetadata("en");

export default function PanchangPage() {
  return <PanchangContent />;
}
