import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ChapterProgressBridge from "@/components/ChapterProgressBridge";
import JsonLd from "@/components/JsonLd";
import { chapterRomanizedName, getChapterMeta } from "@/lib/chapters";
import type { AppLang } from "@/lib/i18n/dictionary";
import { toHindiPath } from "@/lib/i18n-routes";
import {
  breadcrumbNode,
  chapterSeoDescription,
  chapterSeoDescriptionHi,
  chapterSeoTitle,
  chapterSeoTitleHi,
  gitaBookNode,
  pageMetadata,
  publisherRef,
  SCHEMA_IDS,
} from "@/lib/seo";
import { absoluteUrl } from "@/lib/site";
import { formatVerseRef, toCardSloka } from "@/lib/sloka-utils";
import { getChapters, getSlokasByChapter } from "@/lib/slokas";

/** A chapter page, shared by /explore/[chapter] and /hi/explore/[chapter]. */

export async function chapterStaticParams() {
  const chapters = await getChapters();
  return chapters.map((chapter) => ({ chapter: String(chapter) }));
}

/**
 * Titles lead with "Bhagavad Gita Chapter N" and the romanised Sanskrit name
 * searchers use ("Sankhya Yoga"); the English name ("Transcendental
 * Knowledge") reached 93 characters on some chapters and nobody searches it.
 * The Hindi twin leads with the Sanskrit name in Devanagari ("सांख्ययोग").
 */
export function chapterMetadata(rawChapter: string, lang: AppLang): Metadata {
  const meta = getChapterMeta(Number(rawChapter));
  if (!meta) notFound();

  const hi = lang === "hi";
  return pageMetadata({
    title: hi
      ? chapterSeoTitleHi(meta.number, meta.name_sanskrit)
      : chapterSeoTitle(meta.number, chapterRomanizedName(meta)),
    description: hi
      ? chapterSeoDescriptionHi({
          chapter: meta.number,
          sanskritName: meta.name_sanskrit,
          nameHi: meta.name_hi,
          versesCount: meta.verses_count,
          moralHi: meta.moral_hi,
        })
      : chapterSeoDescription({
          chapter: meta.number,
          romanizedName: chapterRomanizedName(meta),
          name: meta.name,
          versesCount: meta.verses_count,
          moral: meta.moral,
        }),
    path: `/explore/${meta.number}`,
    lang,
    type: "article",
  });
}

export async function ChapterContent({
  chapter: rawChapter,
  lang,
}: {
  chapter: string;
  lang: AppLang;
}) {
  const chapter = Number(rawChapter);
  const chapters = await getChapters();
  if (!Number.isInteger(chapter) || !chapters.includes(chapter)) {
    notFound();
  }

  const hi = lang === "hi";
  const at = (path: string) => (hi ? toHindiPath(path) : path);
  const meta = getChapterMeta(chapter);
  const slokas = await getSlokasByChapter(chapter);
  const path = at(`/explore/${chapter}`);
  const pageUrl = absoluteUrl(path);
  const chapterName = hi
    ? meta
      ? `अध्याय ${chapter}: ${meta.name_sanskrit}`
      : `अध्याय ${chapter}`
    : meta
      ? `Chapter ${chapter}: ${chapterRomanizedName(meta)}`
      : `Chapter ${chapter}`;
  const pageName = meta
    ? hi
      ? chapterSeoTitleHi(chapter, meta.name_sanskrit)
      : chapterSeoTitle(chapter, chapterRomanizedName(meta))
    : chapterName;
  const summary = hi ? meta?.summary_hi || meta?.summary : meta?.summary;

  return (
    <>
      <JsonLd
        graph={[
          {
            "@type": "CollectionPage",
            "@id": `${pageUrl}#webpage`,
            url: pageUrl,
            name: pageName,
            inLanguage: lang,
            isPartOf: { "@id": SCHEMA_IDS.website() },
            breadcrumb: { "@id": `${pageUrl}#breadcrumb` },
            mainEntity: { "@id": `${pageUrl}#chapter` },
            publisher: publisherRef(),
          },
          {
            "@type": "Chapter",
            "@id": `${pageUrl}#chapter`,
            name: chapterName,
            ...(meta
              ? {
                  alternateName: hi
                    ? [chapterRomanizedName(meta), meta.name]
                    : [meta.name, meta.name_sanskrit],
                }
              : {}),
            position: chapter,
            url: pageUrl,
            ...(summary ? { abstract: summary } : {}),
            isPartOf: { "@id": gitaBookNode()["@id"] },
            hasPart: slokas.map((s) => ({
              "@type": "CreativeWork",
              "@id": `${absoluteUrl(at(`/sloka/${s.id}`))}#verse`,
              name: `${hi ? "भगवद्गीता" : "Bhagavad Gita"} ${formatVerseRef(s)}`,
              position: s.verse_number,
              url: absoluteUrl(at(`/sloka/${s.id}`)),
            })),
          },
          gitaBookNode(),
          breadcrumbNode(path, [
            { name: "MindKshetra", path: at("/") },
            { name: hi ? "भगवद्गीता" : "Bhagavad Gita", path: at("/explore") },
            { name: chapterName },
          ]),
        ]}
      />
      <ChapterProgressBridge
        chapter={chapter}
        meta={meta}
        slokas={slokas.map(toCardSloka)}
      />
    </>
  );
}
