import type { Metadata } from "next";
import MeditationLearnClient from "@/components/MeditationLearnClient";

export const metadata: Metadata = {
  title: "Learn meditation from Om Swami · MindKshetra",
  description:
    "Eleven talks from Om Swami on posture, breath, the hurdles in meditation and the values beneath them.",
};

export default function MeditationLearnPage() {
  return <MeditationLearnClient />;
}
