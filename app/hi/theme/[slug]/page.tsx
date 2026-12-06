import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  ThemeDetailRoute,
  themeDetailMetadata,
  themeStaticParams,
} from "@/components/theme/routes";
import { getThemeBySlug } from "@/lib/themes";

type Props = { params: { slug: string } };

// Hindi twin of /theme/[slug]: the same view, forced to Hindi regardless of
// the reader's UI language, so the Hindi copy is in the prerendered HTML.
// force-static: see app/sloka/[id]/page.tsx.
export const dynamic = "force-static";
export const revalidate = 86400;
export const dynamicParams = false;

export function generateStaticParams() {
  return themeStaticParams();
}

export function generateMetadata({ params }: Props): Metadata {
  const meta = themeDetailMetadata(params.slug, "hi");
  if (!meta) notFound();
  return meta;
}

export default function HindiThemePage({ params }: Props) {
  const theme = getThemeBySlug(params.slug);
  if (!theme) notFound();
  return <ThemeDetailRoute theme={theme} lang="hi" />;
}
