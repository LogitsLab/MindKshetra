import type { Metadata } from "next";
import HomeV3 from "@/components/home/HomeV3";
import JsonLd from "@/components/JsonLd";
import { getFeaturedVerse } from "@/lib/featured-verse";
import { pageMetadata, publisherRef, SCHEMA_IDS } from "@/lib/seo";
import { absoluteUrl } from "@/lib/site";

// The Hindi landing: the same page as "/" (app/page.tsx), with the same
// static + hourly ISR config so today's verse rolls over with it.
export const dynamic = "force-static";
export const revalidate = 3600;

const TITLE = "MindKshetra: भगवद्गीता के श्लोक, अर्थ और दैनिक मार्गदर्शन";
const DESCRIPTION =
  "भगवद्गीता के सभी 701 श्लोक संस्कृत, हिंदी और अंग्रेज़ी में शब्दार्थ सहित पढ़ें, मन के भाव के अनुसार श्लोक खोजें, आज का पंचांग देखें और माधव से पूछें।";

export const metadata: Metadata = pageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: "/",
  lang: "hi",
  absoluteTitle: true,
});

/**
 * The sitewide Organization and WebSite entities are defined once, on "/";
 * this page only describes itself and points at them by @id.
 */
export default async function HindiHomePage() {
  const pageUrl = absoluteUrl("/hi");
  return (
    <>
      <JsonLd
        graph={[
          {
            "@type": "WebPage",
            "@id": `${pageUrl}#webpage`,
            url: pageUrl,
            name: TITLE,
            description: DESCRIPTION,
            inLanguage: "hi",
            isPartOf: { "@id": SCHEMA_IDS.website() },
            about: { "@id": SCHEMA_IDS.organization() },
            publisher: publisherRef(),
          },
        ]}
      />
      <HomeV3 featured={await getFeaturedVerse()} />
    </>
  );
}
