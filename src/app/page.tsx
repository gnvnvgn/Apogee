import { Discover, Doors } from "@/components/home/discover";
import { Flights } from "@/components/home/flights";
import styles from "@/components/home/home.module.css";
import { HomeStage } from "@/components/home/home-stage";
import { SatelliteCount } from "@/components/home/satellite-count";
import { NextLaunch, UpNext } from "@/components/next-launch";
import { getUpcomingLaunches } from "@/lib/data/launches";
import { connection } from "next/server";
import Link from "next/link";
import { Suspense } from "react";
import { Arrow } from "@/components/arrow";
import { Info } from "@/components/info";
import ui from "@/components/ui.module.css";

async function getLaunchesNow() {
  await connection();
  return { result: await getUpcomingLaunches(), now: Date.now() };
}

async function LiveNextLaunch() {
  return <NextLaunch {...await getLaunchesNow()} />;
}

async function LiveUpNext() {
  return <UpNext {...await getLaunchesNow()} />;
}

export default function Home() {
  return (
    <HomeStage>
      <section className={styles.launch} data-scene="launch">
        <h1>Next lift-off</h1>
        <Suspense fallback={<p className={styles.loading}>Loading the next launch…</p>}>
          <LiveNextLaunch />
        </Suspense>
        <Doors />
      </section>

      <section
        className={styles.discover}
        data-scene="discover"
        aria-labelledby="discover-title"
        id="discover"
      >
        <div className={styles.head}>
          <h2 id="discover-title">Discover</h2>
          <Info id="about-discover" label="About these pictures">
            <p>
              These are pictures of our own 3D models. They are not photos, and the sizes
              do not compare.
            </p>
            <p>
              Maps of Mars and Saturn:{" "}
              <a href="https://www.solarsystemscope.com/textures/">Solar System Scope</a>{" "}
              (<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>),
              based on data from NASA. We sharpened them and softened the colours of Mars.
            </p>
          </Info>
        </div>
        <Discover />
      </section>

      <section
        className={styles.fly}
        data-scene="flights"
        aria-labelledby="flights-title"
        id="flights"
      >
        <h2 id="flights-title">Fly along</h2>
        <Flights />
      </section>

      <section
        className={styles.satellites}
        data-scene="satellites"
        aria-labelledby="satellites-title"
      >
        <div className={styles.pin}>
          <SatelliteCount />
          <Link className={ui.button} href="/satellites">
            Find one above you <Arrow />
          </Link>
        </div>
      </section>

      <section className={styles.next} data-scene="next" aria-labelledby="next-title">
        <h2 id="next-title">Up next</h2>
        <Suspense fallback={<p className={styles.loading}>Loading launches…</p>}>
          <LiveUpNext />
        </Suspense>
        <Link className={ui.button} href="/launches">
          All launches <Arrow />
        </Link>
      </section>

      <section className={styles.end} data-scene="end" aria-labelledby="end-title">
        <h2 id="end-title">Space, in plain words</h2>
        <ul>
          <li>
            <Link href="/rockets">
              Compare rockets <Arrow />
            </Link>
          </li>
          <li>
            <Link href="/glossary">
              Look up a word <Arrow />
            </Link>
          </li>
        </ul>
      </section>
    </HomeStage>
  );
}
