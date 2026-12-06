import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  EkadashiYearRoute,
  ekadashiStaticParams,
  ekadashiYearMeta,
  parseEkadashiYear,
} from "@/components/festival/ekadashiRoutes";

type Props = { params: { year: string } };

// One page per year: this year and the next two, as of the build. Computed at
// render time from the ephemeris (traced in next.config.mjs).
export const dynamic = "force-static";
export const revalidate = 86400;
// Only the prerendered years exist; any other year is a real 404.
export const dynamicParams = false;

export function generateStaticParams() {
  return ekadashiStaticParams();
}

export function generateMetadata({ params }: Props): Metadata {
  const year = parseEkadashiYear(params.year);
  if (year === null) notFound();
  return ekadashiYearMeta(year, "en");
}

export default function EkadashiYearPage({ params }: Props) {
  const year = parseEkadashiYear(params.year);
  if (year === null) notFound();
  return <EkadashiYearRoute year={year} lang="en" />;
}
