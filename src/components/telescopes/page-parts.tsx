import type { TelescopeStory } from "@/lib/content/schema";
import type { CSSProperties, ReactNode } from "react";
import { Arrow } from "../arrow";
import { Info } from "../info";
import { RichText } from "../rich-text";
import { ScrollScene } from "../scroll-scene";
import { PartPicker } from "../story/part-picker";
import ui from "../ui.module.css";
import { DaysInSpace } from "./days-in-space";
import styles from "./telescope.module.css";
import { TripDistance } from "./trip-distance";

const date = new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: "UTC" });
const unique = (numbers: number[]) => [...new Set(numbers)].sort((a, b) => a - b);

/** The sources of one part of the page, behind a small button. */
export function Sources({
  story,
  id,
  of,
  note,
}: {
  story: TelescopeStory;
  id: string;
  of: readonly number[];
  note?: string;
}) {
  return (
    <Info
      id={`sources-${id}`}
      label={note ? "About this drawing, and sources" : "Sources"}
    >
      {note && <p>{note}</p>}
      {of.map((number) => {
        const { title, publisher, url } = story.sources[number - 1];
        return (
          <p key={url}>
            Source: <a href={url}>{title}</a>, {publisher}
          </p>
        );
      })}
    </Info>
  );
}

/** The top of the page: the whole telescope, with buttons for its parts. */
export function Opening({
  story,
  drawing,
}: {
  story: TelescopeStory;
  drawing: ReactNode;
}) {
  return (
    <section
      className={styles.opening}
      data-stage="opening"
      aria-labelledby="telescope-title"
    >
      <div className={styles.title}>
        <h1 id="telescope-title">{story.title}</h1>
        <p className={styles.lead}>
          <RichText>{story.intro}</RichText>
        </p>
        <div className={styles.since}>
          <DaysInSpace
            launched={story.launched}
            date={date.format(new Date(story.launched))}
          />
          <Sources
            story={story}
            id="parts"
            of={unique([
              ...story.introSources,
              ...story.wholeSources,
              ...story.parts.flatMap(({ sources }) => sources),
            ])}
            note="The model and the drawing are our own and are simplified: small parts are missing, and the colours are approximate."
          />
        </div>
        <a className={ui.button} href={story.newest.url}>
          {story.newest.label} <Arrow />
        </a>
      </div>
      <PartPicker
        title="Take a closer look"
        whole="Whole telescope"
        intro={story.whole}
        parts={story.parts.map(({ part, name, text }) => ({
          part,
          name,
          text: <RichText>{text}</RichText>,
        }))}
      >
        <figure className={styles.telescope}>{drawing}</figure>
      </PartPicker>
    </section>
  );
}

/** Things that happened one after the other, while the telescope shows them. */
export function Steps({
  story,
  stage,
  title,
  steps,
  drawing,
}: {
  story: TelescopeStory;
  stage: "unfolding" | "visits";
  title: string;
  steps: readonly {
    id: string;
    date: string;
    title: string;
    text: string;
    sources: number[];
  }[];
  drawing: ReactNode;
}) {
  return (
    <ScrollScene
      stage={stage}
      steps={steps.length}
      className={styles.unfolding}
      labelledBy={`${stage}-title`}
    >
      <div className={styles.folded} data-place={stage}>
        {drawing}
      </div>
      <div className={styles.steps}>
        <h2 id={`${stage}-title`}>{title}</h2>
        <ol style={{ "--count": steps.length } as CSSProperties}>
          {steps.map(({ id, date, title, text }) => (
            <li key={id}>
              <p className={styles.date}>{date}</p>
              <h3>{title}</h3>
              <p>
                <RichText>{text}</RichText>
              </p>
            </li>
          ))}
        </ol>
        <Sources
          story={story}
          id={stage}
          of={unique(steps.flatMap(({ sources }) => sources))}
        />
      </div>
    </ScrollScene>
  );
}

/** The way from Earth to L2. */
export function Trip({
  story,
  drawing,
}: {
  story: Extract<TelescopeStory, { trip: unknown }>;
  drawing: ReactNode;
}) {
  const { trip } = story;
  return (
    <ScrollScene stage="trip" className={styles.trip} labelledBy="trip-title">
      <div className={styles.far}>
        <h2 id="trip-title">{trip.title}</h2>
        <TripDistance km={trip.km} />
      </div>
      <div
        className={styles.line}
        data-line
        style={{ "--moon": trip.moonKm / trip.km } as CSSProperties}
        aria-hidden="true"
      >
        <span className={styles.earth}>Earth</span>
        <span className={styles.moon}>Moon</span>
        <span className={styles.place}>L2</span>
        <span className={styles.craft}>{drawing}</span>
      </div>
      <div className={styles.arrived}>
        <h3>{trip.arrived}</h3>
        <p>
          <RichText>{trip.text}</RichText>
        </p>
        <Sources
          story={story}
          id="trip"
          of={trip.sources}
          note="The distances on the line are to scale. The Moon is drawn at its average distance. The Earth, the Moon and the telescope are drawn far too large."
        />
      </div>
    </ScrollScene>
  );
}

export function Goals({ story }: { story: TelescopeStory }) {
  return (
    <section className={styles.goals} aria-labelledby="goals-title">
      <h2 id="goals-title">{story.goalsTitle}</h2>
      <ul>
        {story.goals.map(({ value, label }) => (
          <li key={value}>
            <strong>{value}</strong>
            <span>
              <RichText>{label}</RichText>
            </span>
          </li>
        ))}
      </ul>
      <Sources
        story={story}
        id="goals"
        of={unique(story.goals.flatMap(({ sources }) => sources))}
        note={story.goalsNote}
      />
    </section>
  );
}

export function Ending({ story }: { story: TelescopeStory }) {
  const { end } = story;
  return (
    <section className={styles.end} data-stage="end" aria-labelledby="end-title">
      <h2 id="end-title">{end.title}</h2>
      <p className={styles.lead}>{end.text}</p>
      <a className={ui.button} href={end.link.url}>
        {end.link.label} <Arrow />
      </a>
      <div className={styles.since}>
        {end.name} <Sources story={story} id="end" of={end.sources} />
      </div>
    </section>
  );
}
