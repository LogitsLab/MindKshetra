import type { Metadata } from "next";
import GuruPageClient from "@/components/GuruPageClient";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Om Swami — the guru behind MindKshetra",
  description:
    "A dedication, not an official page. Om Swami is a Himalayan monk, and the reason this app exists. MindKshetra is not affiliated with him or his ashram.",
  path: "/guru",
});

export default function GuruPage() {
  return (
    <div className="animate-fade">
      <GuruPageClient />
    </div>
  );
}
