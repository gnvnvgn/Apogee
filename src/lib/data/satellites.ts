import "server-only";
import type { OrbitRecord } from "@/lib/orbit/position";
import { z } from "zod";
import { type CategoryId, categories } from "./categories";
import { parseCsv } from "./csv";
import { fetchText } from "./http";
import { parseRows } from "./rows";
import { createSource, type Result } from "./source";

const number = z
  .string()
  .trim()
  .min(1)
  .transform(Number)
  .refine((value) => Number.isFinite(value));

export const orbitSchema = z.object({
  OBJECT_NAME: z.string().min(1),
  OBJECT_ID: z.string(),
  EPOCH: z.string().refine((value) => !Number.isNaN(Date.parse(`${value}Z`))),
  MEAN_MOTION: number.refine((value) => value > 0),
  ECCENTRICITY: number.refine((value) => value >= 0 && value < 1),
  INCLINATION: number,
  RA_OF_ASC_NODE: number,
  ARG_OF_PERICENTER: number,
  MEAN_ANOMALY: number,
  NORAD_CAT_ID: number,
  ELEMENT_SET_NO: number,
  BSTAR: number,
  MEAN_MOTION_DOT: number,
  MEAN_MOTION_DDOT: number,
}) satisfies z.ZodType<OrbitRecord>;

export const parseOrbits = (csv: string) => parseRows(orbitSchema, parseCsv(csv));

function groupSource(group: string) {
  return createSource({
    key: `orbits-${group}-v1`,
    // CelesTrak looks for new data every 2 hours and refuses repeat downloads before that.
    ttlMs: 2 * 60 * 60_000 + 10 * 60_000,
    load: async () =>
      parseOrbits(
        await fetchText(
          `https://celestrak.org/NORAD/elements/gp.php?GROUP=${group}&FORMAT=csv`,
        ),
      ),
  });
}

const sources = new Map(
  Object.values(categories).flatMap(({ groups }) =>
    groups.map((group) => [group, groupSource(group)] as const),
  ),
);

/** Joins results. One failed part marks the whole as stale; the date is the oldest one. */
export function combine<T>(results: Result<T[]>[]): Result<T[]> {
  const available = results.filter((result) => result.status !== "unavailable");
  if (available.length === 0) return { status: "unavailable" };
  const complete =
    available.length === results.length &&
    available.every((result) => result.status === "fresh");
  return {
    status: complete ? "fresh" : "stale",
    data: available.flatMap((result) => result.data),
    fetchedAt: Math.min(...available.map((result) => result.fetchedAt)),
  };
}

export async function getSatellites(id: CategoryId): Promise<Result<OrbitRecord[]>> {
  return combine(await Promise.all(categories[id].groups.map((g) => sources.get(g)!())));
}
