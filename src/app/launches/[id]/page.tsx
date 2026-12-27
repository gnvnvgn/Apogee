import { Arrow } from "@/components/arrow";
import { Countdown, LaunchTime } from "@/components/countdown";
import { DataUpdated } from "@/components/data-updated";
import { CountdownFrame } from "@/components/home/countdown-frame";
import { Info } from "@/components/info";
import { LaunchDate } from "@/components/launch-details";
import { LaunchOrbit } from "@/components/launches/launch-orbit";
import { OrbitSketch } from "@/components/launches/orbit-sketch";
import { LiveTerm } from "@/components/live-term";
import { RichText } from "@/components/rich-text";
import { RocketLight } from "@/components/rockets/rocket-drawing";
import { RocketPieces } from "@/components/rockets/rocket-pieces";
import { RocketStand } from "@/components/rockets/rocket-stand";
import { nameOf } from "@/components/rockets/timeline";
import { StarSky } from "@/components/star-sky";
import { Term } from "@/components/term";
import ui from "@/components/ui.module.css";
import { findDrawn, findEntry } from "@/lib/content/entries";
import { getExactness, isPlanned } from "@/lib/countdown";
import { getLaunch, type Launch } from "@/lib/data/launches";
import { articlesForLaunch, getLaunchNews } from "@/lib/data/news";
import { boosterTexts, known, missionText, ordinal, placeText } from "@/lib/launch-text";
import { makeOrbit } from "@/lib/orbit-path";
import { drawings, widthOf } from "@/lib/rocket-drawings";
import { piecesOf } from "@/lib/rocket-pieces";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { type ReactNode, Suspense } from "react";
import styles from "./launch.module.css";

export const metadata: Metadata = {
  title: "One launch, up close",
  description: "The rocket, the people behind it, the launch site and the time left.",
};

const number = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 1 });
const whole = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 0 });
const day = new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: "UTC" });

function Fact({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

/** The period in which the rocket may leave, with the planned moment in it. */
function LaunchWindow({ launch }: { launch: Launch }) {
  const { windowStart, windowEnd, time } = launch;
  if (!windowStart || !windowEnd || !getExactness(launch)) return null;
  const [from, to, at] = [windowStart, windowEnd, time].map((one) => Date.parse(one));
  if (to - from < 60_000 || at < from || at > to) return null;
  const minutes = Math.round((to - from) / 60_000);
  const long =
    minutes < 90 ? `${minutes} minutes` : `${number.format(minutes / 60)} hours`;
  return (
    <div className={styles.window}>
      <p>
        <Term id="launch-window">Launch window</Term> <b>{long}</b>
      </p>
      <div
        className={styles.bar}
        style={{ "--at": (at - from) / (to - from) } as React.CSSProperties}
        aria-hidden="true"
      />
      <p className={styles.ends}>
        <LaunchTime time={windowStart} style="short" />
        <LaunchTime time={windowEnd} style="short" />
      </p>
    </div>
  );
}

const siteTime = (launch: Launch) => {
  const { timeZone } = launch.pad;
  if (!timeZone || !getExactness(launch)) return;
  try {
    return new Intl.DateTimeFormat("en-GB", {
      weekday: "long",
      hour: "2-digit",
      minute: "2-digit",
      timeZone,
    }).format(new Date(launch.time));
  } catch {
    // A time zone that this computer does not know.
  }
};

/** What we know about the path, and honestly what in the picture is our own estimate. */
function PathFacts({ launch }: { launch: Launch }) {
  const orbit = launch.mission?.orbit && known(launch.mission.orbit);
  if (!orbit) return null;
  const { latitude, longitude } = launch.pad;
  const entry = findEntry({ kind: "orbit", name: orbit });
  const path =
    latitude !== null && longitude !== null
      ? makeOrbit(orbit, { latitude, longitude })
      : undefined;
  const lap = path?.minutes;
  return (
    <section className={styles.path} aria-labelledby="path-title">
      <h2 id="path-title">Where it goes</h2>
      <p className={styles.lead}>
        <LiveTerm kind="orbit" name={orbit} />
      </p>
      {entry && <p>{entry.summary}</p>}
      {path && (
        <>
          <dl className={styles.facts}>
            {path.goal ? (
              <Fact label={path.goal.name === "Moon" ? "To the Moon" : "To L2"}>
                about {whole.format(path.goal.away)} km
              </Fact>
            ) : (
              <Fact label="Drawn at">
                {path.high > path.low
                  ? `${whole.format(path.low)} to ${whole.format(path.high)} km high`
                  : `${whole.format(path.low)} km high`}
              </Fact>
            )}
            {lap && (
              <Fact label="Once around Earth">
                {lap < 180
                  ? `about ${Math.round(lap)} minutes`
                  : `about ${number.format(lap / 60)} hours`}
              </Fact>
            )}
          </dl>
          <p className={styles.note}>
            {path.goal
              ? "In the picture the size of Earth is right, but the distance is much too short: the real one does not fit on a screen."
              : `The picture is to scale. Our source names only the kind of orbit, so we chose the height: ${path.because}.`}{" "}
            The direction is our own estimate.
            {lap ? " We worked out the time from the height." : ""}
          </p>
        </>
      )}
    </section>
  );
}

function Rocket({ launch, isOver }: { launch: Launch; isOver: boolean }) {
  const { rocket, maker, provider, build, boosters } = launch;
  const entry = findEntry({ kind: "rocket", ...rocket });
  const drawn = findDrawn(rocket);
  const flown = boosterTexts(boosters, isOver);
  const size = drawn
    ? { height: drawn.height, width: widthOf(drawings[drawn.id]) }
    : build.height && build.width
      ? { height: build.height, width: build.width }
      : undefined;
  return (
    <section
      className={styles.rocket}
      data-stage={size ? "" : undefined}
      aria-labelledby="rocket-title"
    >
      <div className={styles.words}>
        <h2 id="rocket-title">{rocket.name}</h2>
        {entry && <p className={styles.lead}>{entry.summary}</p>}
        {flown.map((text) => (
          <p key={text}>{text}</p>
        ))}
        {entry && (
          <Link className={ui.button} href={`/rockets/${entry.id}`}>
            More about {entry.name} <Arrow />
          </Link>
        )}
      </div>
      {size && (
        <div className={styles.stage}>
          <RocketStand
            id={drawn?.id}
            name={drawn ? nameOf(drawn) : rocket.name}
            {...size}
            hasRuler={!drawn}
          />
        </div>
      )}
      <div className={styles.details}>
        {drawn && piecesOf(drawn.id) && <RocketPieces id={drawn.id} />}
        {size && (
          <p className={styles.note}>
            {drawn
              ? `Our own simplified model of ${nameOf(drawn)}, not a photo. The version that flies may look a little different.`
              : "We have no model of this rocket yet. The lines show only its height and width, as our source gives them."}
          </p>
        )}
        <dl className={styles.facts}>
          {maker && (
            <Fact label="Built by">
              <LiveTerm kind="provider" id={maker.id} name={maker.name} />
            </Fact>
          )}
          {maker?.id !== provider.id && (
            <Fact label="Launched by">
              <LiveTerm kind="provider" id={provider.id} name={provider.name} />
            </Fact>
          )}
          {build.height && <Fact label="Height">{number.format(build.height)} m</Fact>}
          {build.mass && (
            <Fact label="Weight at lift-off">{number.format(build.mass)} tonnes</Fact>
          )}
          {build.firstFlight && (
            <Fact label="First flight of this version">
              {day.format(new Date(build.firstFlight))}
            </Fact>
          )}
          {build.flights !== null && build.successes !== null && (
            <Fact label="Flights so far">
              {build.flights === 0
                ? "None yet"
                : `${number.format(build.flights)}, of which ${number.format(build.successes)} successful`}
            </Fact>
          )}
        </dl>
      </div>
    </section>
  );
}

function Company({ launch }: { launch: Launch }) {
  const { maker, provider } = launch;
  const people = [maker, provider].flatMap((one) => {
    const entry = one && findEntry({ kind: "provider", id: one.id, name: one.name });
    return entry ? [entry] : [];
  });
  const shown = [...new Map(people.map((entry) => [entry.id, entry])).values()];
  if (shown.length === 0) return null;
  return (
    <section className={styles.words} aria-labelledby="company-title">
      <h2 id="company-title">Who is behind it</h2>
      {shown.map((entry) => (
        <article key={entry.id} className={styles.company}>
          <h3 className={styles.lead}>
            <Term id={entry.id}>{entry.name}</Term>
          </h3>
          <p>{entry.summary}</p>
          <p>
            <RichText>{entry.explanation[0]}</RichText>
          </p>
        </article>
      ))}
    </section>
  );
}

function Place({ launch }: { launch: Launch }) {
  const { pad, thisYear } = launch;
  const local = siteTime(launch);
  return (
    <section className={styles.words} aria-labelledby="place-title">
      <h2 id="place-title">Where it starts</h2>
      <p className={styles.lead}>{pad.location.split(",")[0]}</p>
      <dl className={styles.facts}>
        {known(pad.name) && <Fact label="Launch pad">{pad.name}</Fact>}
        {pad.country && <Fact label="Country">{pad.country.name}</Fact>}
        {pad.latitude !== null && pad.longitude !== null && (
          <Fact label="On the map">{placeText(pad.latitude, pad.longitude)}</Fact>
        )}
        {local && <Fact label="Lift-off, in local time there">{local}</Fact>}
        {thisYear.here && (
          <Fact label="This year from here">{ordinal(thisYear.here)} launch</Fact>
        )}
        {thisYear.world && (
          <Fact label="This year in the world">
            {ordinal(thisYear.world)} launch to orbit
          </Fact>
        )}
      </dl>
    </section>
  );
}

/** The launch with the moment we looked it up, which decides whether it still counts down. */
async function loadLaunch(id: string) {
  const [{ launch, result }, news] = await Promise.all([getLaunch(id), getLaunchNews()]);
  return { launch, result, news, now: Date.now() };
}

async function LaunchView({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  const { launch, result, news, now } = await loadLaunch(id);
  if (!launch) {
    return (
      <div className={styles.gone}>
        <h1>We cannot find this launch</h1>
        {result.status === "unavailable" ? (
          <DataUpdated result={result} />
        ) : (
          <p>It is no longer in our list of coming and recent launches.</p>
        )}
        <Link className={ui.button} href="/launches">
          All launches <Arrow />
        </Link>
      </div>
    );
  }
  const { rocket, provider, mission, pad, status } = launch;
  const exact = getExactness(launch);
  const isCounting = exact && isPlanned(launch) && Date.parse(launch.time) > now;
  const text = missionText(launch);
  const orbit = mission?.orbit && known(mission.orbit);
  const articles =
    news.status === "unavailable" ? [] : articlesForLaunch(news.data, launch.id);
  const hasGlobe = pad.latitude !== null && pad.longitude !== null;
  const start = pad.location.split(",")[0];
  const path =
    orbit && hasGlobe
      ? makeOrbit(orbit, { latitude: pad.latitude!, longitude: pad.longitude! })
      : undefined;
  return (
    <>
      <section className={styles.opening}>
        {hasGlobe && (
          <LaunchOrbit
            latitude={pad.latitude!}
            longitude={pad.longitude!}
            orbit={path && orbit ? orbit : undefined}
            time={exact ? Date.parse(launch.time) : undefined}
            place={start}
            goal={
              path?.goal && `${path.goal.name === "Moon" ? "Moon" : "L2"}, not to scale`
            }
            label={`Earth, with a mark at ${start}${path ? ` and the path to ${orbit}` : ""}`}
          >
            {path && orbit && <OrbitSketch orbit={orbit} />}
          </LaunchOrbit>
        )}
        <div className={styles.head}>
          <Link className={styles.back} href="/launches">
            All launches
          </Link>
          <h1>{(mission && known(mission.name)) ?? "Mission not named"}</h1>
          <p className={styles.names}>
            <LiveTerm kind="rocket" {...rocket} />{" "}
            <span>
              by <LiveTerm kind="provider" id={provider.id} name={provider.name} />
            </span>
          </p>
          {isCounting ? (
            <CountdownFrame time={launch.time}>
              <Countdown time={launch.time} exact={exact} now={now} />
              <p className={styles.when}>
                <LaunchDate launch={launch} />
              </p>
            </CountdownFrame>
          ) : (
            <p className={styles.date}>
              <LaunchDate launch={launch} />
            </p>
          )}
          {result.status === "stale" && (
            <p className={styles.stale}>This may be out of date.</p>
          )}
        </div>
        <dl className={styles.card}>
          <Fact label="Status">
            <LiveTerm kind="status" name={status.name} />
          </Fact>
          <Fact label="From">{start}</Fact>
          <Fact label="To">
            {orbit ? <LiveTerm kind="orbit" name={orbit} /> : "Not known"}
          </Fact>
          {mission && known(mission.type) && (
            <Fact label="Kind of mission">
              <LiveTerm kind="mission" name={mission.type} />
            </Fact>
          )}
        </dl>
      </section>

      <section className={styles.mission} aria-labelledby="mission-title">
        <div className={styles.words}>
          <h2 id="mission-title">The mission</h2>
          {text ? (
            <figure>
              <blockquote>{text.replace(/\s*\n\s*/g, "\n\n")}</blockquote>
              <figcaption>In the words of Launch Library</figcaption>
            </figure>
          ) : (
            <p>Our source does not describe this mission yet.</p>
          )}
          <LaunchWindow launch={launch} />
        </div>
        <PathFacts launch={launch} />
      </section>

      <Rocket launch={launch} isOver={Date.parse(launch.time) < now} />

      <div className={styles.pair}>
        <Company launch={launch} />
        <Place launch={launch} />
      </div>

      {articles.length > 0 && (
        <section className={styles.press} aria-labelledby="news-title">
          <h2 id="news-title">In the news</h2>
          <ul className={styles.news}>
            {articles.slice(0, 4).map(({ id, title, url, site }) => (
              <li key={id}>
                <a href={url}>{title}</a> <span>{site}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className={styles.source}>
        <p>
          All facts about this launch: <a href={launch.sourceUrl}>Launch Library 2</a>{" "}
          (raw data). Launch times often change.
        </p>
        <DataUpdated result={result} />
        <Info id="about-launch" label="More about the sources of this page">
          {exact === "hour" && <p>This time is only known to about an hour.</p>}
          {hasGlobe && (
            <p>
              Maps of Earth:{" "}
              <a href="https://www.solarsystemscope.com/textures/">Solar System Scope</a>,{" "}
              <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>. We
              show them on a ball, with light and air of our own.{" "}
              {exact
                ? "Day and night are as they will be at lift-off."
                : "The daylight is only an example, because the time is not known yet."}
            </p>
          )}
          {articles.length > 0 && (
            <p>
              News: <a href="https://www.spaceflightnewsapi.net/">Spaceflight News API</a>
              .
            </p>
          )}
          <p>
            The explanations of rockets and companies have their own sources. Open a name
            to see them.
          </p>
        </Info>
      </section>
    </>
  );
}

export default function LaunchPage({ params }: PageProps<"/launches/[id]">) {
  return (
    <main className={styles.main} data-zone="deep">
      <StarSky />
      <RocketLight />
      <Suspense
        fallback={
          <div className={styles.gone}>
            <p>Loading this launch…</p>
          </div>
        }
      >
        <LaunchView params={params} />
      </Suspense>
    </main>
  );
}
