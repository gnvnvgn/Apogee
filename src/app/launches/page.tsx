import { DataUpdated } from "@/components/data-updated";
import { Info } from "@/components/info";
import { type LaunchItem, LaunchList } from "@/components/launches/launch-list";
import { LaunchRow } from "@/components/launches/launch-row";
import styles from "@/components/launches/launches.module.css";
import { Term } from "@/components/term";
import { getUpcomingLaunches, type Launch } from "@/lib/data/launches";
import { type Article, articlesForLaunch, getLaunchNews } from "@/lib/data/news";
import { getExactness } from "@/lib/countdown";
import { type Options, uniqueOptions, whenOptions } from "@/lib/launch-filters";
import { isDayKnown } from "@/lib/launch-text";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";

export const metadata: Metadata = {
  title: "Upcoming rocket launches",
  description: "The next rocket launches, with a countdown and a plain explanation.",
};

const where = ({ pad }: Launch) =>
  pad.country
    ? { value: pad.country.code, label: pad.country.name }
    : { value: "unknown", label: "Not known" };
const who = ({ provider }: Launch) => ({
  value: String(provider.id),
  label: provider.name,
});
const mission = ({ mission }: Launch) => {
  const type = mission?.type ?? "Unknown";
  return { value: type, label: type === "Unknown" ? "Not known" : type };
};

const DAY = 86_400_000;

/** A launch known only to the day may still go until that day is over. */
const isPast = (launch: Launch, now: number) =>
  isDayKnown(launch) && Date.parse(launch.time) + (getExactness(launch) ? 0 : DAY) < now;

function toItem(launch: Launch, news: Article[], now: number): LaunchItem {
  return {
    id: launch.id,
    facts: {
      who: who(launch).value,
      where: where(launch).value,
      mission: mission(launch).value,
      day: isDayKnown(launch) ? Date.parse(launch.time) : null,
    },
    isPast: isPast(launch, now),
    place:
      launch.pad.latitude !== null && launch.pad.longitude !== null
        ? {
            latitude: launch.pad.latitude,
            longitude: launch.pad.longitude,
            name: launch.pad.location.split(",")[0],
          }
        : undefined,
    row: (
      <LaunchRow
        launch={launch}
        articles={articlesForLaunch(news, launch.id)}
        now={now}
      />
    ),
  };
}

async function load() {
  await connection();
  const [launches, news] = await Promise.all([getUpcomingLaunches(), getLaunchNews()]);
  return { launches, news, now: Date.now() };
}

async function Launches() {
  const { launches, news, now } = await load();
  if (launches.status === "unavailable") {
    return (
      <div className={styles.loading}>
        <h1>Upcoming launches</h1>
        <DataUpdated result={launches} />
      </div>
    );
  }
  const list = launches.data;
  const articles = news.status === "unavailable" ? [] : news.data;
  const options: Options = {
    when: whenOptions,
    who: uniqueOptions(list.map(who)),
    where: uniqueOptions(list.map(where)),
    mission: uniqueOptions(list.map(mission)),
  };
  return (
    <LaunchList
      items={list.map((launch) => toItem(launch, articles, now))}
      options={options}
      now={now}
      about={
        <Info id="about-list" label="About this list, and sources">
          <p>
            These are the next {list.length} launches in{" "}
            <a href="https://thespacedevs.com/llapi">Launch Library 2</a>, a free launch
            database. Dates change often. The <Term id="launch-status">status</Term> of a
            launch tells you how certain it is. Times are in your own time zone, unless
            they say UTC.
          </p>
          <DataUpdated result={launches} />
          <p>
            News: <a href="https://www.spaceflightnewsapi.net/">Spaceflight News API</a>.
          </p>
          <DataUpdated result={news} />
          <p>
            Land on the globe:{" "}
            <a href="https://www.naturalearthdata.com/">Natural Earth</a>.
          </p>
          <p>
            <Link href="/data">Where all our data comes from</Link>
          </p>
        </Info>
      }
      title={
        <>
          <h1>Upcoming launches</h1>

          {launches.status === "stale" && <p>This list may be out of date.</p>}
        </>
      }
    />
  );
}

export default function LaunchesPage() {
  return (
    <main className={styles.main} data-zone="deep">
      <Suspense
        fallback={
          <div className={styles.loading}>
            <h1>Upcoming launches</h1>
            <p>Loading launches…</p>
          </div>
        }
      >
        <Launches />
      </Suspense>
    </main>
  );
}
