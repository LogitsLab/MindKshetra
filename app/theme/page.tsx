import type { Metadata } from "next";
import { ThemeIndexRoute, themeIndexMetadata } from "@/components/theme/routes";

// Static: themes and verse tags change only with a content release.
// force-static: see app/sloka/[id]/page.tsx — no-store DB fetches otherwise
// demote the prerender silently.
export const dynamic = "force-static";
export const revalidate = 86400;

export const metadata: Metadata = themeIndexMetadata("en");

export default function ThemeIndexPage() {
  return <ThemeIndexRoute lang="en" />;
}
