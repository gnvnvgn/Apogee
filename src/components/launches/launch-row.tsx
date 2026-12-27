import { getExactness, isPlanned } from "@/lib/countdown";
import type { Launch } from "@/lib/data/launches";
import type { Article } from "@/lib/data/news";
import { describeDate, isDayKnown, known, missionText } from "@/lib/launch-text";
import Link from "next/link";
import { Countdown, TimeLeft } from "../countdown";
import { CountdownFrame } from "../home/countdown-frame";
import { Info } from "../info";
import { LaunchDetails } from "../launch-details";
import { Arrow } from "../arrow";
import { Term } from "../term";
import ui from "../ui.module.css";
import { LaunchDay } from "./launch-day";
import styles from "./launches.module.css";

interface LaunchRowProps {
  launch: Launch;
  articles: Article[];
  now: number;
}

/** One launch. Opens to show what it is, when and where it flies, and news about it. */
export function LaunchRow({ launch, articles, now }: LaunchRowProps) {
  const exact = getExactness(launch);
  const text = missionText(launch);
  const name = launch.mission && known(launch.mission.name);
  const isCounting = exact && isPlanned(launch) && Date.parse(launch.time) > now;
  return (
    <details className={styles.launch}>
      <summary>
        {isDayKnown(launch) ? (
          <LaunchDay time={launch.time} hasTime={Boolean(exact)} />
        ) : (
          <span className={styles.rough}>
            {describeDate(launch.time, launch.precision?.name)}
          </span>
        )}
        <h3>{name ?? "Mission not named"}</h3>
        <span className={styles.rocket}>{launch.rocket.name}</span>
        <span className={styles.left}>
          {isCounting && <TimeLeft time={launch.time} now={now} />}
        </span>
      </summary>
      <div className={styles.body}>
        {isCounting ? (
          <CountdownFrame time={launch.time}>
            <Countdown time={launch.time} exact={exact} now={now} />
          </CountdownFrame>
        ) : (
          !exact && (
            <p className={styles.unsure}>
              The exact time is not known yet, so there is no{" "}
              <Term id="countdown">countdown</Term>.
            </p>
          )
        )}
        {text ? (
          <figure className={styles.about}>
            <blockquote>{text.replace(/\s*\n\s*/g, "\n\n")}</blockquote>
            <figcaption>In the words of Launch Library</figcaption>
          </figure>
        ) : (
          <p className={styles.unsure}>
            {name
              ? "Our source does not describe this mission yet."
              : "We do not know yet what this rocket will carry."}
          </p>
        )}
        <LaunchDetails launch={launch} />
        <Link className={ui.button} href={`/launches/${launch.id}`}>
          See this launch up close <Arrow />
        </Link>
        {articles.length > 0 && (
          <div>
            <h4>In the news</h4>
            <ul className={styles.news}>
              {articles.slice(0, 3).map(({ id, title, url, site }) => (
                <li key={id}>
                  <a href={url}>{title}</a> <span>{site}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
        <Info id={`about-${launch.id}`} label="Source of this launch">
          {exact === "hour" && <p>This time is only known to about an hour.</p>}
          <p>
            Source: <a href={launch.sourceUrl}>this launch in Launch Library 2</a> (raw
            data)
          </p>
        </Info>
      </div>
    </details>
  );
}
