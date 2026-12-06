import type { Metadata } from "next";
import { VerseContent, verseMetadata, verseStaticParams } from "./verse-content";

type Props = { params: { id: string } };

// Verse content is immutable; pre-rendering all 701 pages makes navigation
// (and Link prefetch) instant instead of a cold SSR round-trip per click.
// Progress/favorites are client bridges, so nothing here is per-user.
// force-static: DB-mode content fetches are no-store, which otherwise
// silently demotes these pages to dynamic at build persist time (the route
// table still shows ● but the prerender manifest stays empty).
// The Hindi twin (app/hi/sloka/[id]) repeats this config: Next reads it
// statically from each route file.
export const dynamic = "force-static";
export const revalidate = 86400;
// Every valid id is prerendered above; anything else is a real 404 from the
// router (it used to render on demand as a cached 200 + noindex soft 404).
export const dynamicParams = false;

export async function generateStaticParams() {
  return verseStaticParams();
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return verseMetadata(params.id, "en");
}

export default function SlokaPage({ params }: Props) {
  return <VerseContent id={params.id} lang="en" />;
}
