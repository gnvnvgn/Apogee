import { findNextLaunch } from "@/lib/countdown";
import type { Launch } from "@/lib/data/launches";
import type { Result } from "@/lib/data/source";
import { known } from "@/lib/launch-text";
import Link from "next/link";
import { Arrow } from "./arrow";
import { Countdown } from "./countdown";
import { DataUpdated } from "./data-updated";
import { HeaderCountdown } from "./header-status";
import { CountdownFrame } from "./home/countdown-frame";
import styles from "./home/home.module.css";
import { Info } from "./info";
import { LaunchDate } from "./launch-details";
import { LiveTerm } from "./live-term";
import { Term } from "./term";
import ui from "./ui.module.css";

interface NextLaunchProps {
  result: Result<Launch[]>;
  now: number;
}

/** The place in as few words as possible: "Cape Canaveral SFS, FL, USA" loses its tail. */
const shortPlace = (location: string) => location.split(",")[0];

export function NextLaunch({ result, now }: NextLaunchProps) {
  const next =
    result.status === "unavailable" ? undefined : findNextLaunch(result.data, now);
  if (!next) {
    return (
      <div className={styles.quiet}>
        {result.status === "unavailable" ? (
          <DataUpdated result={result} />
        ) : (
          <p>No launch in our list has a confirmed time right now.</p>
        )}
        <Link className={ui.button} href="/launches">
          All launches
        </Link>
      </div>
    );
  }

  const { launch, exact } = next;
  const { rocket, provider, mission, pad, status } = launch;
  return (
    <>
      <div className={styles.what}>
        <p className={styles.names}>
          <LiveTerm kind="rocket" {...rocket} />{" "}
          <span>
            by <LiveTerm kind="provider" id={provider.id} name={provider.name} />
          </span>
        </p>
        <div className={styles.mission}>
          <span>{(mission && known(mission.name)) ?? "Mission name not known"}</span>
          <Info id="about-countdown" label="About this countdown">
            {exact === "hour" && <p>This launch time is only known to about an hour.</p>}
            <p>
              Launch times often change. Status:{" "}
              <LiveTerm kind="status" name={status.name} />. This is the next launch in
              our list with a <Term id="launch-status">known time</Term>.
            </p>
            <DataUpdated result={result} />
            <p>
              Source: <a href="https://thespacedevs.com/llapi">Launch Library 2</a>. Land
              on the globe: <a href="https://www.naturalearthdata.com/">Natural Earth</a>.
            </p>
          </Info>
        </div>
      </div>
      <CountdownFrame key={launch.id} time={launch.time}>
        <Countdown time={launch.time} exact={exact} now={now} />
        <p className={styles.when}>
          <LaunchDate launch={launch} />
        </p>
        <Link className={styles.open} href={`/launches/${launch.id}`}>
          About this launch <Arrow />
        </Link>
      </CountdownFrame>
      {result.status === "stale" && (
        <p className={styles.stale}>This may be out of date.</p>
      )}
      <p
        className={ui.hidden}
        data-pad
        data-latitude={pad.latitude ?? undefined}
        data-longitude={pad.longitude ?? undefined}
      >
        From <span>{shortPlace(pad.location)}</span>
      </p>
      <HeaderCountdown time={launch.time} exact={exact} now={now} />
    </>
  );
}

/** The launches after the next one, one line each. */
export function UpNext({ result, now }: NextLaunchProps) {
  if (result.status === "unavailable") return <DataUpdated result={result} />;
  const first = findNextLaunch(result.data, now)?.launch.id;
  const rest = result.data
    .filter(({ id, time }) => id !== first && Date.parse(time) > now)
    .sort((a, b) => Date.parse(a.time) - Date.parse(b.time))
    .slice(0, 4);
  if (rest.length === 0) return <p>No other launches are in our list right now.</p>;
  return (
    <ol className={styles.rows}>
      {rest.map((launch) => (
        <li key={launch.id}>
          <span className={styles.date}>
            <LaunchDate launch={launch} style="short" />
          </span>
          <Link href={`/launches/${launch.id}`}>
            {(launch.mission && known(launch.mission.name)) ?? "Mission not named"}
          </Link>
          <span className={styles.by}>
            <LiveTerm kind="rocket" {...launch.rocket} />
          </span>
        </li>
      ))}
    </ol>
  );
}
