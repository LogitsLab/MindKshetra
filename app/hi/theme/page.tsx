import type { Metadata } from "next";
import { ThemeIndexRoute, themeIndexMetadata } from "@/components/theme/routes";

// Hindi twin of /theme: the same view, forced to Hindi regardless of the
// reader's UI language, so the Hindi copy is in the prerendered HTML.
// force-static: see app/sloka/[id]/page.tsx.
export const dynamic = "force-static";
export const revalidate = 86400;

export const metadata: Metadata = themeIndexMetadata("hi");

export default function HindiThemeIndexPage() {
  return <ThemeIndexRoute lang="hi" />;
}
