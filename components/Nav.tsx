"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useLanguage, useLocalizedHref } from "@/components/LanguageProvider";
import { useAuth } from "@/components/AuthProvider";
import { Icon, type IconName } from "@/components/Icon";
import { AppearanceControl, ThemeSwitch } from "@/components/ThemeProvider";
import FluteSwitch from "@/components/flute/FluteSwitch";
import GuruButton from "@/components/guru/GuruButton";
import { toEnglishPath, twinPath } from "@/lib/i18n-routes";

/**
 * Design v3 site header.
 *
 * Desktop (≥1024): 76 high — lotus wordmark, the five sections (the active one
 * underlined in brass), search, the language link, and You (avatar) or Sign in.
 * The wordmark is the home tab: "/" is the landing for everyone, underlined
 * like a section while you're on it. Today is its own page, /today.
 * Phone and tablet: a 56-high header (wordmark, language switch, menu) plus
 * the five-tab bar at the bottom, like the app.
 *
 * The background flute's switch sits after search (design: Sound › A).
 * The language link keeps you on the same page in the other language: on a
 * page with a Hindi twin (/hi/…) it is a real link to the twin, so crawlers
 * can follow it; elsewhere it switches in place. Section links stay in the
 * current language where the destination has a twin.
 * The light/dark switch sits beside it; on the narrowest phones it moves into
 * the menu (System · Light · Dark) so the header never overflows.
 */

type Section = {
  key: "today" | "gita" | "madhav" | "practice" | "jyotish";
  href: string;
  en: string;
  hi: string;
  icon?: IconName;
  /** Route prefixes that belong to this section. */
  match: string[];
};

export const SECTIONS: Section[] = [
  { key: "today", href: "/today", en: "Today", hi: "आज", icon: "sunrise", match: ["/today"] },
  {
    key: "gita",
    href: "/explore",
    en: "Gita",
    hi: "गीता",
    icon: "book",
    match: ["/explore", "/sloka", "/verse-of-the-day", "/mood", "/favorites"],
  },
  { key: "madhav", href: "/madhav", en: "Madhav", hi: "माधव", match: ["/madhav"] },
  {
    key: "practice",
    href: "/meditation",
    en: "Practice",
    hi: "अभ्यास",
    icon: "diya",
    match: ["/meditation", "/sadhana", "/japa", "/pranayama", "/paths", "/community", "/journal"],
  },
  {
    key: "jyotish",
    href: "/astrology",
    en: "Jyotish",
    hi: "ज्योतिष",
    icon: "moonStar",
    match: ["/astrology", "/panchang"],
  },
];

export function activeSection(pathname: string): Section["key"] | null {
  for (const s of SECTIONS) {
    if (s.match.some((m) => pathname === m || pathname.startsWith(`${m}/`))) return s.key;
  }
  return null;
}

/** "/" and its first-visit invite belong to the wordmark, the home tab. */
export function isHomePath(pathname: string): boolean {
  return pathname === "/" || pathname === "/welcome" || pathname.startsWith("/welcome/");
}

function useInitial(): { initial: string | null } {
  const auth = useAuth() as unknown as {
    user?: { email?: string | null; user_metadata?: Record<string, unknown>; is_anonymous?: boolean } | null;
  };
  const user = auth.user;
  if (!user || user.is_anonymous) return { initial: null };
  const meta = user.user_metadata ?? {};
  const name =
    (typeof meta.display_name === "string" && meta.display_name) ||
    (typeof meta.full_name === "string" && meta.full_name) ||
    user.email ||
    "";
  return { initial: name.trim().slice(0, 1).toUpperCase() || "·" };
}

export default function Nav() {
  const pathname = usePathname() || "/";
  const { lang, setLang, rememberLang } = useLanguage();
  const localize = useLocalizedHref();
  const { initial } = useInitial();
  const [menuOpen, setMenuOpen] = useState(false);
  const hi = lang === "hi";
  // /hi/explore is the Gita section and /hi is home, like their English pages.
  const sectionPath = toEnglishPath(pathname);
  const current = activeSection(sectionPath);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [menuOpen]);

  const otherLang = hi ? "English" : "हिंदी";
  const nextLang = hi ? "en" : "hi";
  const twin = twinPath(pathname, nextLang);
  const switchHref = twin && twin !== pathname ? twin : null;
  const switchClass =
    "v3-header__lang inline-flex min-h-11 shrink-0 items-center gap-1.5 px-1.5 text-[14px] font-semibold text-[var(--text-soft)] no-underline hover:text-[var(--text)]";
  const switchLabel = hi ? "Read this page in English" : "यह पेज हिंदी में पढ़ें";

  return (
    <>
      <header className="v3-header">
        <div className="v3-header__inner">
          <Link
            href={localize("/")}
            aria-label={hi ? "MindKshetra मुखपृष्ठ" : "MindKshetra home"}
            aria-current={isHomePath(sectionPath) ? "page" : undefined}
            className="v3-wordmark inline-flex shrink-0 items-center gap-2.5 text-[var(--text)] no-underline"
          >
            <Image src="/brand/mark.png" alt="" width={30} height={22} priority className="h-[22px] w-[30px]" />
            <span className="font-display text-[22px] font-semibold leading-none">MindKshetra</span>
          </Link>

          <nav aria-label={hi ? "मुख्य" : "Main"} className="v3-nav flex">
            {SECTIONS.map((s) => (
              <Link key={s.key} href={localize(s.href)} aria-current={current === s.key ? "page" : undefined}>
                {s.key === "madhav" ? (
                  <Image
                    src="/brand/madhav.jpg"
                    alt=""
                    width={22}
                    height={22}
                    className="h-[22px] w-[22px] rounded-full object-cover"
                    style={{ boxShadow: "0 0 0 1px var(--line)" }}
                  />
                ) : null}
                {hi ? s.hi : s.en}
              </Link>
            ))}
          </nav>

          <span className="flex-1" />

          <Link href={localize("/explore?focus=search")} className="v3-search">
            <Icon name="search" size={18} />
            <span className="v3-search__label">{hi ? "गीता में खोजें" : "Search the Gita"}</span>
          </Link>

          <FluteSwitch />

          {/* Both controls fit: the header's free space is 140px at 1440,
              98px at 1024 and 54-60px from 640 up, against the 56px a
              control needs. Below 640 it is 48px -- the width at which the
              theme switch already drops out -- so the Guru button hides
              there and the menu's "My Guru" row carries it instead. The
              flute keeps its slot at every width, as it always had. */}
          <span className="hidden sm:contents">
            <GuruButton />
          </span>

          {switchHref ? (
            <Link
              href={switchHref}
              // Same page, other language: replace, so Back leaves the page
              // instead of bouncing between its two languages.
              replace
              lang={nextLang}
              hrefLang={nextLang}
              onClick={(e) => {
                // A new tab is not a switch for this one.
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                rememberLang(nextLang);
              }}
              className={switchClass}
              aria-label={switchLabel}
            >
              <Icon name="globe" size={18} />
              {otherLang}
            </Link>
          ) : (
            <button
              type="button"
              lang={nextLang}
              onClick={() => setLang(nextLang)}
              className={switchClass}
              aria-label={switchLabel}
            >
              <Icon name="globe" size={18} />
              {otherLang}
            </button>
          )}

          <ThemeSwitch lang={lang} />

          <span className="v3-header__you">
            {initial ? (
              <Link href="/account" aria-label={hi ? "आप" : "You"} className="avatar">
                {initial}
              </Link>
            ) : (
              <Link href="/account" className="btn btn-secondary !h-11 !px-5 !text-[15px]">
                {hi ? "साइन इन" : "Sign in"}
              </Link>
            )}
          </span>

          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            className="v3-header__menu inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--text)]"
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
            aria-label={menuOpen ? (hi ? "मेनू बंद करें" : "Close menu") : hi ? "मेनू खोलें" : "Open menu"}
          >
            <Icon name={menuOpen ? "close" : "more"} size={22} />
          </button>
        </div>

        {menuOpen ? (
          <div id="mobile-menu" className="border-t border-[var(--hairline)] bg-[var(--void)] lg:hidden">
            <div className="mx-auto max-w-xl px-5 pb-8 pt-4">
              <Link href={localize("/explore?focus=search")} className="field mb-5 no-underline">
                <Icon name="search" size={18} />
                <span className="text-[var(--text-muted)]">{hi ? "गीता में खोजें" : "Search the Gita"}</span>
              </Link>
              <div className="mb-5 space-y-2">
                <p className="t-label">{hi ? "रूप-रंग" : "Appearance"}</p>
                <AppearanceControl lang={lang} />
              </div>
              <div className="list-group">
                <MenuRow href="/account" icon="user" label={initial ? (hi ? "आप" : "You") : hi ? "साइन इन" : "Sign in"} />
                <MenuRow href="/favorites" icon="bookmark" label={hi ? "सहेजे श्लोक" : "Saved verses"} />
                <MenuRow href={localize("/mood")} icon="heart" label={hi ? "भावनाएँ" : "Feelings"} />
                <MenuRow href={localize("/panchang")} icon="calendar" label={hi ? "पंचांग" : "Panchang"} />
                <MenuRow href="/community" icon="people" label={hi ? "साथ बैठें" : "Sit together"} />
                <MenuRow href="/wallpapers" icon="lotus" label={hi ? "वॉलपेपर" : "Wallpapers"} />
              </div>
              <div className="list-group mt-4">
                <MenuRow href="/guru" icon="lotus" label={hi ? "मेरे गुरु" : "My Guru"} />
                <MenuRow href="/support" icon="diya" label={hi ? "दान" : "Dāna"} />
                <MenuRow href="/privacy" icon="shield" label={hi ? "निजता, सीधे शब्दों में" : "Privacy, plainly"} />
                <MenuRow href="/care" icon="heart" label={hi ? "देखभाल और हेल्पलाइन" : "Care and helplines"} />
              </div>
            </div>
          </div>
        ) : null}
      </header>

      {/* Phone and tablet: the app's five tabs. */}
      <nav aria-label={hi ? "टैब" : "Tabs"} className="v3-tabbar">
        {SECTIONS.map((s) => {
          const on = current === s.key;
          return (
            <Link key={s.key} href={localize(s.href)} aria-current={on ? "page" : undefined}>
              <span className="v3-tabbar__pill">
                {s.key === "madhav" ? (
                  <Image
                    src="/brand/madhav.jpg"
                    alt=""
                    width={26}
                    height={26}
                    className="h-[26px] w-[26px] rounded-full object-cover"
                    style={
                      on
                        ? { boxShadow: "0 0 0 1.5px var(--brass-soft)" }
                        : { boxShadow: "0 0 0 1px var(--line)", opacity: 0.82, filter: "saturate(0.55)" }
                    }
                  />
                ) : (
                  <Icon name={s.icon!} size={22} />
                )}
              </span>
              {hi ? s.hi : s.en}
            </Link>
          );
        })}
      </nav>
    </>
  );
}

function MenuRow({ href, icon, label }: { href: string; icon: IconName; label: string }) {
  return (
    <Link href={href} className="row">
      <span className="icon-tile">
        <Icon name={icon} size={20} />
      </span>
      <span className="t-body flex-1">{label}</span>
      <Icon name="chevronRight" size={18} color="var(--text-muted)" />
    </Link>
  );
}
