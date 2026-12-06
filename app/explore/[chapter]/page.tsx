import type { Metadata } from "next";
import { ChapterContent, chapterMetadata, chapterStaticParams } from "./chapter-content";

type Props = { params: { chapter: string } };

// Chapter content is immutable; pre-render all 18 for instant navigation.
// force-static: see app/sloka/[id]/page.tsx — no-store DB fetches otherwise
// demote the prerender silently. The Hindi twin repeats this config.
export const dynamic = "force-static";
export const revalidate = 86400;
// Every valid id is prerendered above; anything else is a real 404 from the
// router (it used to render on demand as a cached 200 + noindex soft 404).
export const dynamicParams = false;

export async function generateStaticParams() {
  return chapterStaticParams();
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return chapterMetadata(params.chapter, "en");
}

export default function ChapterPage({ params }: Props) {
  return <ChapterContent chapter={params.chapter} lang="en" />;
}
