import type { Metadata } from "next";
import PanchangCityPicker from "@/components/PanchangCityPicker";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Panchang city",
  description:
    "Choose the city your panchang is computed for: sunrise, the end of each tithi and Rahu kaal depend on where you are.",
  path: "/panchang/city",
  noindex: true,
});

export default function PanchangCityPage() {
  return (
    <div className="animate-fade">
      <PanchangCityPicker />
    </div>
  );
}
