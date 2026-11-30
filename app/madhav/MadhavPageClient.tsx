"use client";

import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import ChatWindow from "@/components/ChatWindow";
import { useLanguage } from "@/components/LanguageProvider";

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
  const slokaId = searchParams.get("sloka");
  const initialPrompt =
    searchParams.get("prompt")?.trim() ||
    (slokaId && /^\d+$/.test(slokaId) ? `Please reflect on verse id ${slokaId} from the Gita.` : undefined);
  const startNew = searchParams.get("new") === "1" || Boolean(slokaId);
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
