import type { Metadata } from "next";
import {
  ChapterContent,
  chapterMetadata,
  chapterStaticParams,
} from "@/app/explore/[chapter]/chapter-content";

type Props = { params: { chapter: string } };

// Same static + ISR config as the English chapter page (app/explore/[chapter]).
export const dynamic = "force-static";
export const revalidate = 86400;
export const dynamicParams = false;

export async function generateStaticParams() {
  return chapterStaticParams();
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return chapterMetadata(params.chapter, "hi");
}

export default function HindiChapterPage({ params }: Props) {
  return <ChapterContent chapter={params.chapter} lang="hi" />;
}
