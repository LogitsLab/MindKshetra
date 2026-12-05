import "server-only";
import type { Metadata } from "next";
import JsonLd from "@/components/JsonLd";
import ThemeDetailView from "@/components/theme/ThemeDetailView";
import ThemeIndexView from "@/components/theme/ThemeIndexView";
import type {
  Bilingual,
  ThemeChapterGroup,
  ThemeDetailData,
  ThemeIndexGroup,
  ThemeLang,
} from "@/components/theme/types";
import { chapterRomanizedName, getChapterMeta } from "@/lib/chapters";
import { getAllMoods } from "@/lib/moods";
import {
  breadcrumbNode,
  gitaBookNode,
  pageMetadata,
  publisherRef,
  SCHEMA_IDS,
} from "@/lib/seo";
import { absoluteUrl } from "@/lib/site";
import { formatVerseRef, truncatePreview } from "@/lib/sloka-utils";
import { getAllSlokas } from "@/lib/slokas";
import {
  featuredVerses,
  getThemeBySlug,
  moodsForTag,
  stripPassageMarker,
  THEME_GROUPS,
  THEMES,
  themeHeading,
  themeIndexPath,
  themePath,
  themeVerses,
  verseOpening,
  type Theme,
} from "@/lib/themes";

/**
 * Shared by /theme, /theme/[slug] and their Hindi twins under /hi/theme. The
 * route files stay thin because segment config (revalidate, dynamicParams)
 * has to be declared in each page file itself.
 */

const INDEX_TITLE: Bilingual = {
  en: "Bhagavad Gita by theme: karma, anger, fear, grief and more",
  hi: "विषय के अनुसार भगवद्गीता: कर्म, क्रोध, भय, शोक और अन्य",
};

const INDEX_DESCRIPTION: Bilingual = {
  en: "What the Bhagavad Gita says on 26 themes, from karma and duty to anger, fear and grief: an introduction and every verse, in Sanskrit, Hindi and English.",
  hi: "26 विषयों पर भगवद्गीता क्या कहती है, कर्म और कर्तव्य से क्रोध, भय और शोक तक। हर विषय का परिचय और सभी श्लोक, संस्कृत, हिंदी और अंग्रेज़ी अर्थ सहित।",
};

const BREADCRUMB_THEMES: Bilingual = { en: "Themes", hi: "विषय" };

export function themeStaticParams(): { slug: string }[] {
  return THEMES.map((theme) => ({ slug: theme.slug }));
}

/**
 * Both language twins name each other (and English as x-default), and
 * og:locale follows the page. pageMetadata stays untouched: its result is
 * extended here rather than given new options.
 */
function withLanguages(
  meta: Metadata,
  enPath: string,
  hiPath: string,
  lang: ThemeLang
): Metadata {
  return {
    ...meta,
    alternates: {
      ...meta.alternates,
      languages: { en: enPath, hi: hiPath, "x-default": enPath },
    },
    openGraph: {
      ...meta.openGraph,
      locale: lang === "hi" ? "hi_IN" : "en_IN",
      alternateLocale: [lang === "hi" ? "en_IN" : "hi_IN"],
    },
  };
}

/** The /hi routes ship Hindi only; the English routes ship both for the in-place toggle. */
function keep(text: Bilingual, lang: ThemeLang): Bilingual {
  return lang === "hi" ? { en: "", hi: text.hi } : text;
}

function verseName(ref: string, lang: ThemeLang): string {
  return lang === "hi" ? `भगवद्गीता ${ref}` : `Bhagavad Gita ${ref}`;
}

// ── Index ───────────────────────────────────────────────────────────────

export function themeIndexMetadata(lang: ThemeLang): Metadata {
  return withLanguages(
    pageMetadata({
      title: INDEX_TITLE[lang],
      description: INDEX_DESCRIPTION[lang],
      path: themeIndexPath(lang),
    }),
    themeIndexPath("en"),
    themeIndexPath("hi"),
    lang
  );
}

export async function ThemeIndexRoute({ lang }: { lang: ThemeLang }) {
  const slokas = await getAllSlokas();
  const counts = new Map<string, number>();
  for (const s of slokas) {
    for (const tag of s.tags) counts.set(tag, (counts.get(tag) ?? 0) + 1);
  }

  const groups: ThemeIndexGroup[] = THEME_GROUPS.map((group) => ({
    id: group.id,
    name: keep(group.name, lang),
    themes: THEMES.filter((t) => t.group === group.id).map((t) => ({
      slug: t.slug,
      name: keep(t.name, lang),
      summary: keep(t.summary, lang),
      count: counts.get(t.tag) ?? 0,
    })),
  })).filter((g) => g.themes.length > 0);

  const path = themeIndexPath(lang);
  const pageUrl = absoluteUrl(path);
  const ordered = groups.flatMap((g) => g.themes);

  return (
    <>
      <JsonLd
        graph={[
          {
            "@type": "CollectionPage",
            "@id": `${pageUrl}#webpage`,
            url: pageUrl,
            name: INDEX_TITLE[lang],
            description: INDEX_DESCRIPTION[lang],
            inLanguage: lang,
            isPartOf: { "@id": SCHEMA_IDS.website() },
            breadcrumb: { "@id": `${pageUrl}#breadcrumb` },
            about: { "@id": SCHEMA_IDS.book() },
            publisher: publisherRef(),
            mainEntity: {
              "@type": "ItemList",
              numberOfItems: ordered.length,
              itemListElement: ordered.map((t, i) => ({
                "@type": "ListItem",
                position: i + 1,
                name: t.name[lang],
                url: absoluteUrl(themePath(t.slug, lang)),
              })),
            },
          },
          gitaBookNode(),
          breadcrumbNode(path, [
            { name: "MindKshetra", path: "/" },
            { name: BREADCRUMB_THEMES[lang] },
          ]),
        ]}
      />
      <ThemeIndexView groups={groups} lang={lang === "hi" ? "hi" : undefined} />
    </>
  );
}

// ── Detail ──────────────────────────────────────────────────────────────

/** Unknown slugs never reach here (dynamicParams = false); callers 404 on undefined. */
export function themeDetailMetadata(
  slug: string,
  lang: ThemeLang
): Metadata | undefined {
  const theme = getThemeBySlug(slug);
  if (!theme) return undefined;
  return withLanguages(
    pageMetadata({
      title: theme.seoTitle[lang],
      description: theme.description[lang],
      path: themePath(theme.slug, lang),
    }),
    themePath(theme.slug, "en"),
    themePath(theme.slug, "hi"),
    lang
  );
}

function chapterLabel(chapter: number): Bilingual {
  const meta = getChapterMeta(chapter);
  return {
    en: meta ? `Chapter ${chapter} · ${chapterRomanizedName(meta)}` : `Chapter ${chapter}`,
    hi: meta?.name_sanskrit
      ? `अध्याय ${chapter} · ${meta.name_sanskrit}`
      : `अध्याय ${chapter}`,
  };
}

async function buildDetail(theme: Theme, lang: ThemeLang): Promise<ThemeDetailData> {
  const [slokas, moods] = await Promise.all([getAllSlokas(), getAllMoods()]);
  const verses = themeVerses(theme.tag, slokas);

  const chapters: ThemeChapterGroup[] = [];
  for (const s of verses) {
    let group = chapters[chapters.length - 1];
    if (!group || group.chapter !== s.chapter) {
      group = { chapter: s.chapter, label: keep(chapterLabel(s.chapter), lang), verses: [] };
      chapters.push(group);
    }
    group.verses.push({
      id: s.id,
      ref: formatVerseRef(s),
      preview: keep(
        {
          en: truncatePreview(s.english_translation),
          hi: truncatePreview(stripPassageMarker(s.hindi_translation)),
        },
        lang
      ),
    });
  }

  const featured = featuredVerses(theme, slokas).map((s) => ({
    id: s.id,
    ref: formatVerseRef(s),
    sanskrit: verseOpening(s.sanskrit_devanagari),
    translation: keep(
      {
        en: s.english_translation.trim(),
        hi: stripPassageMarker(s.hindi_translation),
      },
      lang
    ),
  }));

  return {
    slug: theme.slug,
    name: keep(theme.name, lang),
    heading: keep(
      { en: themeHeading(theme, "en"), hi: themeHeading(theme, "hi") },
      lang
    ),
    intro: keep(theme.intro, lang),
    care: theme.care ?? false,
    verseCount: verses.length,
    featured,
    chapters,
    moods: moodsForTag(theme.tag, moods),
  };
}

export async function ThemeDetailRoute({
  theme,
  lang,
}: {
  theme: Theme;
  lang: ThemeLang;
}) {
  const data = await buildDetail(theme, lang);
  const path = themePath(theme.slug, lang);
  const pageUrl = absoluteUrl(path);
  const rows = data.chapters.flatMap((c) => c.verses);

  return (
    <>
      <JsonLd
        graph={[
          {
            "@type": "CollectionPage",
            "@id": `${pageUrl}#webpage`,
            url: pageUrl,
            name: theme.seoTitle[lang],
            description: theme.description[lang],
            inLanguage: lang,
            isPartOf: { "@id": SCHEMA_IDS.website() },
            breadcrumb: { "@id": `${pageUrl}#breadcrumb` },
            about: { "@id": SCHEMA_IDS.book() },
            publisher: publisherRef(),
            mainEntity: {
              "@type": "ItemList",
              name: theme.name[lang],
              numberOfItems: rows.length,
              itemListOrder: "https://schema.org/ItemListOrderAscending",
              itemListElement: rows.map((row, i) => ({
                "@type": "ListItem",
                position: i + 1,
                name: verseName(row.ref, lang),
                url: absoluteUrl(`/sloka/${row.id}`),
              })),
            },
          },
          gitaBookNode(),
          breadcrumbNode(path, [
            { name: "MindKshetra", path: "/" },
            { name: BREADCRUMB_THEMES[lang], path: themeIndexPath(lang) },
            { name: theme.name[lang] },
          ]),
        ]}
      />
      <ThemeDetailView data={data} lang={lang === "hi" ? "hi" : undefined} />
    </>
  );
}
