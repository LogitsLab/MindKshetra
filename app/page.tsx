import type { Metadata } from "next";
import HomeV3 from "@/components/home/HomeV3";
import JsonLd from "@/components/JsonLd";
import { INSTAGRAM_URL } from "@/lib/brand-links";
import { getFeaturedVerse } from "@/lib/featured-verse";
import { pageMetadata, SCHEMA_IDS, SITE_NAME } from "@/lib/seo";
import { absoluteUrl, APP_STORE_URL, PLAY_STORE_URL } from "@/lib/site";

// force-static: nothing on this page is per-user (progress and favorites are
// client bridges). Without it the content layer's no-store fetches kept the
// home page dynamic in production — rendered per request, never edge-cached.
// The hourly revalidate rolls the verse of the day over within an hour of
// IST midnight, matching /verse-of-the-day.
export const dynamic = "force-static";
export const revalidate = 3600;

export const metadata: Metadata = pageMetadata({
  title: "MindKshetra: Bhagavad Gita verses, meanings and daily guidance",
  description:
    "Read all 701 Bhagavad Gita verses in Sanskrit, Hindi and English with word meanings, find verses for how you feel, see today's Panchang, and ask Madhav.",
  path: "/",
  absoluteTitle: true,
});

/**
 * Sitewide entities, defined once here and referenced by @id from every
 * other page. WebSite on the home page is what search engines read for the
 * site name shown above results — important while two hosts served the same
 * app. The search action points at the real search URL; it is for machines,
 * not a SERP feature.
 */
function homeGraph() {
  const site = absoluteUrl();
  return [
    {
      "@type": "Organization",
      "@id": SCHEMA_IDS.organization(),
      name: SITE_NAME,
      url: site,
      logo: {
        "@type": "ImageObject",
        url: absoluteUrl("/brand/logo-512.png"),
        width: 512,
        height: 512,
      },
      description:
        "A free, open-source Bhagavad Gita companion: verses in Sanskrit, Hindi and English, verses for how you feel, daily practice, Panchang and Vedic astrology.",
      parentOrganization: {
        "@type": "Organization",
        name: "LogitsLab",
        url: "https://www.logitslab.com",
      },
      // Every profile the project actually runs, so engines can tie the app
      // store listings and the Instagram account to this one entity rather
      // than treat them as unrelated namesakes.
      sameAs: [
        "https://github.com/LogitsLab/MindKshetra",
        APP_STORE_URL,
        PLAY_STORE_URL,
        INSTAGRAM_URL,
        ...[
          process.env.NEXT_PUBLIC_WHATSAPP_CHANNEL_URL,
        ].filter((url): url is string => Boolean(url?.trim())),
      ],
    },
    {
      "@type": "WebSite",
      "@id": SCHEMA_IDS.website(),
      url: site,
      name: SITE_NAME,
      alternateName: ["Mind Kshetra", "MindKshetra Gita"],
      inLanguage: ["en", "hi"],
      publisher: { "@id": SCHEMA_IDS.organization() },
      potentialAction: {
        "@type": "SearchAction",
        target: {
          "@type": "EntryPoint",
          urlTemplate: `${absoluteUrl("/explore")}?q={search_term_string}`,
        },
        "query-input": "required name=search_term_string",
      },
    },
  ];
}

export default async function HomePage() {
  return (
    <>
      <JsonLd graph={homeGraph()} />
      <HomeV3 featured={await getFeaturedVerse()} />
    </>
  );
}
