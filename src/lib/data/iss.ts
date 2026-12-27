import "server-only";
import { type OrbitRecord, type Position, positionAt } from "@/lib/orbit/position";
import { getSatellites } from "./satellites";
import type { Result } from "./source";

const ISS_CATALOG_NUMBER = 25544;

export interface IssNow extends Position {
  /** The moment this position is for. */
  at: number;
}

/**
 * The position is computed from CelesTrak orbit data. Open Notify is not used: see
 * docs/data.md. `fetchedAt` is when the orbit data was downloaded.
 */
export function issFrom(stations: Result<OrbitRecord[]>, now: number): Result<IssNow> {
  if (stations.status === "unavailable") return stations;
  const orbit = stations.data.find((item) => item.NORAD_CAT_ID === ISS_CATALOG_NUMBER);
  const position = orbit && positionAt(orbit, new Date(now));
  if (!position) return { status: "unavailable" };
  return { ...stations, data: { ...position, at: now } };
}

export async function getIssNow(): Promise<Result<IssNow>> {
  return issFrom(await getSatellites("stations"), Date.now());
}
