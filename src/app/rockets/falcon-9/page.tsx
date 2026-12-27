import { FalconDrawing } from "@/components/story/falcon-drawing";
import { StoryCanvas } from "@/components/stage/story-canvas";
import { StoryPage } from "@/components/story/story-page";
import { falconStory } from "@/lib/content/entries";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Falcon 9: up and back in ten minutes",
  description:
    "Follow the first Falcon 9 stage that landed: up to space, round, and back down to Florida.",
};

export default function FalconPage() {
  return (
    <StoryPage
      story={falconStory}
      Drawing={FalconDrawing}
      model={<StoryCanvas id="falcon-9" />}
    />
  );
}
