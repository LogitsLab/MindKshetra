import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  EkadashiYearRoute,
  ekadashiStaticParams,
  ekadashiYearMeta,
  parseEkadashiYear,
} from "@/components/festival/ekadashiRoutes";

type Props = { params: { year: string } };

// Hindi twin of /ekadashi/[year]: the same view, forced to Hindi. Same years
// and cadence as the English route.
export const dynamic = "force-static";
export const revalidate = 86400;
export const dynamicParams = false;

export function generateStaticParams() {
  return ekadashiStaticParams();
}

export function generateMetadata({ params }: Props): Metadata {
  const year = parseEkadashiYear(params.year);
  if (year === null) notFound();
  return ekadashiYearMeta(year, "hi");
}

export default function EkadashiYearHindiPage({ params }: Props) {
  const year = parseEkadashiYear(params.year);
  if (year === null) notFound();
  return <EkadashiYearRoute year={year} lang="hi" />;
}
