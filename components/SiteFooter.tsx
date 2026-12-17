"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLanguage, useLocalizedHref } from "@/components/LanguageProvider";
import { Icon } from "@/components/Icon";
import { APP_STORE_URL, PLAY_STORE_URL } from "@/lib/site";
import {
  INSTAGRAM_HANDLE,
  INSTAGRAM_URL,
  SUPPORT_EMAIL,
  resolveWhatsAppChannelUrl,
} from "@/lib/brand-links";

/**
 * Design v3 footer: four columns on desktop (brand · Read · Practice and sky ·
 * About), two on tablet, one on a phone. WhatsApp is the only community
 * channel; Instagram stays as a follow link.
 */
export default function SiteFooter() {
  const pathname = usePathname();
  const { lang } = useLanguage();
  const localize = useLocalizedHref();
  const year = new Date().getFullYear();
  const hi = lang === "hi";
  const tr = (en: string, h: string) => (hi ? h : en);

  // The Madhav conversation is a full-height app surface.
  if (pathname === "/madhav") return null;

  return (
    <footer className="v3-footer">
      <div className="v3-footer__inner">
        <div className="v3-footer__grid">
          <div>
            <span className="inline-flex items-center gap-2.5">
              <Image src="/brand/mark.png" alt="" width={28} height={20} className="h-5 w-7" />
              <span className="font-display text-[20px] font-semibold leading-none text-[var(--text)]">
                MindKshetra
              </span>
            </span>
            <p className="mt-3.5 font-display text-[16px] font-medium leading-6 text-[var(--text-soft)]">
              {tr(
                "Clarity from the Gita, for the battlefield of the mind.",
                "गीता से स्पष्टता, मन के कुरुक्षेत्र के लिए।"
              )}
            </p>
            <p className="t-caption mt-3">
              {tr(
                "A nonprofit, funded by dāna. No ads, no paywalls, no tracking by advertisers.",
                "एक गैर-लाभकारी, दान से चलने वाला। कोई विज्ञापन नहीं, कोई पेवॉल नहीं, विज्ञापनदाताओं की कोई ट्रैकिंग नहीं।"
              )}
            </p>
            <Link href="/support" className="btn-text btn mt-2 inline-flex">
              {tr("Give dāna", "दान दें")}
              <Icon name="chevronRight" size={16} />
            </Link>
          </div>
          <div>
            <p className="t-head mb-3 text-[14px]">{tr("Read", "पढ़ें")}</p>
            <Link className="v3-footer__link" href={localize("/explore")}>
              {tr("Bhagavad Gita", "भगवद्गीता")}
            </Link>
            <Link className="v3-footer__link" href={localize("/verse-of-the-day")}>
              {tr("Verse of the day", "आज का श्लोक")}
            </Link>
            <Link className="v3-footer__link" href={localize("/mood")}>
              {tr("Feelings", "भावनाएँ")}
            </Link>
            <Link className="v3-footer__link" href={localize("/theme")}>
              {tr("Themes", "विषय")}
            </Link>
            <Link className="v3-footer__link" href="/favorites">
              {tr("Saved verses", "सहेजे श्लोक")}
            </Link>
          </div>
          <div>
            <p className="t-head mb-3 text-[14px]">{tr("Practice and sky", "अभ्यास और आकाश")}</p>
            <Link className="v3-footer__link" href="/meditation">
              {tr("Practice", "अभ्यास")}
            </Link>
            <Link className="v3-footer__link" href="/community">
              {tr("Sit together", "साथ बैठें")}
            </Link>
            <Link className="v3-footer__link" href={localize("/panchang")}>
              {tr("Panchang", "पंचांग")}
            </Link>
            <Link className="v3-footer__link" href="/astrology">
              {tr("Jyotish", "ज्योतिष")}
            </Link>
          </div>
          <div>
            <p className="t-head mb-3 text-[14px]">{tr("About", "परिचय")}</p>
            <Link className="v3-footer__link" href="/support">
              {tr("Help and about", "सहायता और परिचय")}
            </Link>
            <Link className="v3-footer__link" href="/guru">
              {tr("My Guru", "मेरे गुरु")}
            </Link>
            <Link className="v3-footer__link" href="/privacy">
              {tr("Privacy, plainly", "निजता, सीधे शब्दों में")}
            </Link>
            <Link className="v3-footer__link" href="/care">
              {tr("Care and helplines", "देखभाल और हेल्पलाइन")}
            </Link>
            <Link className="v3-footer__link" href="/meditation/credits">
              {tr("Audio credits", "ऑडियो श्रेय")}
            </Link>
            <a className="v3-footer__link" href={resolveWhatsAppChannelUrl()} target="_blank" rel="noopener noreferrer">
              {tr("WhatsApp channel", "व्हाट्सऐप चैनल")}
            </a>
            <a className="v3-footer__link" href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer">
              Instagram {INSTAGRAM_HANDLE}
            </a>
            <a className="v3-footer__link" href={`mailto:${SUPPORT_EMAIL}`}>
              {SUPPORT_EMAIL}
            </a>
          </div>
        </div>
        <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-3 pt-5 shadow-[inset_0_1px_0_var(--hairline)]">
          <p className="t-caption">
            © {year} LogitsLab · {tr("Open source under AGPL-3.0", "AGPL-3.0 के अंतर्गत ओपन सोर्स")}
          </p>
          <span className="flex-1" />
          <p className="t-caption">{tr("Get the app:", "ऐप पाएँ:")}</p>
          <a href={APP_STORE_URL} target="_blank" rel="noopener noreferrer" className="link-brass text-[15px]">
            App Store
          </a>
          <a href={PLAY_STORE_URL} target="_blank" rel="noopener noreferrer" className="link-brass text-[15px]">
            Google Play
          </a>
          <p className="t-caption">
            {tr("In crisis? Tele-MANAS 14416, free and 24×7.", "संकट में हैं? टेली-मानस 14416, निःशुल्क और 24×7।")}
          </p>
        </div>
      </div>
    </footer>
  );
}
