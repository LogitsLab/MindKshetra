"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLanguage } from "@/components/LanguageProvider";

/**
 * Practice has two halves, and they are two pages rather than two views of
 * one. That is what lets the back button, a deep link and each page's own
 * scroll position work without being re-implemented as state.
 *
 * It is a switch, not a pair of cards. An earlier version used two cards and
 * a second toggle beneath them: on a phone those stack, and together they
 * pushed the button that starts the next sit to y=693 on an 844-high screen,
 * with the tab bar covering everything past 754. This is one row, ~44px.
 *
 * The active half takes brass text and a hairline, never a fill — the single
 * solid-brass element on these screens is the next step itself.
 */
export default function PracticeSwitch() {
  const { lang } = useLanguage();
  const tr = (en: string, hi: string) => (lang === "hi" ? hi : en);
  const pathname = usePathname();

  const halves = [
    { href: "/meditation", label: tr("Meditation", "ध्यान") },
    { href: "/japa", label: tr("Japa", "जप") },
  ];

  // /meditation/learn and /meditation/silent are still the Meditation half.
  const activeHref = pathname.startsWith("/japa") ? "/japa" : "/meditation";

  return (
    <nav
      aria-label={tr("Practice", "अभ्यास")}
      className="mb-6 flex border-b border-[var(--line)]"
    >
      {halves.map((half) => {
        const on = half.href === activeHref;
        return (
          <Link
            key={half.href}
            href={half.href}
            aria-current={on ? "page" : undefined}
            className={`-mb-px flex min-h-11 w-1/2 items-center justify-center border-b-2 pb-3 pt-1 text-center text-sm transition sm:w-40 ${
              on
                ? "border-[var(--brass)] font-semibold text-[var(--brass-soft)]"
                : "border-transparent text-[var(--text-muted)] hover:text-[var(--text-soft)]"
            }`}
          >
            {half.label}
          </Link>
        );
      })}
    </nav>
  );
}
