import { ShuttleCanvas } from "@/components/shuttle/shuttle-canvas";
import { ShuttleDrawing } from "@/components/story/shuttle-drawing";
import { StoryPage } from "@/components/story/story-page";
import { shuttleStory } from "@/lib/content/entries";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Space Shuttle: to orbit and back",
  description:
    "Fly with Discovery and the Hubble telescope, from the launch pad to orbit and back to a runway.",
};

export default function ShuttlePage() {
  return (
    <StoryPage story={shuttleStory} Drawing={ShuttleDrawing} model={<ShuttleCanvas />} />
  );
}
