import type { Metadata } from "next";
import { VerseContent, verseMetadata, verseStaticParams } from "@/app/sloka/[id]/verse-content";

type Props = { params: { id: string } };

// Same static + ISR config as the English verse page (app/sloka/[id]).
export const dynamic = "force-static";
export const revalidate = 86400;
export const dynamicParams = false;

export async function generateStaticParams() {
  return verseStaticParams();
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return verseMetadata(params.id, "hi");
}

export default function HindiSlokaPage({ params }: Props) {
  return <VerseContent id={params.id} lang="hi" />;
}
