"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import { dictionary, type AppLang, type DictKey, t as translate } from "@/lib/i18n/dictionary";
import { isHindiPath, localizeHref, twinPath } from "@/lib/i18n-routes";

const STORAGE_KEY = "mindkshetra-lang";

type LanguageContextValue = {
  lang: AppLang;
  /**
   * Switch language. On a page with a twin in `next` this navigates to it,
   * since there the language is the URL; elsewhere it switches in place.
   */
  setLang: (lang: AppLang) => void;
  /** Store the preference without navigating, for links that go to the twin themselves. */
  rememberLang: (lang: AppLang) => void;
  toggleLang: () => void;
  t: (key: DictKey) => string;
};

const LanguageContext = createContext<LanguageContextValue | null>(null);

function storeLang(lang: AppLang) {
  try {
    localStorage.setItem(STORAGE_KEY, lang);
  } catch {
    /* ignore */
  }
}

/** The current path, query and hash with the path swapped for `path`. */
function sameQueryAndHash(path: string): string {
  return `${path}${window.location.search}${window.location.hash}`;
}

/**
 * Under /hi the URL decides: the language is Hindi from the first render,
 * so the server renders Hindi, and the stored preference cannot override
 * it. Elsewhere the page renders English on the server and the stored
 * preference applies after hydration, as before.
 *
 * A reader who prefers Hindi and lands on an English page that has a twin is
 * moved to the twin on the client. Crawlers keep no localStorage, so an
 * English URL always renders English for them, and nothing redirects on the
 * server or by Accept-Language.
 */
export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || "/";
  const router = useRouter();
  const urlHindi = isHindiPath(pathname);
  const [preferred, setPreferred] = useState<AppLang>("en");
  const [ready, setReady] = useState(false);
  // The redirect below reads this rather than `preferred`, so it runs on
  // arrival and on navigation only: storing "hi" from the switch's own click
  // must not start a second navigation alongside the switch's link.
  const preferredRef = useRef<AppLang>("en");
  const lang: AppLang = urlHindi ? "hi" : preferred;

  const rememberLang = useCallback((next: AppLang) => {
    preferredRef.current = next;
    setPreferred(next);
    storeLang(next);
  }, []);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored === "hi" || stored === "en") {
        preferredRef.current = stored;
        setPreferred(stored);
      }
    } catch {
      /* ignore */
    }
    setReady(true);
  }, []);

  // Reading a Hindi page is choosing Hindi: pages without a twin (Madhav,
  // account, practice) then stay in Hindi instead of switching back. Keyed
  // on the URL's language only, so switching to English from a Hindi page is
  // not undone while the English page loads.
  useEffect(() => {
    if (urlHindi) rememberLang("hi");
  }, [urlHindi, rememberLang]);

  useEffect(() => {
    if (!ready || urlHindi || preferredRef.current !== "hi") return;
    const twin = twinPath(pathname, "hi");
    if (twin) router.replace(sameQueryAndHash(twin));
  }, [ready, urlHindi, pathname, router]);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const setLang = useCallback(
    (next: AppLang) => {
      rememberLang(next);
      const here = window.location.pathname;
      const there = twinPath(here, next);
      if (there && there !== here) router.replace(sameQueryAndHash(there));
    },
    [rememberLang, router]
  );

  const toggleLang = useCallback(() => {
    setLang(lang === "en" ? "hi" : "en");
  }, [lang, setLang]);

  const t = useCallback(
    (key: DictKey) => translate(lang, key),
    [lang]
  );

  const value = useMemo(
    () => ({ lang, setLang, rememberLang, toggleLang, t }),
    [lang, setLang, rememberLang, toggleLang, t]
  );

  return (
    <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error("useLanguage must be used within LanguageProvider");
  }
  return ctx;
}

export function useT() {
  return useLanguage().t;
}

/**
 * `href => href in the current language`: on Hindi pages, links to pages
 * with a Hindi twin point at the twin, so a reader (and a crawler) moving
 * through the Gita stays in Hindi.
 */
export function useLocalizedHref() {
  const { lang } = useLanguage();
  return useCallback((href: string) => localizeHref(href, lang), [lang]);
}

export { dictionary };
