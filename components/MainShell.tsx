"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

export default function MainShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  // The Hindi landing (/hi) is the same full-bleed page as "/".
  const page = pathname === "/hi" ? "/" : pathname;
  const fullBleed = page === "/" || page === "/madhav" || page === "/welcome";

  // Belt-and-suspenders with data-scroll-behavior on <html>: soft-nav from a
  // scrolled Home can still leave window.scrollY mid-page when Suspense swaps
  // content under a smooth-scroll rule.
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.location.hash) return;
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  }, [pathname]);

  return (
    <main
      id="main-content"
      /* -1 so the skip link moves FOCUS here, not just the scroll position —
         without it the next Tab lands back at the top of the nav. Not in the
         tab order otherwise. */
      tabIndex={-1}
      className={
        fullBleed
          ? `relative flex w-full flex-col overflow-hidden p-0 focus-visible:outline-none ${
              pathname === "/madhav"
                ? "h-[calc(100dvh-56px-62px-env(safe-area-inset-bottom))] min-h-0 lg:h-[calc(100dvh-76px)]"
                : "min-h-[calc(100dvh-76px)]"
            }`
          : "relative mx-auto min-h-[calc(100dvh-76px)] w-full max-w-[1248px] px-5 pb-12 pt-5 focus-visible:outline-none sm:px-6 sm:pb-16 sm:pt-8"
      }
    >
      {children}
    </main>
  );
}
