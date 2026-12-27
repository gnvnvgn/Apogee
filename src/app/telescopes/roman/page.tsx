import { BlockStar } from "@/components/telescopes/block-star";
import { FieldOfView } from "@/components/telescopes/field-of-view";
import { MoreTelescopes } from "@/components/telescopes/more-telescopes";
import {
  Ending,
  Goals,
  Opening,
  Sources,
  Steps,
  Trip,
} from "@/components/telescopes/page-parts";
import { TelescopeColours, RomanDrawing } from "@/components/telescopes/roman-drawing";
import styles from "@/components/telescopes/telescope.module.css";
import { TelescopeStage } from "@/components/telescopes/telescope-stage";
import { StarSky } from "@/components/star-sky";
import { romanStory as story } from "@/lib/content/entries";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "The Roman Space Telescope",
  description:
    "Take NASA's newest space telescope apart, follow it into space and see how much sky it sees.",
};

export default function RomanPage() {
  const { view, star } = story;
  return (
    <main className={styles.main} data-zone="deep">
      <StarSky />
      <TelescopeStage id="roman" />
      <TelescopeColours />
      <Opening
        story={story}
        drawing={
          <RomanDrawing label="Drawing of the Roman Space Telescope: a silver tube with a raised cover, blue solar panels on both sides, and instruments and an antenna below." />
        }
      />
      <Steps
        story={story}
        stage="unfolding"
        title={story.unfoldingTitle}
        steps={story.unfolding}
        drawing={<RomanDrawing />}
      />
      <Trip story={story} drawing={<RomanDrawing />} />

      <FieldOfView labelledBy="view-title">
        <h2 id="view-title">{view.title}</h2>
        <div className={styles.lead}>
          {view.text}{" "}
          <Sources story={story} id="view" of={view.sources} note={view.note} />
        </div>
      </FieldOfView>

      <section className={styles.block} aria-labelledby="star-title">
        <div className={styles.words}>
          <h2 id="star-title">{star.title}</h2>
          <div className={styles.lead}>
            {star.text}{" "}
            <Sources story={story} id="star" of={star.sources} note={star.note} />
          </div>
        </div>
        <BlockStar times={star.times} result={star.result} done={star.done} />
      </section>

      <Goals story={story} />
      <Ending story={story} />
      <MoreTelescopes id="roman" />
    </main>
  );
}
