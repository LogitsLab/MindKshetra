import type { Metadata } from "next";
import { notFound } from "next/navigation";
import JsonLd from "@/components/JsonLd";
import MoodDetailClient from "@/components/MoodDetailClient";
import type { AppLang } from "@/lib/i18n/dictionary";
import { toHindiPath } from "@/lib/i18n-routes";
import { moodSeo } from "@/lib/mood-seo";
import { getAllMoods, getMoodById } from "@/lib/moods";
import {
  breadcrumbNode,
  pageMetadata,
  publisherRef,
  SCHEMA_IDS,
} from "@/lib/seo";
import { absoluteUrl } from "@/lib/site";
import { formatVerseRef, metaDescription, toCardSloka } from "@/lib/sloka-utils";
import { getSlokasByTags } from "@/lib/slokas";
import type { Mood } from "@/lib/types";

/** A mood page, shared by /mood/[id] and its Hindi twin /hi/mood/[id]. */

export async function moodStaticParams() {
  const moods = await getAllMoods();
  return moods.map((mood) => ({ id: mood.id }));
}

/**
 * The fallbacks cover a mood added to the database before its copy is
 * written in lib/mood-seo.ts.
 */
function moodCopy(mood: Mood, lang: AppLang) {
  const seo = moodSeo(mood.id);
  if (lang === "hi") {
    const title = seo?.titleHi ?? `${mood.labelHi} मन के लिए भगवद्गीता के श्लोक`;
    return {
      title,
      heading: title,
      description:
        seo?.descriptionHi ??
        metaDescription(`${title}, संस्कृत, हिंदी और अंग्रेज़ी अर्थ सहित।`),
    };
  }
  const fallback = `Bhagavad Gita verses for ${mood.label.toLowerCase()}`;
  return {
    title: seo?.title ?? fallback,
    heading: seo?.heading ?? fallback,
    description:
      seo?.description ??
      metaDescription(
        `Bhagavad Gita verses for when you feel ${mood.label.toLowerCase()}, with Sanskrit, Hindi and English meaning.`
      ),
  };
}

/**
 * Mood pages are the product's front door for search — people arrive typing
 * how they feel, not a verse number.
 */
export async function moodMetadata(id: string, lang: AppLang): Promise<Metadata> {
  const mood = await getMoodById(id);
  if (!mood) notFound();

  const copy = moodCopy(mood, lang);
  return pageMetadata({
    title: copy.title,
    description: copy.description,
    path: `/mood/${mood.id}`,
    lang,
  });
}

export async function MoodContent({ id, lang }: { id: string; lang: AppLang }) {
  const mood = await getMoodById(id);
  if (!mood) notFound();

  const hi = lang === "hi";
  const at = (path: string) => (hi ? toHindiPath(path) : path);
  const slokas = (await getSlokasByTags(mood.tags)).slice(0, 40);
  const seo = moodSeo(mood.id);
  const path = at(`/mood/${mood.id}`);
  const pageUrl = absoluteUrl(path);
  const name = moodCopy(mood, lang).heading;

  return (
    <>
      <JsonLd
        graph={[
          {
            "@type": "CollectionPage",
            "@id": `${pageUrl}#webpage`,
            url: pageUrl,
            name,
            inLanguage: lang,
            isPartOf: { "@id": SCHEMA_IDS.website() },
            breadcrumb: { "@id": `${pageUrl}#breadcrumb` },
            publisher: publisherRef(),
            mainEntity: {
              "@type": "ItemList",
              numberOfItems: slokas.length,
              itemListElement: slokas.map((s, i) => ({
                "@type": "ListItem",
                position: i + 1,
                name: `${hi ? "भगवद्गीता" : "Bhagavad Gita"} ${formatVerseRef(s)}`,
                url: absoluteUrl(at(`/sloka/${s.id}`)),
              })),
            },
          },
          breadcrumbNode(path, [
            { name: "MindKshetra", path: at("/") },
            {
              name: hi ? "मन के हर भाव के लिए श्लोक" : "Verses for how you feel",
              path: at("/mood"),
            },
            { name },
          ]),
        ]}
      />
      <MoodDetailClient
        mood={mood}
        slokas={slokas.map(toCardSloka)}
        heading={seo?.heading}
        headingHi={seo?.titleHi}
        pathId={seo?.pathId}
        showCare={seo?.care ?? false}
      />
    </>
  );
}
