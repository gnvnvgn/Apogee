import { Glossary } from "@/components/glossary/glossary";
import styles from "@/components/glossary/glossary.module.css";
import { Info } from "@/components/info";
import { Term } from "@/components/term";
import { zones } from "@/lib/content/entries";
import type { EntryKind } from "@/lib/content/schema";
import { wordMap } from "@/lib/content/word-map";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Glossary",
  description: "Every rocket, mission and space word on this site, explained simply.",
};

const kinds: { kind: EntryKind; title: string }[] = [
  { kind: "term", title: "Space words" },
  { kind: "planet", title: "Planets" },
  { kind: "rocket", title: "Rockets" },
  { kind: "provider", title: "Who launches" },
  { kind: "satellite", title: "Satellites" },
  { kind: "mission", title: "Missions" },
  { kind: "instrument", title: "Instruments" },
];

const sources = [
  ...new Map(
    zones.flatMap(({ source }) => (source ? [[source.url, source]] : [])),
  ).values(),
];

const km = (value: number) => value.toLocaleString("en-GB");

/** From where to where a layer reaches, such as "12–50". */
function range(id: string) {
  const at = zones.findIndex((zone) => zone.id === id);
  const next = zones.at(at + 1);
  if (at === 0) return "0";
  return next && at < zones.length - 1
    ? `${km(zones[at].fromKm)}–${km(next.fromKm)}`
    : `${km(zones[at].fromKm)}+`;
}

export default function GlossaryPage() {
  return (
    <main className={styles.main} data-zone="deep">
      <Glossary words={wordMap} kinds={kinds} />
      <section className={styles.heights} aria-labelledby="heights-title">
        <div>
          <h2 id="heights-title">How high is space?</h2>
          <Info id="about-heights" label="About these heights, and sources">
            <p>
              The heights are rounded, and real layers blend into each other. Read more
              about the <Term id="edge-of-space">edge of space</Term>. Other pages use the
              same colours to show how high you are.
            </p>
            {sources.map(({ title, publisher, url }) => (
              <p key={url}>
                Source: <a href={url}>{title}</a>, {publisher}
              </p>
            ))}
          </Info>
        </div>
        <ol reversed>
          {zones.toReversed().map((zone) => (
            <li key={zone.id} data-zone={zone.id}>
              <b>{range(zone.id)} km</b>
              <strong>{zone.name}</strong>
              <span>{zone.description}</span>
            </li>
          ))}
        </ol>
      </section>
    </main>
  );
}
