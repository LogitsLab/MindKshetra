"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useAuth } from "@/components/AuthProvider";
import type { FeaturedVerse } from "@/components/HomePageClient";
import { TodayView } from "@/components/home/HomeV3";
import TodaySignInAsk from "@/components/home/TodaySignInAsk";
import { AUTH_LANDING_PATH, takeReturnTo } from "@/lib/auth/redirects";

/**
 * /today: Today for everyone. Sign-in lands here, and goes on to a page that
 * sent someone to sign in (saving a chart, say). A guest gets the same page,
 * with a closable offer to sign in.
 */
export default function TodayPageClient({ featured }: { featured: FeaturedVerse }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const signedIn = Boolean(user && !user.is_anonymous);

  useEffect(() => {
    if (!signedIn) return;
    const back = takeReturnTo();
    if (back && back !== AUTH_LANDING_PATH) router.replace(back);
  }, [signedIn, router]);

  return (
    <>
      <TodayView featured={featured} />
      {!loading && !signedIn ? <TodaySignInAsk /> : null}
    </>
  );
}
