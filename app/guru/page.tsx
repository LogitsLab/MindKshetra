import type { Metadata } from "next";
import GuruClient from "@/components/GuruClient";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Om Swami",
  description:
    "MindKshetra exists because of Swami ji. A page of thanks to the monk whose teaching the app was built from.",
  path: "/guru",
});

export default function GuruPage() {
  return (
    <div className="animate-fade">
      <GuruClient />
    </div>
  );
}
