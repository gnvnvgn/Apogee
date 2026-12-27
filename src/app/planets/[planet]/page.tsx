import { Arrow } from "@/components/arrow";
import { Info } from "@/components/info";
import { LookAround } from "@/components/planets/look-around";
import { PlanetPicture } from "@/components/planets/planet-picture";
import { PlanetStage } from "@/components/planets/planet-stage";
import styles from "@/components/planets/planet.module.css";
import { kmText, timeText } from "@/components/planets/sums";
import { YouThere } from "@/components/planets/you-there";
import { RichText } from "@/components/rich-text";
import { ScrollScene } from "@/components/scroll-scene";
import { StarSky } from "@/components/star-sky";
import { Term } from "@/components/term";
import ui from "@/components/ui.module.css";
import { planets } from "@/lib/content/entries";
import type { Planet } from "@/lib/content/schema";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { CSSProperties } from "react";

// The whole page depends on the planet, so there is no useful part to show before it.
export const instant = false;

export const generateStaticParams = () => planets.map(({ id }) => ({ planet: id }));

const find = (id: string) => planets.find((planet) => planet.id === id);

export async function generateMetadata({
  params,
}: PageProps<"/planets/[planet]">): Promise<Metadata> {
  const planet = find((await params).planet);
  return planet
    ? { title: `${planet.name}: ${planet.title}`, description: planet.intro }
    : { title: "Page not found" };
}

const unique = (numbers: number[]) => [...new Set(numbers)].sort((a, b) => a - b);

function Sources({
  planet,
  id,
  of,
  children,
}: {
  planet: Planet;
  id: string;
  of: readonly number[];
  children?: React.ReactNode;
}) {
  return (
    <Info
      id={`sources-${id}`}
      label={children ? "About this picture, and sources" : "Sources"}
    >
      {children}
      {of.map((number) => {
        const { title, publisher, url } = planet.sources[number - 1];
        return (
          <p key={url}>
            Source: <a href={url}>{title}</a>, {publisher}
          </p>
        );
      })}
    </Info>
  );
}

const mapNotes: Record<string, string> = {
  venus: "The map of the ground was made with radar, so its colours are not real.",
  mars: "We made its colours softer.",
  saturn: "The rings have their real width.",
  uranus: "The rings have their real distance, but we drew them much brighter.",
  neptune: "We made its colours softer. The dark spot on it no longer exists.",
};

export default async function PlanetPage({ params }: PageProps<"/planets/[planet]">) {
  const planet = find((await params).planet);
  if (!planet) notFound();
  const { id, name, figures, size, day, inside, places, visits } = planet;
  const beside = find(id === "earth" ? "venus" : "earth")!;
  const next = planets[(planets.indexOf(planet) + 1) % planets.length];
  const facts = [
    { label: "Width", value: kmText(figures.diameter) },
    { label: "Sunlight takes", value: planet.light },
    { label: "One day", value: timeText(figures.day) },
    { label: "One year", value: timeText(figures.year * 24) },
    {
      label: "Known moons",
      value: figures.moons === 0 ? "None" : String(figures.moons),
    },
  ];
  const share = beside.figures.diameter / figures.diameter;

  return (
    <main className={styles.main} data-zone="deep">
      <StarSky hasButton={false} />
      <PlanetStage
        plan={{
          planet: { id, figures, view: planet.view, places, inside },
          other: { id: beside.id, diameter: beside.figures.diameter },
        }}
      />

      <section
        className={styles.opening}
        data-stage="opening"
        aria-labelledby="planet-title"
      >
        <div className={styles.title}>
          <h1 id="planet-title">
            <span className={styles.name}>{name}</span>
            <span className={styles.claim}>{planet.title}</span>
          </h1>
          <div className={styles.lead}>
            {planet.intro}{" "}
            <Sources planet={planet} id="intro" of={planet.introSources}>
              <p>
                The planet is a 3D model with a real map on it. The maps are by{" "}
                <a href="https://www.solarsystemscope.com/textures/">
                  Solar System Scope
                </a>{" "}
                (<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>),
                based on data from NASA. Their colours are stronger than in real life, and
                small gaps were filled in by hand. We sharpened the maps a little.{" "}
                {mapNotes[id]} What you see inside the planet is drawn by us.
              </p>
            </Sources>
          </div>
          <LookAround id={id} name={name} />
        </div>
        <div className={styles.slot} data-slot data-grab>
          <PlanetPicture id={id} label={`${name}, seen from space`} />
        </div>
        <dl className={styles.facts}>
          {facts.map(({ label, value }) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <ScrollScene stage="size" className={styles.size} labelledBy="size-title">
        <div className={styles.words}>
          <h2 id="size-title">{size.title}</h2>
          <div className={styles.lead}>
            {size.text}{" "}
            <Sources planet={planet} id="size" of={size.sources}>
              <p>Both planets are at the same scale.</p>
            </Sources>
          </div>
        </div>
        <div className={`${styles.slot} ${styles.pair}`} data-slot>
          <div style={{ "--wide": Math.min(1, 1 / share) } as CSSProperties}>
            <PlanetPicture id={id} />
          </div>
          <div style={{ "--wide": Math.min(1, share) } as CSSProperties}>
            <PlanetPicture id={beside.id} />
          </div>
          <p data-label="self">
            <b>{name}</b> {kmText(figures.diameter)}
          </p>
          <p data-label="other">
            <Term id={beside.id}>{beside.name}</Term> {kmText(beside.figures.diameter)}
          </p>
        </div>
      </ScrollScene>

      <ScrollScene stage="day" className={styles.day} labelledBy="day-title">
        <div className={styles.words}>
          <h2 id="day-title">{day.title}</h2>
          <p className={styles.clock}>
            <span className={ui.hidden}>One day lasts {timeText(figures.day)}.</span>
            <span data-clock aria-hidden="true">
              {figures.day > 72
                ? `${Math.round(figures.day / 24)} Earth days`
                : `${figures.day.toFixed(1)} hours`}
            </span>
          </p>
          <div className={styles.lead}>
            {day.text}{" "}
            <Sources planet={planet} id="day" of={day.sources}>
              <p>
                One day is the time from one sunrise to the next. The line is the axis the
                planet turns around, at its real tilt of {figures.tilt}°.
              </p>
            </Sources>
          </div>
        </div>
        <div className={styles.slot} data-slot>
          <PlanetPicture id={id} />
        </div>
      </ScrollScene>

      <ScrollScene
        stage="inside"
        steps={inside.layers.length}
        className={styles.stepped}
        labelledBy="inside-title"
      >
        <div className={styles.words}>
          <h2 id="inside-title">{inside.title}</h2>
          <div className={styles.lead}>
            {inside.text}{" "}
            <Sources
              planet={planet}
              id="inside"
              of={unique(inside.layers.flatMap(({ sources }) => sources))}
            >
              <p>
                The colours are our own.{" "}
                {inside.isGuess
                  ? "Our sources do not say how thick every layer is, so where one ends and the next begins is a rough guess."
                  : "The layers have their real thickness, except the thin outer one."}
              </p>
            </Sources>
          </div>
          <ol>
            {inside.layers.map(({ name: layer, colour, text }) => (
              <li key={layer} style={{ "--tint": colour } as CSSProperties}>
                <h3 className={styles.swatch}>{layer}</h3>
                <p>{text}</p>
              </li>
            ))}
          </ol>
        </div>
        <div className={styles.slot} data-slot>
          <svg className={styles.rounds} viewBox="-1 -1 2 2" aria-hidden="true">
            {inside.layers.toReversed().map(({ name: layer, to, colour }) => (
              <circle key={layer} r={to} fill={colour} />
            ))}
          </svg>
        </div>
      </ScrollScene>

      <ScrollScene
        stage="tour"
        steps={places.length}
        className={styles.stepped}
        labelledBy="tour-title"
      >
        <div className={styles.words}>
          <div className={styles.titled}>
            <h2 id="tour-title">Places to see on {name}</h2>
            <Sources
              planet={planet}
              id="tour"
              of={unique(places.flatMap(({ sources }) => sources))}
            />
          </div>
          <ol>
            {places.map(({ name: place, text }) => (
              <li key={place}>
                <h3>{place}</h3>
                <p>{text}</p>
              </li>
            ))}
          </ol>
        </div>
        <div className={styles.slot} data-slot data-tour>
          <PlanetPicture id={id} />
          {places.map(({ name: place, show }) => (
            <span
              key={place}
              className={styles.pin}
              data-pin
              hidden={show !== undefined}
              aria-hidden="true"
            />
          ))}
          {places.map(({ name: place, mark, show }) => (
            <b
              key={place}
              className={styles.mark}
              data-mark
              hidden={show !== undefined}
              aria-hidden="true"
            >
              {mark ?? place}
            </b>
          ))}
        </div>
      </ScrollScene>

      <section className={styles.you} data-stage="you" aria-labelledby="you-title">
        <div className={styles.words}>
          <h2 id="you-title">{id === "earth" ? "You, here" : `You, on ${name}`}</h2>
          <YouThere name={name} gravity={figures.gravity} year={figures.year} />
          <div className={styles.lead}>
            It is {figures.temperature < 0 ? "−" : ""}
            {Math.abs(figures.temperature)} °C there on average.{" "}
            <Sources planet={planet} id="you" of={[1]}>
              <p>
                These are our own sums, with the gravity and the length of a year from the
                fact sheet.{" "}
                {figures.diameter > 40_000 &&
                  "There is no ground to stand on. The gravity and temperature are those high in the air, where the pressure is as strong as on Earth."}
              </p>
            </Sources>
          </div>
        </div>
        <div className={styles.slot} data-slot>
          <PlanetPicture id={id} />
        </div>
      </section>

      <section className={styles.end} data-stage="end" aria-labelledby="visits-title">
        <div className={styles.words}>
          <h2 id="visits-title">
            {id === "earth" ? "Seen from space" : "Who has been there"}
          </h2>
          <ol className={styles.visits}>
            {visits.map(({ date, name: visitor, text }) => (
              <li key={visitor}>
                <span>{date}</span>
                <h3>{visitor}</h3>
                <p>
                  <RichText>{text}</RichText>
                </p>
              </li>
            ))}
          </ol>
          <div className={styles.links}>
            <a className={ui.button} href={planet.link}>
              More about {name} at NASA <Arrow />
            </a>
            <Sources
              planet={planet}
              id="visits"
              of={unique(visits.flatMap(({ sources }) => sources))}
            />
          </div>
        </div>
        <div className={styles.slot} data-slot>
          <PlanetPicture id={id} />
        </div>
      </section>

      <nav className={styles.others} aria-label="Other planets">
        <Link className={styles.next} href={`/planets/${next.id}`}>
          <span>{next.id === "mercury" ? "Back to the first one" : "Next stop"}</span>
          <strong>{next.name}</strong>
          <Arrow />
        </Link>
        <ul>
          {planets.map((one) => (
            <li key={one.id}>
              <Link
                href={`/planets/${one.id}`}
                aria-current={one.id === id ? "page" : undefined}
              >
                <PlanetPicture id={one.id} />
                {one.name}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </main>
  );
}
