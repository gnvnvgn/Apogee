import { type CategoryText, SatelliteMap } from "@/components/satellites/satellite-map";
import { StarSky } from "@/components/star-sky";
import { Term } from "@/components/term";
import { getCategoryEntry } from "@/lib/content/entries";
import { type CategoryId, categories } from "@/lib/data/categories";
import type { Metadata } from "next";
import styles from "./page.module.css";

export const metadata: Metadata = {
  title: "Satellites right now",
  description:
    "A live globe of satellites and the International Space Station, and when they fly over you.",
};

const texts = Object.fromEntries(
  (Object.keys(categories) as CategoryId[]).map((category) => {
    const entry = getCategoryEntry(category);
    if (!entry) throw new Error(`No entry explains the satellite group "${category}"`);
    return [category, { id: entry.id, name: entry.name, summary: entry.summary }];
  }),
) as Record<CategoryId, CategoryText>;

export default function SatellitesPage() {
  return (
    <main className={styles.main} data-zone="deep">
      <StarSky />
      <SatelliteMap texts={texts}>
        <h1>Satellites right now</h1>
        <p className={styles.lead}>
          Each dot is a real <Term id="satellite">satellite</Term> or piece of debris,
          where it is at this moment.
        </p>
        <noscript>
          <p>
            The globe needs JavaScript, because your browser calculates every position.
          </p>
        </noscript>
      </SatelliteMap>
    </main>
  );
}
