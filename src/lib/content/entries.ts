import "server-only";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { z } from "zod";
import {
  type Entry,
  archiveSchema,
  entrySchema,
  hubbleSchema,
  milestoneSchema,
  planetsSchema,
  romanSchema,
  storySchema,
  telescopesSchema,
  webbSchema,
  zoneSchema,
} from "./schema";

const root = path.join(process.cwd(), "content");
const readJson = (file: string): unknown => JSON.parse(readFileSync(file, "utf8"));

function readEntry(folder: string, file: string): Entry {
  const parsed = entrySchema.safeParse(readJson(path.join(root, folder, file)));
  if (!parsed.success) {
    throw new Error(`content/${folder}/${file}: ${z.prettifyError(parsed.error)}`);
  }
  const { id, kind } = parsed.data;
  if (`${kind}s/${id}.json` !== `${folder}/${file}`) {
    throw new Error(`content/${folder}/${file} holds "${id}" of kind "${kind}"`);
  }
  return parsed.data;
}

export const entries: readonly Entry[] = readdirSync(root, { withFileTypes: true })
  .filter((item) => item.isDirectory())
  .flatMap(({ name }) =>
    readdirSync(path.join(root, name)).map((file) => readEntry(name, file)),
  )
  .sort((a, b) => a.name.localeCompare(b.name, "en"));

export const zones = z.array(zoneSchema).parse(readJson(path.join(root, "zones.json")));

/** The rockets of the timeline, by first flight. */
export const timeline = z
  .array(milestoneSchema)
  .parse(readJson(path.join(root, "timeline.json")));

const readStory = (file: string) => storySchema.parse(readJson(path.join(root, file)));

export const saturnStory = readStory("saturn-v-story.json");
export const shuttleStory = readStory("space-shuttle-story.json");
export const falconStory = readStory("falcon-9-story.json");
export const electronStory = readStory("electron-story.json");
export const romanStory = romanSchema.parse(
  readJson(path.join(root, "roman-story.json")),
);
export const webbStory = webbSchema.parse(readJson(path.join(root, "webb-story.json")));
export const hubbleStory = hubbleSchema.parse(
  readJson(path.join(root, "hubble-story.json")),
);
export const { telescopes } = telescopesSchema.parse(
  readJson(path.join(root, "telescopes.json")),
);

/** From the Sun outwards. */
export const { planets } = planetsSchema.parse(
  readJson(path.join(root, "planet-stories.json")),
);

/** Films of great moments, oldest first. */
export const { moments } = archiveSchema.parse(readJson(path.join(root, "archive.json")));

const byId = new Map(entries.map((entry) => [entry.id, entry]));

export const getEntry = (id: string) => byId.get(id);

/**
 * The drawing that belongs to a rocket from live data. When we drew one version of a family,
 * only that version gets the picture.
 */
export function findDrawn(rocket: { id: number; name: string }) {
  const entry = findEntry({ kind: "rocket", ...rocket });
  const drawn = timeline.find(({ id }) => id === entry?.id);
  if (drawn?.name && !rocket.name.toLowerCase().includes(drawn.name.toLowerCase()))
    return;
  return drawn;
}

/** A name that arrives with live data, before we know whether we explain it. */
export type LiveName =
  | { kind: "rocket" | "provider"; id: number; name: string }
  | { kind: "orbit" | "mission" | "status"; name: string };

export function findEntry(live: LiveName): Entry | undefined {
  return entries.find((entry) =>
    "id" in live
      ? entry.kind === live.kind && entry.launchLibraryIds?.includes(live.id)
      : entry.matches?.includes(`${live.kind}:${live.name}`),
  );
}

export const getCategoryEntry = (category: string) =>
  entries.find((entry) => entry.satelliteCategory === category);
