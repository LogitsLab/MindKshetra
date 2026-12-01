"use client";

import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import ChatWindow from "@/components/ChatWindow";
import { useLanguage } from "@/components/LanguageProvider";
import { askAboutVersePrompt, formatVerseRef } from "@/lib/sloka-utils";
import type { Sloka } from "@/lib/types";

/**
 * Reads `?prompt=` (verse and mood pages deep-link here). It is the only part
 * of the page that needs the URL, so it is the only part inside Suspense: the
 * whole page used to sit behind a Suspense fallback of "…", which is all a
 * crawler or a slow first paint ever saw. The fallback is the same chat
 * without a prompt, so the server HTML carries the intro and starters.
 */
function ChatWithPrompt() {
  const searchParams = useSearchParams();
  // ?sloka=<id>: the Ask Madhav badge held on a verse page.
  const slokaParam = searchParams.get("sloka");
  const slokaId = slokaParam && /^\d+$/.test(slokaParam) ? slokaParam : null;
  const prompt = searchParams.get("prompt")?.trim() || undefined;
  const startNew = searchParams.get("new") === "1" || Boolean(slokaParam);
  // A different verse, or none, is a different conversation: the key starts
  // the lookup and the chat over instead of reusing either.
  return (
    <VerseChat key={slokaId ?? "none"} slokaId={slokaId} prompt={prompt} startNew={startNew} />
  );
}

/**
 * The verse id is the database row, which means nothing to Madhav or to
 * retrieval, so look the verse up and ask about it by chapter and verse.
 */
function VerseChat({
  slokaId,
  prompt,
  startNew,
}: {
  slokaId: string | null;
  prompt?: string;
  startNew: boolean;
}) {
  const { lang } = useLanguage();
  // undefined while the lookup runs; null when there is no verse to ask about.
  const [verseRef, setVerseRef] = useState<string | null | undefined>(
    slokaId ? undefined : null
  );
  useEffect(() => {
    if (!slokaId) return;
    let cancelled = false;
    fetch(`/api/slokas/${slokaId}`)
      .then((res) => (res.ok ? (res.json() as Promise<Sloka>) : null))
      .then((sloka) => {
        if (!cancelled) setVerseRef(sloka?.chapter ? formatVerseRef(sloka) : null);
      })
      // No verse found: the chat still opens fresh, just without a question.
      .catch(() => {
        if (!cancelled) setVerseRef(null);
      });
    return () => {
      cancelled = true;
    };
  }, [slokaId]);
  // Mount the chat only once the question is known, so it can't show
  // starters, take a typed message, or restore a thread in the meantime.
  if (verseRef === undefined) {
    return <div className="flex-1" aria-busy="true" />;
  }
  // Built at render, so it uses the language the provider has hydrated by
  // the time the lookup returns, not the English it starts with.
  const initialPrompt =
    prompt || (verseRef ? askAboutVersePrompt(verseRef, lang === "hi" ? "hi" : "en") : undefined);
  return <ChatWindow initialPrompt={initialPrompt} fullScreen startNew={startNew} />;
}

export default function MadhavPageClient() {
  const { t, lang } = useLanguage();

  return (
    <div className="flex min-h-0 flex-1 flex-col animate-fade">
      <header className="flex shrink-0 items-center gap-3 border-b border-[var(--hairline)] px-5 py-3 lg:px-6">
        <Image
          src="/brand/madhav.jpg"
          alt=""
          width={44}
          height={44}
          className="h-11 w-11 shrink-0 rounded-full object-cover"
          style={{ boxShadow: "0 0 0 1.5px var(--brass-outline)" }}
          priority
        />
        <div className="min-w-0 flex-1">
          <h1 className="t-title">{t("madhavTitle")}</h1>
          <p className="t-caption">{t("madhavEyebrow")}</p>
        </div>
        <Link href="/care" className="link-brass hidden min-h-11 items-center gap-1.5 text-[14px] no-underline sm:inline-flex">
          {lang === "hi" ? "देखभाल और हेल्पलाइन" : "Care and helplines"}
        </Link>
        <p className="t-caption hidden max-w-xs text-right xl:block">{t("madhavDisclaimer")}</p>
      </header>

      <div className="min-h-0 flex-1">
        <Suspense fallback={<ChatWindow fullScreen />}>
          <ChatWithPrompt />
        </Suspense>
      </div>

      <p className="t-caption shrink-0 border-t border-[var(--hairline)] px-5 py-2 lg:hidden">
        {t("madhavDisclaimer")}
      </p>
    </div>
  );
}
