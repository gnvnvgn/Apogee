import "server-only";
import { z } from "zod";
import { fetchText } from "./http";
import { parseRows } from "./rows";
import { createSource } from "./source";

const BASE = "https://ll.thespacedevs.com/2.3.0/launches";

const imageSchema = z.object({
  image_url: z.url(),
  credit: z.string().nullish(),
  license: z.object({ name: z.string(), link: z.string().nullish() }).nullish(),
});

const count = z.number().int().nonnegative().nullish().catch(null);
const size = z.number().positive().nullish().catch(null);

/** A first stage: which one it is, how often it flew, and where it should land. */
const boosterSchema = z.object({
  launcher: z.object({ serial_number: z.string().nullish() }).nullish(),
  launcher_flight_number: count,
  landing: z
    .object({
      attempt: z.boolean().nullish(),
      type: z.object({ name: z.string() }).nullish(),
      landing_location: z.object({ name: z.string() }).nullish(),
    })
    .nullish(),
});

export const launchSchema = z
  .object({
    id: z.string(),
    url: z.url(),
    name: z.string(),
    status: z.object({ id: z.number(), name: z.string(), description: z.string() }),
    last_updated: z.iso.datetime(),
    net: z.iso.datetime(),
    net_precision: z.object({ name: z.string(), description: z.string() }).nullish(),
    window_start: z.iso.datetime().nullish(),
    window_end: z.iso.datetime().nullish(),
    image: imageSchema.nullish(),
    launch_service_provider: z.object({
      id: z.number(),
      name: z.string(),
      type: z.object({ name: z.string() }).nullish(),
    }),
    rocket: z.object({
      configuration: z.object({
        id: z.number(),
        name: z.string(),
        full_name: z.string(),
        // The rest is extra: a launch without it is still a launch.
        manufacturer: z
          .object({ id: z.number(), name: z.string(), founding_year: count })
          .nullish()
          .catch(null),
        length: size,
        diameter: size,
        launch_mass: size,
        maiden_flight: z.iso.date().nullish().catch(null),
        total_launch_count: count,
        successful_launches: count,
      }),
      launcher_stage: z.array(boosterSchema).nullish().catch(null),
    }),
    mission: z
      .object({
        name: z.string(),
        type: z.string(),
        description: z.string().nullish(),
        orbit: z.object({ name: z.string() }).nullish(),
      })
      .nullish(),
    pad: z.object({
      name: z.string(),
      latitude: z.number().nullish(),
      longitude: z.number().nullish(),
      country: z.object({ name: z.string(), alpha_2_code: z.string() }).nullish(),
      location: z.object({
        name: z.string(),
        timezone_name: z.string().nullish().catch(null),
      }),
    }),
    location_launch_attempt_count_year: count,
    orbital_launch_attempt_count_year: count,
  })
  .transform((raw) => ({
    id: raw.id,
    sourceUrl: raw.url,
    name: raw.name,
    status: raw.status,
    lastUpdated: raw.last_updated,
    /** Planned lift-off time. Only as exact as `precision` says. */
    time: raw.net,
    precision: raw.net_precision ?? null,
    windowStart: raw.window_start ?? null,
    windowEnd: raw.window_end ?? null,
    provider: {
      id: raw.launch_service_provider.id,
      name: raw.launch_service_provider.name,
      type: raw.launch_service_provider.type?.name ?? null,
    },
    rocket: {
      id: raw.rocket.configuration.id,
      name: raw.rocket.configuration.full_name || raw.rocket.configuration.name,
    },
    maker: raw.rocket.configuration.manufacturer
      ? {
          id: raw.rocket.configuration.manufacturer.id,
          name: raw.rocket.configuration.manufacturer.name,
          founded: raw.rocket.configuration.manufacturer.founding_year ?? null,
        }
      : null,
    /** Metres, tonnes and counts, as Launch Library gives them for this version. */
    build: {
      height: raw.rocket.configuration.length ?? null,
      width: raw.rocket.configuration.diameter ?? null,
      mass: raw.rocket.configuration.launch_mass ?? null,
      firstFlight: raw.rocket.configuration.maiden_flight ?? null,
      flights: raw.rocket.configuration.total_launch_count ?? null,
      successes: raw.rocket.configuration.successful_launches ?? null,
    },
    boosters: (raw.rocket.launcher_stage ?? []).map((stage) => ({
      serial: stage.launcher?.serial_number ?? null,
      flight: stage.launcher_flight_number ?? null,
      landing:
        stage.landing?.attempt === false ? null : (stage.landing?.type?.name ?? null),
      landsAt: stage.landing?.landing_location?.name ?? null,
    })),
    /** Which launch of this year it is, from this place and in the whole world. */
    thisYear: {
      here: raw.location_launch_attempt_count_year ?? null,
      world: raw.orbital_launch_attempt_count_year ?? null,
    },
    mission: raw.mission
      ? {
          name: raw.mission.name,
          type: raw.mission.type,
          description: raw.mission.description ?? null,
          orbit: raw.mission.orbit?.name ?? null,
        }
      : null,
    pad: {
      name: raw.pad.name,
      location: raw.pad.location.name,
      timeZone: raw.pad.location.timezone_name ?? null,
      country: raw.pad.country
        ? { name: raw.pad.country.name, code: raw.pad.country.alpha_2_code }
        : null,
      latitude: raw.pad.latitude ?? null,
      longitude: raw.pad.longitude ?? null,
    },
    /** Check the licence before showing an image: many are "Unknown". */
    image: raw.image
      ? {
          url: raw.image.image_url,
          credit: raw.image.credit ?? null,
          license: raw.image.license?.name ?? null,
          licenseUrl: raw.image.license?.link ?? null,
        }
      : null,
  }));

export type Launch = z.output<typeof launchSchema>;

export function parseLaunches(json: string): Launch[] {
  const page = z.object({ results: z.array(z.unknown()) }).parse(JSON.parse(json));
  return parseRows(launchSchema, page.results);
}

async function load(list: "upcoming" | "previous"): Promise<Launch[]> {
  const key = process.env.LAUNCH_LIBRARY_API_KEY;
  const headers: Record<string, string> = key ? { Authorization: `Token ${key}` } : {};
  return parseLaunches(
    await fetchText(`${BASE}/${list}/?limit=50&mode=detailed`, headers),
  );
}

// Two requests an hour, against an anonymous limit of 15.
const HOUR = 60 * 60_000;
export const getUpcomingLaunches = createSource({
  key: "launches-upcoming-v2",
  ttlMs: HOUR,
  load: () => load("upcoming"),
});
export const getPastLaunches = createSource({
  key: "launches-past-v2",
  ttlMs: HOUR,
  load: () => load("previous"),
});

/** One launch that is still to come, or one of the last fifty. */
export async function getLaunch(id: string) {
  const upcoming = await getUpcomingLaunches();
  const find = (list: typeof upcoming) =>
    list.status === "unavailable" ? undefined : list.data.find((one) => one.id === id);
  const next = find(upcoming);
  if (next) return { launch: next, result: upcoming };
  const past = await getPastLaunches();
  return { launch: find(past), result: past.status === "unavailable" ? upcoming : past };
}
