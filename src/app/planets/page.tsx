import { Info } from "@/components/info";
import { Overview } from "@/components/planets/overview";
import styles from "@/components/planets/overview.module.css";
import { PlanetPicture } from "@/components/planets/planet-picture";
import { degreesText, farText, kmText, timeText } from "@/components/planets/sums";
import { StarSky } from "@/components/star-sky";
import { Term } from "@/components/term";
import { planets } from "@/lib/content/entries";
import type { Metadata } from "next";
import type { CSSProperties } from "react";

export const metadata: Metadata = {
  title: "The eight planets",
  description:
    "Choose a planet, turn it around, cut it open and find out what it would be like there.",
};

const items = planets.map(({ id, name, hook, figures, view }) => ({
  id,
  name,
  hook,
  figures,
  view,
}));

export default function PlanetsPage() {
  const [sheet] = planets[0].sources;
  return (
    <main className={styles.main} data-zone="deep">
      <StarSky hasButton={false} />
      <div className={styles.first}>
        <div className={styles.opening}>
          <h1>Eight worlds, one Sun</h1>
          <p>
            Choose a planet to turn it around, cut it open and visit its best places. They
            stand in order from the Sun.
          </p>
        </div>
        <Overview items={items} />
      </div>

      <section className={styles.block} aria-labelledby="sizes-title">
        <h2 id="sizes-title">How big they really are</h2>
        <div className={styles.text}>
          Here they are at the same scale. Jupiter is so big that 11 Earths fit across it.{" "}
          <Info id="about-sizes" label="About these pictures, and sources">
            <p>
              The sizes are to scale. The distances between the planets are not: in real
              life they are far greater.
            </p>
            <p>
              Maps:{" "}
              <a href="https://www.solarsystemscope.com/textures/">Solar System Scope</a>{" "}
              (<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>),
              based on data from NASA. Their colours are stronger than in real life. We
              sharpened them, and softened the colours of Mars and Neptune.
            </p>
            <p>
              Sizes: <a href={sheet.url}>{sheet.title}</a>, {sheet.publisher}
            </p>
          </Info>
        </div>
        <ol className={styles.sizes}>
          {planets.map(({ id, name, figures }) => (
            <li key={id} style={{ "--wide": figures.diameter } as CSSProperties}>
              <PlanetPicture id={id} />
              <span>{name}</span>
            </li>
          ))}
        </ol>
      </section>

      <section className={styles.block} aria-labelledby="table-title">
        <h2 id="table-title">Side by side</h2>
        <div
          className={styles.scroll}
          tabIndex={0}
          role="region"
          aria-labelledby="table-title"
        >
          <table aria-labelledby="table-title">
            <thead>
              <tr>
                {[
                  "Planet",
                  "Width",
                  "From the Sun",
                  "One day",
                  "One year",
                  "On average",
                  "Known moons",
                ].map((name) => (
                  <th key={name} scope="col">
                    {name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {planets.map(({ id, name, figures }) => (
                <tr key={id}>
                  <th scope="row">
                    <Term id={id}>{name}</Term>
                  </th>
                  <td>{kmText(figures.diameter)}</td>
                  <td>{farText(figures.distance)}</td>
                  <td>{timeText(figures.day)}</td>
                  <td>{timeText(figures.year * 24)}</td>
                  <td>{degreesText(figures.temperature)}</td>
                  <td>{figures.moons || "None"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>
          Days and years are counted in Earth time. One day is from one sunrise to the
          next. Source: <a href={sheet.url}>{sheet.title}</a>, {sheet.publisher}. Moons of
          Jupiter: <a href={planets[4].sources[1].url}>{planets[4].sources[1].title}</a>,
          NASA.
        </p>
      </section>
    </main>
  );
}
