import { ScrollScene } from "@/components/scroll-scene";
import { StarSky } from "@/components/star-sky";
import { OrbitClock } from "@/components/telescopes/follow";
import { HubbleDrawing } from "@/components/telescopes/hubble-drawing";
import { MoreTelescopes } from "@/components/telescopes/more-telescopes";
import {
  Ending,
  Goals,
  Opening,
  Sources,
  Steps,
} from "@/components/telescopes/page-parts";
import { Reveal } from "@/components/telescopes/reveal";
import { TelescopeColours } from "@/components/telescopes/roman-drawing";
import styles from "@/components/telescopes/telescope.module.css";
import { TelescopeStage } from "@/components/telescopes/telescope-stage";
import { hubbleStory as story } from "@/lib/content/entries";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "The Hubble Space Telescope",
  description:
    "Take Hubble apart, fly once around Earth with it and see how astronauts repaired its blurry sight.",
};

export default function HubblePage() {
  const { orbit, glasses } = story;
  return (
    <main className={styles.main} data-zone="deep">
      <StarSky />
      <TelescopeStage id="hubble" />
      <TelescopeColours />
      <Opening
        story={story}
        drawing={
          <HubbleDrawing label="Drawing of the Hubble Space Telescope: a silver tube with an open door at the top, a blue solar panel on each side and two small dishes." />
        }
      />

      <ScrollScene stage="orbit" className={styles.around} labelledBy="orbit-title">
        <div className={styles.steps}>
          <h2 id="orbit-title">{orbit.title}</h2>
          <OrbitClock minutes={orbit.minutes} dark={orbit.dark} />
          <div className={styles.lead}>
            {orbit.text}{" "}
            <Sources story={story} id="orbit" of={orbit.sources} note={orbit.note} />
          </div>
        </div>
      </ScrollScene>

      <Reveal
        picture="galaxy"
        labels={[glasses.before, glasses.after]}
        control={glasses.control}
        labelledBy="glasses-title"
      >
        <h2 id="glasses-title">{glasses.title}</h2>
        <div className={styles.lead}>
          {glasses.text}{" "}
          <Sources story={story} id="glasses" of={glasses.sources} note={glasses.note} />
        </div>
      </Reveal>

      <Steps
        story={story}
        stage="visits"
        title={story.visitsTitle}
        steps={story.visits}
        drawing={<HubbleDrawing />}
      />
      <Goals story={story} />
      <Ending story={story} />
      <MoreTelescopes id="hubble" />
    </main>
  );
}
