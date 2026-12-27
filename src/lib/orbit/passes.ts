import {
  degreesToRadians,
  eciToEcf,
  ecfToLookAngles,
  gstime,
  jday,
  propagate,
  radiansToDegrees,
  shadowFraction,
  sunPos,
} from "satellite.js";
import { type OrbitRecord, type SatRec, toSatRec } from "./position";

export interface Observer {
  latitude: number;
  longitude: number;
  heightKm?: number;
}

export interface PassPoint {
  at: Date;
  /** Degrees above the horizon. 90 is straight up. */
  elevation: number;
  /** Compass direction in degrees. 0 is north, 90 is east. */
  azimuth: number;
}

export interface Pass {
  start: PassPoint;
  peak: PassPoint;
  end: PassPoint;
  /** Sunlit satellite and dark sky at some moment in the pass. Clouds are not considered. */
  visible: boolean;
}

const STEP = 30_000;
const AU_KM = 149_597_870.7;
/** Sun this far below the horizon: dark enough to see bright satellites. */
const DARK_SUN_ELEVATION = -6;

function geodetic(observer: Observer) {
  return {
    latitude: degreesToRadians(observer.latitude),
    longitude: degreesToRadians(observer.longitude),
    height: observer.heightKm ?? 0,
  };
}

function look(satrec: SatRec, observer: Observer, at: number): PassPoint | null {
  const date = new Date(at);
  const state = propagate(satrec, date);
  if (!state) return null;
  const angles = ecfToLookAngles(
    geodetic(observer),
    eciToEcf(state.position, gstime(date)),
  );
  return {
    at: date,
    elevation: radiansToDegrees(angles.elevation),
    azimuth: (radiansToDegrees(angles.azimuth) + 360) % 360,
  };
}

/** The point on Earth where the Sun is straight overhead, in degrees. */
export function sunOverhead(date: Date) {
  const { rsun } = sunPos(jday(date));
  const { x, y, z } = eciToEcf(rsun, gstime(date));
  return {
    longitude: radiansToDegrees(Math.atan2(y, x)),
    latitude: radiansToDegrees(Math.atan2(z, Math.hypot(x, y))),
  };
}

export function sunElevation(observer: Observer, date: Date): number {
  const { rsun } = sunPos(jday(date));
  const km = { x: rsun.x * AU_KM, y: rsun.y * AU_KM, z: rsun.z * AU_KM };
  const angles = ecfToLookAngles(geodetic(observer), eciToEcf(km, gstime(date)));
  return radiansToDegrees(angles.elevation);
}

function canBeSeen(satrec: SatRec, observer: Observer, at: number): boolean {
  const date = new Date(at);
  if (sunElevation(observer, date) > DARK_SUN_ELEVATION) return false;
  const state = propagate(satrec, date);
  return !!state && shadowFraction(sunPos(jday(date)).rsun, state.position) < 0.5;
}

/**
 * Finds passes that rise above `minElevation`. Runs in the browser, so a visitor's location
 * never has to leave their device. Meant for low orbits: a satellite that stays above the
 * horizon for the whole period has no start or end and is not returned.
 */
export function findPasses(
  orbit: OrbitRecord,
  observer: Observer,
  from: Date,
  hours = 24,
  minElevation = 10,
): Pass[] {
  const satrec = toSatRec(orbit);
  const above = (at: number) =>
    (look(satrec, observer, at)?.elevation ?? -90) >= minElevation;

  // Narrows a crossing down to under a tenth of a second.
  const crossing = (before: number, after: number) => {
    const rising = !above(before);
    while (after - before > 100) {
      const middle = (before + after) / 2;
      if (above(middle) === rising) after = middle;
      else before = middle;
    }
    return after;
  };

  const passes: Pass[] = [];
  const stop = from.getTime() + hours * 3_600_000;
  let start: number | null = null;
  let wasAbove = above(from.getTime());

  for (let at = from.getTime() + STEP; at <= stop; at += STEP) {
    const isAbove = above(at);
    if (isAbove && !wasAbove) start = crossing(at - STEP, at);
    if (!isAbove && wasAbove && start !== null) {
      const pass = describe(satrec, observer, start, crossing(at - STEP, at));
      if (pass) passes.push(pass);
      start = null;
    }
    wasAbove = isAbove;
  }
  return passes;
}

function describe(
  satrec: SatRec,
  observer: Observer,
  startAt: number,
  endAt: number,
): Pass | null {
  const start = look(satrec, observer, startAt);
  const end = look(satrec, observer, endAt);
  if (!start || !end) return null;
  let peak = start;
  let visible = false;
  for (let at = startAt; at <= endAt; at += 1000) {
    const point = look(satrec, observer, at);
    if (point && point.elevation > peak.elevation) peak = point;
    if (!visible && (at - startAt) % 10_000 === 0)
      visible = canBeSeen(satrec, observer, at);
  }
  return { start, peak, end, visible };
}
