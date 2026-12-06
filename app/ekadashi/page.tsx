import type { Metadata } from "next";
import { EkadashiIndexRoute, ekadashiIndexMeta } from "@/components/festival/ekadashiRoutes";

/**
 * The Ekadashis still ahead this year and all of next year, computed by the
 * festival engine for New Delhi (the /panchang default sky) at render time,
 * so the dates are in the HTML. A daily revalidate moves the "next" marker
 * along. Needs ./ephemeris traced for this route (next.config.mjs), or the
 * regeneration runs under Moshier.
 */
export const dynamic = "force-static";
export const revalidate = 86400;

export function generateMetadata(): Metadata {
  return ekadashiIndexMeta("en");
}

export default function EkadashiPage() {
  // No forced lang: follows the reader's preference. /hi/ekadashi forces it.
  return <EkadashiIndexRoute lang="en" />;
}
