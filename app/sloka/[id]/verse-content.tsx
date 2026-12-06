import type { Metadata } from "next";
import { notFound } from "next/navigation";
import JsonLd from "@/components/JsonLd";
import SlokaPageClient from "@/components/SlokaPageClient";
import { chapterRomanizedName, getChapterMeta } from "@/lib/chapters";
import { verseCredits } from "@/lib/commentary-sources";
import type { AppLang } from "@/lib/i18n/dictionary";
import { toHindiPath } from "@/lib/i18n-routes";
import { getAllMoods } from "@/lib/moods";
import {
  breadcrumbNode,
  gitaBookNode,
  pageMetadata,
  publisherRef,
  SCHEMA_IDS,
  verseSeoDescription,
  verseSeoDescriptionHi,
  verseSeoTitle,
  verseSeoTitleHi,
} from "@/lib/seo";
import { absoluteUrl } from "@/lib/site";
import {
  formatVerseRef,
  metaDescription,
  rankRelatedSlokas,
  relatedMoods,
  toRelatedVersePreview,
} from "@/lib/sloka-utils";
import {
  getAdjacentSlokas,
  getAllSlokas,
  getSlokaById,
  getTeachingPassage,
  getSlokasByTags,
} from "@/lib/slokas";
import { versePopularName } from "@/lib/verse-names";

/**
 * The verse page, shared by /sloka/[id] and its Hindi twin /hi/sloka/[id].
 * The route files keep only what Next reads statically (segment config,
 * params) and pass the language in; everything else lives here so the two
 * cannot drift.
 */

export async function verseStaticParams() {
  const all = await getAllSlokas();
  return all.map((sloka) => ({ id: String(sloka.id) }));
}

async function loadSloka(rawId: string) {
  const id = Number(rawId);
  return Number.isInteger(id) ? getSlokaById(id) : undefined;
}

/**
 * Per-verse share cards come from `/api/og/verse/[id]`; image URLs stay
 * relative and `metadataBase` in the root layout makes them absolute.
 */
export async function verseMetadata(rawId: string, lang: AppLang): Promise<Metadata> {
  const sloka = await loadSloka(rawId);
  // notFound() here, not `return {}`: metadata resolves before the root
  // loading boundary streams, so this is what makes a bad id a real 404.
  if (!sloka) notFound();

  const ref = formatVerseRef(sloka);
  const hi = lang === "hi";
  return pageMetadata({
    title: hi
      ? verseSeoTitleHi(sloka.chapter, sloka.verse_number)
      : verseSeoTitle(ref, versePopularName(sloka.chapter, sloka.verse_number)),
    description: hi
      ? verseSeoDescriptionHi(ref, sloka.hindi_translation)
      : verseSeoDescription(ref, sloka.english_translation),
    path: `/sloka/${sloka.id}`,
    lang,
    type: "article",
    image: {
      url: `/api/og/verse/${sloka.id}`,
      alt: hi ? `भगवद्गीता ${ref}` : `Bhagavad Gita ${ref}`,
    },
  });
}

export async function VerseContent({ id: rawId, lang }: { id: string; lang: AppLang }) {
  const sloka = await loadSloka(rawId);
  if (!sloka) notFound();
  const id = sloka.id;
  const hi = lang === "hi";
  const at = (path: string) => (hi ? toHindiPath(path) : path);

  const [{ prev, next }, passage, tagMatches, moods] = await Promise.all([
    getAdjacentSlokas(id),
    getTeachingPassage(id),
    sloka.tags.length > 0 ? getSlokasByTags(sloka.tags) : Promise.resolve([]),
    getAllMoods(),
  ]);

  // Related-verse interlinks ride the static prerender (SEO + engagement):
  // ranked server-side by shared-tag overlap, serialized as slim previews.
  // Verses in this page's teaching passage are already listed there.
  const passageIds = new Set(passage?.verses.map((v) => v.id) ?? []);
  const related = rankRelatedSlokas(
    sloka,
    tagMatches.filter((s) => !passageIds.has(s.id))
  ).map(toRelatedVersePreview);

  const ref = formatVerseRef(sloka);
  const chapterMeta = getChapterMeta(sloka.chapter);
  const popularName = versePopularName(sloka.chapter, sloka.verse_number);
  const credits = verseCredits(sloka.chapter, sloka.verse_number);
  const moodLinks = relatedMoods(sloka, moods);

  const path = at(`/sloka/${id}`);
  const pageUrl = absoluteUrl(path);
  const chapterPath = at(`/explore/${sloka.chapter}`);
  const chapterName = hi
    ? chapterMeta
      ? `अध्याय ${sloka.chapter}: ${chapterMeta.name_sanskrit}`
      : `अध्याय ${sloka.chapter}`
    : chapterMeta
      ? `Chapter ${sloka.chapter}: ${chapterRomanizedName(chapterMeta)}`
      : `Chapter ${sloka.chapter}`;

  /**
   * The page is about a verse of a scripture, not an article MindKshetra
   * wrote, so the main entity is the verse itself, placed in its chapter and
   * in the Bhagavad Gita (Wikidata Q46802). Translation and commentary are
   * credited to their actual authors.
   */
  const graph = [
    {
      "@type": "WebPage",
      "@id": `${pageUrl}#webpage`,
      url: pageUrl,
      name: hi
        ? verseSeoTitleHi(sloka.chapter, sloka.verse_number)
        : verseSeoTitle(ref, popularName),
      description: metaDescription(hi ? sloka.hindi_translation : sloka.english_translation),
      inLanguage: lang,
      isPartOf: { "@id": SCHEMA_IDS.website() },
      breadcrumb: { "@id": `${pageUrl}#breadcrumb` },
      primaryImageOfPage: absoluteUrl(`/api/og/verse/${id}`),
      mainEntity: { "@id": `${pageUrl}#verse` },
      publisher: publisherRef(),
    },
    {
      "@type": "CreativeWork",
      "@id": `${pageUrl}#verse`,
      name: hi ? `भगवद्गीता ${ref}` : `Bhagavad Gita ${ref}`,
      ...(popularName ? { alternateName: popularName } : {}),
      position: sloka.verse_number,
      inLanguage: "sa",
      text: sloka.sanskrit_devanagari,
      isPartOf: {
        "@type": "Chapter",
        "@id": `${absoluteUrl(chapterPath)}#chapter`,
        name: chapterName,
        position: sloka.chapter,
        url: absoluteUrl(chapterPath),
        isPartOf: { "@id": gitaBookNode()["@id"] },
      },
      ...(sloka.tags.length > 0
        ? { keywords: sloka.tags.map((t) => t.replace(/_/g, " ")).join(", ") }
        : {}),
      workTranslation: [
        {
          "@type": "CreativeWork",
          inLanguage: "en",
          text: sloka.english_translation,
          // A modernised adaptation, so "based on" rather than "translator".
          ...(credits.englishTranslation
            ? {
                isBasedOn: {
                  "@type": "CreativeWork",
                  author: { "@type": "Person", name: credits.englishTranslation },
                },
              }
            : {}),
        },
        {
          "@type": "CreativeWork",
          inLanguage: "hi",
          text: sloka.hindi_translation,
          ...(credits.hindiTranslation
            ? { translator: { "@type": "Person", name: credits.hindiTranslation } }
            : {}),
        },
      ],
    },
    gitaBookNode(),
    breadcrumbNode(path, [
      { name: "MindKshetra", path: at("/") },
      { name: hi ? "भगवद्गीता" : "Bhagavad Gita", path: at("/explore") },
      { name: chapterName, path: chapterPath },
      { name: hi ? `श्लोक ${ref}` : `Verse ${ref}` },
    ]),
  ];

  return (
    <>
      <JsonLd graph={graph} />
      <SlokaPageClient
        sloka={sloka}
        chapterMeta={chapterMeta}
        prev={prev}
        next={next}
        passage={passage}
        related={related}
        popularName={popularName}
        credits={credits}
        moodLinks={moodLinks}
      />
    </>
  );
}
