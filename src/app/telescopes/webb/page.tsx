import { ScrollScene } from "@/components/scroll-scene";
import { StarSky } from "@/components/star-sky";
import { Thermometer } from "@/components/telescopes/follow";
import { MoreTelescopes } from "@/components/telescopes/more-telescopes";
import {
  Ending,
  Goals,
  Opening,
  Sources,
  Steps,
  Trip,
} from "@/components/telescopes/page-parts";
import { Reveal } from "@/components/telescopes/reveal";
import styles from "@/components/telescopes/telescope.module.css";
import { TelescopeStage } from "@/components/telescopes/telescope-stage";
import { WebbDrawing } from "@/components/telescopes/webb-drawing";
import { webbStory as story } from "@/lib/content/entries";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "The James Webb Space Telescope",
  description:
    "See the largest space telescope unfold, feel how cold it gets and look through dust with infrared light.",
};

export default function WebbPage() {
  const { cold, dust } = story;
  return (
    <main className={styles.main} data-zone="deep">
      <StarSky />
      <TelescopeStage id="webb" />
      <Opening
        story={story}
        drawing={
          <WebbDrawing label="Drawing of the James Webb Space Telescope: a golden mirror of eighteen pieces, with a small round mirror in front of it, on a wide silver sunshield." />
        }
      />
      <Steps
        story={story}
        stage="unfolding"
        title={story.unfoldingTitle}
        steps={story.unfolding}
        drawing={<WebbDrawing />}
      />
      <Trip story={story} drawing={<WebbDrawing />} />

      <ScrollScene stage="cold" className={styles.cold} labelledBy="cold-title">
        <div className={styles.steps}>
          <h2 id="cold-title">{cold.title}</h2>
          <Thermometer
            hot={cold.hot}
            cold={cold.cold}
            labels={[cold.hotLabel, cold.coldLabel]}
          />
          <div className={styles.lead}>
            {cold.text}{" "}
            <Sources story={story} id="cold" of={cold.sources} note={cold.note} />
          </div>
        </div>
        <div className={styles.folded} data-place="cold">
          <WebbDrawing />
        </div>
      </ScrollScene>

      <Reveal
        picture="dust"
        labels={[dust.before, dust.after]}
        control={dust.control}
        labelledBy="dust-title"
      >
        <h2 id="dust-title">{dust.title}</h2>
        <div className={styles.lead}>
          {dust.text}{" "}
          <Sources story={story} id="dust" of={dust.sources} note={dust.note} />
        </div>
      </Reveal>

      <Goals story={story} />
      <Ending story={story} />
      <MoreTelescopes id="webb" />
    </main>
  );
}
