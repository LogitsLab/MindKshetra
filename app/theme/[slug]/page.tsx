import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  ThemeDetailRoute,
  themeDetailMetadata,
  themeStaticParams,
} from "@/components/theme/routes";
import { getThemeBySlug } from "@/lib/themes";

type Props = { params: { slug: string } };

// One page per verse tag (26), prerendered.
// force-static: see app/sloka/[id]/page.tsx — no-store DB fetches otherwise
// demote the prerender silently.
export const dynamic = "force-static";
export const revalidate = 86400;
// Every valid slug is prerendered; anything else is a real 404 from the router.
export const dynamicParams = false;

export function generateStaticParams() {
  return themeStaticParams();
}

export function generateMetadata({ params }: Props): Metadata {
  const meta = themeDetailMetadata(params.slug, "en");
  if (!meta) notFound();
  return meta;
}

export default function ThemePage({ params }: Props) {
  const theme = getThemeBySlug(params.slug);
  if (!theme) notFound();
  return <ThemeDetailRoute theme={theme} lang="en" />;
}
