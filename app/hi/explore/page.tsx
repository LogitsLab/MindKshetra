import type { Metadata } from "next";
import { ExploreContent, exploreMetadata } from "@/app/explore/explore-content";

export const metadata: Metadata = exploreMetadata("hi");

export default function HindiExplorePage() {
  return <ExploreContent lang="hi" />;
}
