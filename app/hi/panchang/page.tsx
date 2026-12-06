import type { Metadata } from "next";
import { PanchangContent, panchangMetadata } from "@/app/panchang/panchang-content";

// Same static + hourly ISR config as the English page (app/panchang).
export const dynamic = "force-static";
export const revalidate = 3600;

export const metadata: Metadata = panchangMetadata("hi");

export default function HindiPanchangPage() {
  return <PanchangContent />;
}
