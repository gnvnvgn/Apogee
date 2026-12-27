import { Compare } from "@/components/rockets/compare";
import { RocketLight } from "@/components/rockets/rocket-drawing";
import { nameOf, Timeline } from "@/components/rockets/timeline";
import { StarSky } from "@/components/star-sky";
import { Term } from "@/components/term";
import { timeline } from "@/lib/content/entries";
import type { Metadata } from "next";
import styles from "./rockets.module.css";

export const metadata: Metadata = {
  title: "Rockets from the 1950s to today",
  description: "Twenty rockets drawn at the same scale, from Sputnik to New Glenn.",
};

const format = new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: "UTC" });
const dateText = (date: string) =>
  date.length === 4 ? date : format.format(new Date(date));

export default function RocketsPage() {
  return (
    <main className={styles.main} data-zone="deep">
      <StarSky />
      <RocketLight />
      <Timeline>
        <h1 id="rockets-title">Rockets, side by side</h1>
        <p>
          Twenty <Term id="rocket">rockets</Term> at the same scale, from 1957 to today.
        </p>
      </Timeline>
      <section className={styles.block} aria-labelledby="compare-title">
        <h2 id="compare-title">Put two next to each other</h2>
        <Compare
          rockets={timeline.map((rocket) => ({
            id: rocket.id,
            name: nameOf(rocket),
            height: rocket.height,
          }))}
        />
      </section>
      <section className={styles.block} aria-labelledby="numbers-title">
        <h2 id="numbers-title">The numbers and where they come from</h2>
        <div
          className={styles.scroll}
          tabIndex={0}
          role="region"
          aria-labelledby="numbers-title"
        >
          <table aria-labelledby="numbers-title">
            <thead>
              <tr>
                <th scope="col">Rocket</th>
                <th scope="col">Height</th>
                <th scope="col">First flight</th>
                <th scope="col">From</th>
                <th scope="col">Good to know</th>
              </tr>
            </thead>
            <tbody>
              {timeline.map((rocket) => (
                <tr key={rocket.id}>
                  <th scope="row">
                    <Term id={rocket.id}>{nameOf(rocket)}</Term>
                  </th>
                  <td>
                    {rocket.height} m
                    <a href={rocket.heightSource.url}>
                      {rocket.heightSource.publisher}
                      <span className={styles.hidden}>
                        : source for the height of {nameOf(rocket)}
                      </span>
                    </a>
                  </td>
                  <td>
                    {dateText(rocket.firstFlight)}
                    <a href={rocket.flightSource.url}>
                      {rocket.flightSource.publisher}
                      <span className={styles.hidden}>
                        : source for the first flight of {nameOf(rocket)}
                      </span>
                    </a>
                  </td>
                  <td>{rocket.country}</td>
                  <td>{rocket.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className={styles.note}>
          This is a selection, not a complete list. The heights are to scale. The shapes
          and colours are our own simplified models, so small parts are missing and widths
          are approximate. The figure next to each rocket is 1.7 metres tall.
        </p>
      </section>
    </main>
  );
}
