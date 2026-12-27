import { SaturnDrawing } from "@/components/story/saturn-drawing";
import { StoryCanvas } from "@/components/stage/story-canvas";
import { StoryPage } from "@/components/story/story-page";
import { saturnStory } from "@/lib/content/entries";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Saturn V: a flight to the Moon",
  description: "Climb with Apollo 11, from the launch pad to the Moon, step by step.",
};

export default function SaturnPage() {
  return (
    <StoryPage
      story={saturnStory}
      Drawing={SaturnDrawing}
      model={<StoryCanvas id="saturn-v" />}
    />
  );
}
