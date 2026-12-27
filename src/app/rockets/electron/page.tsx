import { ElectronDrawing } from "@/components/story/electron-drawing";
import { StoryCanvas } from "@/components/stage/story-canvas";
import { StoryPage } from "@/components/story/story-page";
import { electronStory } from "@/lib/content/entries";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Electron: caught in mid-air",
  description:
    "Follow the first rocket stage that a helicopter caught: up from New Zealand and back on a parachute.",
};

export default function ElectronPage() {
  return (
    <StoryPage
      story={electronStory}
      Drawing={ElectronDrawing}
      model={<StoryCanvas id="electron" />}
    />
  );
}
