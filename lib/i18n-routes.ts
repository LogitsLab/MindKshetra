import type { AppLang } from "@/lib/i18n/dictionary";

/**
 * Hindi URLs.
 *
 * The language used to live only in localStorage, so the server rendered
 * every page in English and crawlers never saw the Hindi commentary — about
 * 172,600 words across the 701 verses. Public content pages now have a Hindi
 * twin at "/hi" + their English path ("/sloka/94" → "/hi/sloka/94", "/" →
 * "/hi"), rendered in Hindi on the server.
 *
 * This file is the one list of which pages have a twin. The language switch,
 * localized links, the stored-preference redirect, hreflang alternates and
 * the sitemap all read it, so a new twin is one entry here plus its page
 * under app/hi/.
 */

export const HINDI_PREFIX = "/hi";

type TwinRoute = {
  /** English path pattern; "[param]" matches one path segment. */
  pattern: string;
  /**
   * Whether app/hi/ serves this twin yet. While false, links, the switch
   * and the sitemap keep to the English page instead of pointing at a 404.
   */
  live: boolean;
};

export const HINDI_TWIN_ROUTES: readonly TwinRoute[] = [
  { pattern: "/", live: true },
  { pattern: "/explore", live: true },
  { pattern: "/explore/[chapter]", live: true },
  { pattern: "/sloka/[id]", live: true },
  { pattern: "/mood", live: true },
  { pattern: "/mood/[id]", live: true },
  { pattern: "/panchang", live: true },
  { pattern: "/verse-of-the-day", live: true },
  // Twins built in their own workstreams: set `live` in the change that adds
  // the app/hi/ page.
  { pattern: "/gita-jayanti", live: false },
  { pattern: "/theme", live: false },
  { pattern: "/theme/[slug]", live: false },
];

function patternToRegExp(pattern: string): RegExp {
  if (pattern === "/") return /^\/$/;
  const body = pattern
    .split("/")
    .filter(Boolean)
    .map((segment) =>
      /^\[[^\]]+\]$/.test(segment)
        ? "[^/]+"
        : segment.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
    )
    .join("/");
  return new RegExp(`^/${body}$`);
}

const LIVE_TWINS = HINDI_TWIN_ROUTES.filter((r) => r.live).map((r) =>
  patternToRegExp(r.pattern)
);

/** "/explore/" → "/explore"; the root stays "/". */
function normalizePath(path: string): string {
  if (!path) return "/";
  return path.length > 1 ? path.replace(/\/+$/, "") || "/" : path;
}

/** "/hi" or anything under "/hi/". */
export function isHindiPath(pathname: string): boolean {
  return pathname === HINDI_PREFIX || pathname.startsWith(`${HINDI_PREFIX}/`);
}

/** The language a URL renders in: Hindi under /hi, otherwise English. */
export function pathLang(pathname: string): AppLang {
  return isHindiPath(pathname) ? "hi" : "en";
}

/** "/hi/sloka/94" → "/sloka/94", "/hi" → "/"; English paths pass through. */
export function toEnglishPath(pathname: string): string {
  if (!isHindiPath(pathname)) return pathname;
  return pathname.slice(HINDI_PREFIX.length) || "/";
}

/** "/sloka/94" → "/hi/sloka/94", "/" → "/hi"; Hindi paths pass through. */
export function toHindiPath(path: string): string {
  if (isHindiPath(path)) return path;
  return path === "/" ? HINDI_PREFIX : `${HINDI_PREFIX}${path}`;
}

/** Whether an English path has a live Hindi twin. */
export function hasHindiTwin(englishPath: string): boolean {
  if (isHindiPath(englishPath)) return false;
  const path = normalizePath(englishPath);
  return LIVE_TWINS.some((re) => re.test(path));
}

/**
 * The path of this page in `lang`, or null when the page has no version in
 * that language. Under /hi the English page is always the path without the
 * prefix, so even a Hindi 404 can switch back to English.
 */
export function twinPath(pathname: string, lang: AppLang): string | null {
  if (isHindiPath(pathname)) {
    return lang === "hi" ? pathname : toEnglishPath(pathname);
  }
  if (lang === "en") return pathname;
  return hasHindiTwin(pathname) ? toHindiPath(normalizePath(pathname)) : null;
}

/**
 * Keeps a link in the reader's language: in Hindi, an internal href whose
 * page has a Hindi twin gains the /hi prefix (query and hash kept). External,
 * hash-only and relative links, and pages without a twin, are left alone.
 */
export function localizeHref(href: string, lang: AppLang): string {
  if (lang !== "hi") return href;
  if (!href.startsWith("/") || href.startsWith("//")) return href;
  const cut = href.search(/[?#]/);
  const path = cut === -1 ? href : href.slice(0, cut);
  const rest = cut === -1 ? "" : href.slice(cut);
  if (!hasHindiTwin(path)) return href;
  return `${toHindiPath(normalizePath(path))}${rest}`;
}

/**
 * hreflang alternates for a page with a Hindi twin. Relative paths for page
 * metadata (resolved against metadataBase); pass `absolute` for the sitemap,
 * which has no metadataBase.
 */
export function languageAlternates(
  englishPath: string,
  absolute: (path: string) => string = (p) => p
): { en: string; hi: string; "x-default": string } {
  const en = absolute(englishPath);
  return { en, hi: absolute(toHindiPath(englishPath)), "x-default": en };
}
