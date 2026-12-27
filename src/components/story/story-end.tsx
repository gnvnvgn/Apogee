import { Info } from "../info";
import { RichText } from "../rich-text";
import { ElectronDrawing } from "./electron-drawing";
import { FalconDrawing } from "./falcon-drawing";
import { SaturnDrawing } from "./saturn-drawing";
import { ShuttleDrawing } from "./shuttle-drawing";
import { entries, timeline } from "@/lib/content/entries";
import type { Beat, Source, Story } from "@/lib/content/schema";
import { storyLinks } from "@/lib/story-links";
import Link from "next/link";
import type { ComponentType, CSSProperties } from "react";
import styles from "./story-end.module.css";

const number = (value: number) => Math.round(value).toLocaleString("en-GB");

/** The rockets with a story of their own. `view` is the height of the drawing in metres. */
const rockets: {
  id: string;
  Drawing: ComponentType<{ state: string }>;
  view: number;
}[] = [
  { id: "saturn-v", Drawing: SaturnDrawing, view: 114 },
  { id: "falcon-9", Drawing: FalconDrawing, view: 72 },
  { id: "space-shuttle", Drawing: ShuttleDrawing, view: 58 },
  { id: "electron", Drawing: ElectronDrawing, view: 18.25 },
];
const tallest = Math.max(...rockets.map(({ view }) => view));

const milestone = (id: string) => timeline.find((rocket) => rocket.id === id)!;
const nameOf = (id: string) => entries.find((entry) => entry.id === id)!.name;

/** Every source of the page once, also those for the heights of the other rockets. */
export function sourceList(story: Story): Source[] {
  const heights = rockets.map(({ id }) => milestone(id).heightSource);
  const all = [...story.sources, ...heights];
  return all.filter(({ url }, i) => all.findIndex((other) => other.url === url) === i);
}

/** A figure in the table, with a mark when it was not measured on this flight. */
function Figure({ value, unit, mark }: { value?: number; unit: string; mark?: string }) {
  if (value === undefined) return <span className={styles.unknown}>Not known</span>;
  return (
    <>
      <span className={styles.figure}>
        {number(value)} {unit}
      </span>
      {mark && (
        <>
          {" "}
          <span className={styles.tag}>{mark}</span>
        </>
      )}
    </>
  );
}

function Table({ beats }: { beats: Beat[] }) {
  const fastest = Math.max(...beats.map(({ speed = 0 }) => speed));
  // On small screens every row becomes a block. The roles keep it a table for screen readers.
  return (
    <div className={styles.table}>
      <table role="table">
        <thead role="rowgroup">
          <tr role="row">
            <th scope="col" role="columnheader">
              Moment
            </th>
            <th scope="col" role="columnheader">
              Time since lift-off
            </th>
            <th scope="col" role="columnheader">
              Height
            </th>
            <th scope="col" role="columnheader">
              Speed
            </th>
          </tr>
        </thead>
        <tbody role="rowgroup">
          {beats.map((beat) => (
            <tr key={beat.id} role="row">
              <th scope="row" role="rowheader">
                <a href={`#${beat.id}`}>{beat.title}</a>
              </th>
              <td role="cell" data-label="Time">
                {beat.time}
                {beat.beforeLanding && " before landing"}
                {beat.timePlanned && (
                  <>
                    {" "}
                    <span className={styles.tag}>planned</span>
                  </>
                )}
              </td>
              <td role="cell" data-label="Height">
                <Figure value={beat.height} unit="km" mark={beat.basis} />
              </td>
              <td role="cell" data-label="Speed">
                {beat.speed === undefined ? (
                  <span className={styles.unknown}>Not listed</span>
                ) : (
                  <Figure value={beat.speed} unit="km an hour" mark={beat.basis} />
                )}
                {Boolean(beat.speed) && (
                  <span
                    className={styles.bar}
                    style={{ "--share": beat.speed! / fastest } as CSSProperties}
                    aria-hidden="true"
                  />
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** What stays after the flight: the figures, what came next, other rockets and the sources. */
export function StoryEnd({ story }: { story: Story }) {
  return (
    <div id="numbers" className={styles.end} data-zone="deep">
      <section aria-labelledby="facts-title">
        <h2 id="facts-title">The flight in numbers</h2>
        <ul className={styles.facts}>
          {story.facts.map(({ value, unit, label }) => (
            <li key={label}>
              <strong>
                {value} <span>{unit}</span>
              </strong>
              <p>{label}</p>
            </li>
          ))}
        </ul>
      </section>

      <div className={styles.columns}>
        <section className={styles.steps} aria-labelledby="steps-title">
          <h2 id="steps-title">Step by step</h2>
          <Table beats={story.beats.filter(({ basis }) => basis !== "average")} />
        </section>
        <section className={styles.notes} aria-labelledby="notes-title">
          <h2 id="notes-title">
            About these figures{" "}
            <Info id="all-sources" label="Sources">
              <ul className={styles.sources}>
                {sourceList(story).map(({ title, publisher, url }) => (
                  <li key={url}>
                    <a href={url}>{title}</a>, {publisher}
                  </li>
                ))}
              </ul>
            </Info>
          </h2>
          {story.notes.map(({ title, text }, index) => (
            <details key={title} open={index === 0}>
              <summary>{title}</summary>
              <p>{text}</p>
            </details>
          ))}
        </section>

        <section className={styles.next} aria-labelledby="next-title">
          <h2 id="next-title">What came next</h2>
          <ol>
            {story.next.map(({ title, text }) => (
              <li key={title}>
                <h3>{title}</h3>
                <p>
                  <RichText>{text}</RichText>
                </p>
              </li>
            ))}
          </ol>
        </section>
        <section className={styles.others} aria-labelledby="others-title">
          <h2 id="others-title">Follow another rocket</h2>
          <ul>
            {rockets.map(({ id, Drawing, view }) => {
              const here = id === story.id;
              const card = (
                <>
                  <span
                    className={styles.rocket}
                    style={{ "--tall": view / tallest } as CSSProperties}
                  >
                    <Drawing state="parts" />
                  </span>
                  <strong>{nameOf(id)}</strong>
                  <span>
                    {milestone(id).height} m{here && ", this story"}
                  </span>
                </>
              );
              return (
                <li key={id}>
                  {here ? (
                    <div aria-current="page">{card}</div>
                  ) : (
                    <Link href={storyLinks[id]!.href}>{card}</Link>
                  )}
                </li>
              );
            })}
          </ul>
          <p>
            Drawn at the same scale.{" "}
            <Link href="/rockets">See them next to more rockets</Link>
          </p>
        </section>
      </div>
    </div>
  );
}
