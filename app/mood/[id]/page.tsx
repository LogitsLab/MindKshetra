import type { Metadata } from "next";
import { MoodContent, moodMetadata, moodStaticParams } from "./mood-content";

type Props = { params: { id: string } };

// Mood pages derive from static tag data; pre-render all 18.
// force-static: see app/sloka/[id]/page.tsx — no-store DB fetches otherwise
// demote the prerender silently. The Hindi twin repeats this config.
export const dynamic = "force-static";
export const revalidate = 86400;
// Every valid id is prerendered above; anything else is a real 404 from the
// router (it used to render on demand as a cached 200 + noindex soft 404).
export const dynamicParams = false;

export async function generateStaticParams() {
  return moodStaticParams();
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return moodMetadata(params.id, "en");
}

export default function MoodDetailPage({ params }: Props) {
  return <MoodContent id={params.id} lang="en" />;
}
