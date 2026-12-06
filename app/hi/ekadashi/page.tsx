import type { Metadata } from "next";
import { EkadashiIndexRoute, ekadashiIndexMeta } from "@/components/festival/ekadashiRoutes";

/**
 * Hindi twin of /ekadashi: the same view, forced to Hindi. Same engine and
 * cadence as the English route (see app/ekadashi/page.tsx).
 */
export const dynamic = "force-static";
export const revalidate = 86400;

export function generateMetadata(): Metadata {
  return ekadashiIndexMeta("hi");
}

export default function EkadashiHindiPage() {
  return <EkadashiIndexRoute lang="hi" />;
}
