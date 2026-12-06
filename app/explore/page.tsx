import type { Metadata } from "next";
import { ExploreContent, exploreMetadata } from "./explore-content";

export const metadata: Metadata = exploreMetadata("en");

export default function ExplorePage() {
  return <ExploreContent lang="en" />;
}
