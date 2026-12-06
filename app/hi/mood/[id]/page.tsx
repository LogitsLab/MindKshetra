import type { Metadata } from "next";
import { MoodContent, moodMetadata, moodStaticParams } from "@/app/mood/[id]/mood-content";

type Props = { params: { id: string } };

// Same static + ISR config as the English mood page (app/mood/[id]).
export const dynamic = "force-static";
export const revalidate = 86400;
export const dynamicParams = false;

export async function generateStaticParams() {
  return moodStaticParams();
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return moodMetadata(params.id, "hi");
}

export default function HindiMoodDetailPage({ params }: Props) {
  return <MoodContent id={params.id} lang="hi" />;
}
