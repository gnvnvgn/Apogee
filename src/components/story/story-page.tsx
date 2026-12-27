import { RichText } from "../rich-text";
import { DrawingColours } from "./drawing-parts";
import { Flight } from "./flight";
import { PartPicker } from "./part-picker";
import { Ruler } from "./ruler";
import { skyOf, type Sky } from "./sky";
import { StoryEnd } from "./story-end";
import type { Scene } from "./sky-painter";
import { timeline, zones } from "@/lib/content/entries";
import type { Beat, Story } from "@/lib/content/schema";
import type { ComponentType, CSSProperties, ReactNode } from "react";
import styles from "./story-page.module.css";

const number = (value: number) => Math.round(value).toLocaleString("en-GB");
const heightOf = ({ height }: Beat) =>
  height === undefined ? "Not known" : `${number(height)} km`;

/** Says where the figures come from when they were not measured on this flight. */
function basisText({ basis, height, speed }: Beat) {
  // A planned height on its own is marked in the table, not in the step.
  if (basis === "planned" && speed === undefined) return;
  const figures = [height !== undefined && "height", speed !== undefined && "speed"]
    .filter(Boolean)
    .join(" and ");
  if (basis === "planned") return `Planned ${figures}, not measured on this flight`;
  if (basis === "typical") {
    return `Typical ${figures} for a return, not measured on this flight`;
  }
}

/** A place on the ruler for every step. Without a known height it goes between its neighbours. */
export function rulerTicks(beats: Beat[]) {
  const known = (from: Beat[]) => from.find(({ height }) => height !== undefined)?.height;
  return beats.map((beat, index) => {
    const before = known(beats.slice(0, index).reverse()) ?? 0;
    const after = known(beats.slice(index)) ?? before;
    return {
      id: beat.id,
      title: beat.title,
      km: beat.height ?? (before + after) / 2,
      status: beat.status,
      height: beat.height === undefined ? undefined : heightOf(beat),
    };
  });
}

type Drawing = ComponentType<{ state: string }>;

const skyStyle = ([top, middle, bottom]: Sky) =>
  ({ "--top": top, "--middle": middle, "--bottom": bottom }) as CSSProperties;

/** A figure that counts up on screen. Screen readers get the real value at once. */
function Count({ value, name }: { value: number; name: string }) {
  return (
    <>
      <span className={styles.hidden}>{number(value)}</span>
      <span aria-hidden="true" data-count={name} data-value={value}>
        {number(value)}
      </span>
    </>
  );
}

function ZoneName({ id }: { id: Beat["zone"] }) {
  const zone = zones.find((zone) => zone.id === id)!;
  return (
    <p className={styles.zone}>
      <strong>{zone.name}</strong>{" "}
      {zone.fromKm > 0 ? `from ${number(zone.fromKm)} km` : "from the ground"}
    </p>
  );
}

/** The large figure of a step: its height, or the minute when no height is known. */
function Figure({ beat }: { beat: Beat }) {
  if (beat.height !== undefined) {
    return (
      <p className={styles.height}>
        <Count value={beat.height} name="height" />{" "}
        <span className={styles.unit}>
          km {beat.basis === "average" ? "away on average" : "up"}
        </span>
      </p>
    );
  }
  const [, first, minute] = /(?:(\d+) and )?(\d+) minute/.exec(beat.time) ?? [];
  if (!minute) return null;
  return (
    <p className={styles.height}>
      {first && `${first} to `}
      <Count value={Number(minute)} name="minute" />{" "}
      <span className={styles.unit}>min into the flight</span>
    </p>
  );
}

function Step({
  beat,
  before,
  sky,
  fastest,
  Drawing,
}: {
  beat: Beat;
  before?: Beat;
  sky: Sky;
  fastest: number;
  Drawing: Drawing;
}) {
  const basis = basisText(beat);
  const newZone = beat.height !== undefined && beat.zone !== before?.zone;
  return (
    <section
      id={beat.id}
      className={styles.beat}
      data-zone={beat.zone}
      aria-labelledby={`${beat.id}-title`}
      style={skyStyle(sky)}
    >
      <div className={styles.scene}>
        <div className={styles.text}>
          {newZone && <ZoneName id={beat.zone} />}
          <Figure beat={beat} />
          <h2 id={`${beat.id}-title`}>{beat.title}</h2>
          <dl>
            <div>
              <dt>
                {beat.beforeLanding ? "Time before landing" : "Time since lift-off"}
              </dt>
              <dd>
                {beat.time}
                {beat.timePlanned && " (planned)"}
              </dd>
            </div>
            {beat.height === undefined && (
              <div>
                <dt>Height</dt>
                <dd>Not known: we found no reliable figure</dd>
              </div>
            )}
            {beat.speed !== undefined && (
              <div className={styles.speed}>
                <dt>Speed</dt>
                <dd>
                  <Count value={beat.speed} name="speed" /> km an hour
                  <span
                    className={styles.gauge}
                    style={{ "--speed": beat.speed / fastest } as CSSProperties}
                    aria-hidden="true"
                  />
                </dd>
              </div>
            )}
          </dl>
          {basis && <p className={styles.basis}>{basis}</p>}
          {beat.text.map((paragraph) => (
            <p key={paragraph} className={styles.story}>
              <span className={styles.mark} data-mark>
                <RichText>{paragraph}</RichText>
              </span>
            </p>
          ))}
        </div>
        <div className={styles.drawing} data-drawing>
          <Drawing state={beat.state} />
        </div>
      </div>
    </section>
  );
}

/** A rocket's flight to scroll through. The rocket must be in the timeline too. */
export function StoryPage({
  story,
  Drawing,
  model,
}: {
  story: Story;
  Drawing: Drawing;
  /** A 3D model that takes the place of the drawings. */
  model?: ReactNode;
}) {
  const rocket = timeline.find(({ id }) => id === story.id)!;
  const ticks = rulerTicks(story.beats);
  const highest = Math.max(...ticks.map(({ km }) => km));
  // A step that glows is a fall, also when the highest point itself has no known height.
  const fall = story.beats.findIndex(({ hot }) => hot);
  const peak = ticks.findIndex(({ km }) => km === highest);
  const top = fall > 0 ? Math.min(peak, fall - 1) : peak;
  const scenes: Scene[] = story.beats.map((beat, index) => ({
    sky: skyOf(story, beat),
    zone: beat.zone,
    hot: Boolean(beat.hot),
    way: index > top ? -1 : 1,
  }));
  const fastest = Math.max(...story.beats.map(({ speed = 0 }) => speed));
  return (
    <main className={styles.flight} data-flight>
      <DrawingColours />
      <Flight
        ids={story.beats.map(({ id }) => id)}
        scenes={scenes}
        night={story.light === "night"}
      />
      {model}
      <div
        className={styles.opening}
        data-opening
        data-zone={story.beats[0].zone}
        style={skyStyle(scenes[0].sky)}
      >
        <div className={styles.title}>
          <h1>{story.title}</h1>
          <p className={styles.story}>
            <RichText>{story.intro}</RichText>
          </p>
          {/* Only shows for people who move with the keyboard. */}
          <a className={styles.skip} href="#numbers">
            Skip to the numbers
          </a>
        </div>
        <PartPicker
          title={story.stagesTitle}
          intro={<RichText>{story.stagesIntro}</RichText>}
          parts={story.stages.map(({ part, name, text }) => ({
            part,
            name,
            text: <RichText>{text}</RichText>,
          }))}
        >
          <figure className={styles.whole}>
            <Drawing state="parts" />
            <figcaption>{rocket.height} m tall</figcaption>
          </figure>
        </PartPicker>
        <span className={styles.cue} aria-hidden="true" />
      </div>

      {story.beats.map((beat, index) => (
        <Step
          key={beat.id}
          beat={beat}
          before={story.beats[index - 1]}
          sky={scenes[index].sky}
          fastest={fastest}
          Drawing={Drawing}
        />
      ))}
      <Ruler ticks={ticks} />

      <StoryEnd story={story} />
    </main>
  );
}
