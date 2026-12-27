import {
  degreesLat,
  degreesLong,
  eciToEcf,
  eciToGeodetic,
  gstime,
  json2satrec,
  propagate,
} from "satellite.js";
import { EARTH_RADIUS_KM } from "./earth-radius";

/** One orbit description, using CelesTrak's own field names. Angles are in degrees. */
export interface OrbitRecord {
  OBJECT_NAME: string;
  OBJECT_ID: string;
  /** UTC, without a time zone letter. */
  EPOCH: string;
  MEAN_MOTION: number;
  ECCENTRICITY: number;
  INCLINATION: number;
  RA_OF_ASC_NODE: number;
  ARG_OF_PERICENTER: number;
  MEAN_ANOMALY: number;
  NORAD_CAT_ID: number;
  ELEMENT_SET_NO: number;
  BSTAR: number;
  MEAN_MOTION_DOT: number;
  MEAN_MOTION_DDOT: number;
}

export interface Position {
  latitude: number;
  longitude: number;
  altitudeKm: number;
  speedKmS: number;
}

export type SatRec = ReturnType<typeof json2satrec>;

export const toSatRec = (orbit: OrbitRecord): SatRec => json2satrec({ ...orbit });

/** Where a satellite is at a moment, or null if its orbit can no longer be computed. */
export function positionAt(orbit: OrbitRecord | SatRec, date: Date): Position | null {
  const satrec = "OBJECT_NAME" in orbit ? toSatRec(orbit) : orbit;
  const state = propagate(satrec, date);
  if (!state) return null;
  const place = eciToGeodetic(state.position, gstime(date));
  const { x, y, z } = state.velocity;
  const position = {
    latitude: degreesLat(place.latitude),
    longitude: degreesLong(place.longitude),
    altitudeKm: place.height,
    speedKmS: Math.hypot(x, y, z),
  };
  const usable =
    Object.values(position).every(Number.isFinite) && position.altitudeKm > 0;
  return usable ? position : null;
}

export { EARTH_RADIUS_KM };

/**
 * A place in Earth radii from the centre of the Earth, turning along with it. The x axis
 * leaves at 0 degrees north and east, and the z axis at the North Pole.
 */
export type Vector = readonly [x: number, y: number, z: number];

/** Quicker than `positionAt`, for drawing thousands of satellites. */
export function vectorAt(satrec: SatRec, date: Date, siderealTime = gstime(date)) {
  const state = propagate(satrec, date);
  if (!state) return null;
  const { x, y, z } = eciToEcf(state.position, siderealTime);
  const vector: Vector = [x / EARTH_RADIUS_KM, y / EARTH_RADIUS_KM, z / EARTH_RADIUS_KM];
  // Below the ground means the orbit data is too old for this satellite.
  return Math.hypot(...vector) > 1 ? vector : null;
}
