import type { Metadata } from "next";
import ExploreProgressBridge from "@/components/ExploreProgressBridge";
import JsonLd from "@/components/JsonLd";
import { chapterRomanizedName, getChapterMetas } from "@/lib/chapters";
import type { AppLang } from "@/lib/i18n/dictionary";
import { toHindiPath } from "@/lib/i18n-routes";
import {
  breadcrumbNode,
  gitaBookNode,
  pageMetadata,
  publisherRef,
} from "@/lib/seo";
import { absoluteUrl } from "@/lib/site";

/** The chapter index, shared by /explore and its Hindi twin /hi/explore. */

const COPY = {
  en: {
    title: "Bhagavad Gita: all 18 chapters and 701 verses",
    description:
      "Read the Bhagavad Gita chapter by chapter, with Sanskrit, IAST transliteration, Hindi and English translation and word-by-word meaning for all 701 verses.",
    book: "Bhagavad Gita",
  },
  hi: {
    title: "भगवद्गीता: सभी 18 अध्याय और 701 श्लोक",
    description:
      "भगवद्गीता को अध्याय दर अध्याय पढ़ें: सभी 701 श्लोक संस्कृत, IAST लिप्यंतरण, हिंदी और अंग्रेज़ी अनुवाद और शब्द-दर-शब्द अर्थ के साथ।",
    book: "भगवद्गीता",
  },
} as const;

export function exploreMetadata(lang: AppLang): Metadata {
  const copy = COPY[lang];
  return pageMetadata({
    title: copy.title,
    description: copy.description,
    path: "/explore",
    lang,
  });
}

export function ExploreContent({ lang }: { lang: AppLang }) {
  const chapters = getChapterMetas();
  const hi = lang === "hi";
  const at = (path: string) => (hi ? toHindiPath(path) : path);
  const copy = COPY[lang];
  const pageUrl = absoluteUrl(at("/explore"));

  return (
    <>
      <JsonLd
        graph={[
          {
            "@type": "CollectionPage",
            "@id": `${pageUrl}#webpage`,
            url: pageUrl,
            name: copy.title,
            inLanguage: lang,
            isPartOf: { "@id": `${absoluteUrl()}/#website` },
            about: { "@id": gitaBookNode()["@id"] },
            breadcrumb: { "@id": `${pageUrl}#breadcrumb` },
            publisher: publisherRef(),
          },
          {
            ...gitaBookNode(),
            hasPart: chapters.map((c) => ({
              "@type": "Chapter",
              "@id": `${absoluteUrl(at(`/explore/${c.number}`))}#chapter`,
              position: c.number,
              name: hi
                ? `अध्याय ${c.number}: ${c.name_sanskrit}`
                : `Chapter ${c.number}: ${chapterRomanizedName(c)}`,
              alternateName: hi
                ? [chapterRomanizedName(c), c.name]
                : [c.name, c.name_sanskrit],
              url: absoluteUrl(at(`/explore/${c.number}`)),
            })),
          },
          breadcrumbNode(at("/explore"), [
            { name: "MindKshetra", path: at("/") },
            { name: copy.book },
          ]),
        ]}
      />
      {/* No outer Suspense: the bridge has its own, and ExploreSearch is the
          only URL reader, inside its own boundary. */}
      <ExploreProgressBridge chapters={chapters} />
    </>
  );
}
