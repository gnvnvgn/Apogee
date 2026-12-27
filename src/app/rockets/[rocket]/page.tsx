import { Arrow } from "@/components/arrow";
import { DataUpdated } from "@/components/data-updated";
import { Info } from "@/components/info";
import { LaunchDate } from "@/components/launch-details";
import { RichText } from "@/components/rich-text";
import { RocketDrawing, RocketLight } from "@/components/rockets/rocket-drawing";
import { RocketPieces } from "@/components/rockets/rocket-pieces";
import { RocketStand } from "@/components/rockets/rocket-stand";
import { nameOf } from "@/components/rockets/timeline";
import { StarSky } from "@/components/star-sky";
import ui from "@/components/ui.module.css";
import { entries, findEntry, timeline } from "@/lib/content/entries";
import type { Milestone } from "@/lib/content/schema";
import { getUpcomingLaunches } from "@/lib/data/launches";
import { known } from "@/lib/launch-text";
import { drawings, widthOf } from "@/lib/rocket-drawings";
import { piecesOf } from "@/lib/rocket-pieces";
import { storyLinks } from "@/lib/story-links";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import styles from "./rocket.module.css";

// The whole page depends on the rocket, so there is no useful part to show before it.
export const instant = false;

const rockets = entries.filter(({ kind, id }) => kind === "rocket" && !storyLinks[id]);
const find = (id: string) => rockets.find((rocket) => rocket.id === id);

export const generateStaticParams = () => rockets.map(({ id }) => ({ rocket: id }));

export async function generateMetadata({
  params,
}: PageProps<"/rockets/[rocket]">): Promise<Metadata> {
  const rocket = find((await params).rocket);
  return rocket
    ? { title: rocket.name, description: rocket.summary }
    : { title: "Page not found" };
}

const date = new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: "UTC" });
const dateText = (text: string) =>
  text.length === 4 ? text : date.format(new Date(text));

const loadLaunches = async () => ({
  result: await getUpcomingLaunches(),
  now: Date.now(),
});

/** The next flights of this rocket, from live data. */
async function Planned({ id, name }: { id: string; name: string }) {
  await connection();
  const { result, now } = await loadLaunches();
  if (result.status === "unavailable") return null;
  const launches = result.data
    .filter(
      ({ rocket, time }) =>
        findEntry({ kind: "rocket", ...rocket })?.id === id && Date.parse(time) > now,
    )
    .slice(0, 4);
  if (launches.length === 0) return null;
  return (
    <section className={styles.planned} aria-labelledby="planned-title">
      <h2 id="planned-title">Next flights</h2>
      <ol>
        {launches.map((launch) => (
          <li key={launch.id}>
            <span>
              <LaunchDate launch={launch} style="short" />
            </span>
            <Link href={`/launches/${launch.id}`}>
              {(launch.mission && known(launch.mission.name)) ?? "Mission not named"}{" "}
              <Arrow />
            </Link>
          </li>
        ))}
      </ol>
      <div className={styles.small}>
        <p>
          Planned flights of {name} in{" "}
          <a href="https://thespacedevs.com/llapi">Launch Library 2</a>.
        </p>
        <DataUpdated result={result} />
      </div>
    </section>
  );
}

/** All drawn rockets at one scale, this one lit. */
function Row({ now }: { now: string }) {
  return (
    <nav className={styles.row} aria-labelledby="row-title">
      <h2 id="row-title">Next to the others</h2>
      <ul>
        {timeline.map((rocket) => (
          <li key={rocket.id}>
            <Link
              href={`/rockets/${rocket.id}`}
              aria-current={rocket.id === now ? "page" : undefined}
            >
              <RocketDrawing id={rocket.id} height={rocket.height} />
              <span>{nameOf(rocket)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function Milestones({ rocket }: { rocket: Milestone }) {
  return (
    <dl className={styles.milestones}>
      <div>
        <dt>First flight</dt>
        <dd>{dateText(rocket.firstFlight)}</dd>
      </div>
      <div>
        <dt>From</dt>
        <dd>{rocket.country}</dd>
      </div>
    </dl>
  );
}

export default async function RocketPage({ params }: PageProps<"/rockets/[rocket]">) {
  const entry = find((await params).rocket);
  if (!entry) notFound();
  const drawn = timeline.find(({ id }) => id === entry.id);
  const [first, ...rest] = entry.explanation;
  const version = drawn && nameOf(drawn) !== entry.name ? nameOf(drawn) : undefined;
  return (
    <main className={styles.main} data-zone="deep">
      <StarSky hasButton={!drawn} />
      <RocketLight />
      <section className={styles.opening} data-drawn-rocket={drawn ? "" : undefined}>
        {drawn && (
          <RocketStand
            id={entry.id}
            name={nameOf(drawn)}
            height={drawn.height}
            width={widthOf(drawings[entry.id])}
            hasRuler
          />
        )}
        <div className={styles.words}>
          <Link className={styles.back} href="/rockets">
            All rockets
          </Link>
          <h1>{entry.name}</h1>
          <p className={styles.summary}>{entry.summary}</p>
          {drawn && <Milestones rocket={drawn} />}
          <div className={styles.about}>
            <Info id="about-rocket" label="About this picture, and sources">
              {drawn ? (
                <>
                  <p>
                    This is our own simplified model{version && ` of ${version}`}, not a
                    photo. Small parts are missing and widths are approximate. The figure
                    beside it is 1.7 metres tall.
                  </p>
                  {drawn.note && <p>{drawn.note}</p>}
                  <p>
                    Height:{" "}
                    <a href={drawn.heightSource.url}>{drawn.heightSource.title}</a>,{" "}
                    {drawn.heightSource.publisher}
                  </p>
                  <p>
                    First flight:{" "}
                    <a href={drawn.flightSource.url}>{drawn.flightSource.title}</a>,{" "}
                    {drawn.flightSource.publisher}
                  </p>
                </>
              ) : (
                <p>We have not drawn this rocket yet.</p>
              )}
            </Info>
          </div>
        </div>
      </section>

      <section className={styles.story} aria-labelledby="story-title">
        <h2 id="story-title" className={ui.hidden}>
          About {entry.name}
        </h2>
        <div className={styles.text}>
          <p className={styles.first}>
            <RichText>{first}</RichText>
          </p>
          {rest.map((paragraph) => (
            <p key={paragraph}>
              <RichText>{paragraph}</RichText>
            </p>
          ))}
        </div>
        <dl className={styles.facts}>
          {entry.facts.map(({ label, value, source }) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>
                {value}
                <a
                  href={entry.sources[source - 1].url}
                  aria-label={`Source: ${entry.sources[source - 1].publisher}, ${entry.sources[source - 1].title}`}
                >
                  {entry.sources[source - 1].publisher}
                </a>
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <Suspense fallback={null}>
        <Planned id={entry.id} name={entry.name} />
      </Suspense>

      <Row now={entry.id} />

      {drawn && piecesOf(entry.id) && (
        <section className={styles.story} aria-labelledby="pieces-title">
          <h2 id="pieces-title">What it is made of</h2>
          <RocketPieces id={entry.id} />
        </section>
      )}

      <section className={styles.sources} aria-labelledby="sources-title">
        <h2 id="sources-title">Sources</h2>
        <ul>
          {entry.sources.map(({ url, title, publisher }) => (
            <li key={url}>
              <a href={url}>{title}</a>, {publisher}
            </li>
          ))}
        </ul>
        <p>
          {entry.reviewedOn
            ? `Checked against these sources on ${date.format(new Date(entry.reviewedOn))}.`
            : "Not yet checked against its sources."}
        </p>
      </section>
    </main>
  );
}
