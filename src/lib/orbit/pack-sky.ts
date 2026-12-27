import { eciToEcf, gstime, propagate } from "satellite.js";
import { EARTH_RADIUS_KM } from "./earth-radius";
import { type OrbitRecord, toSatRec } from "./position";
import { DIRECTION_SCALE, POSITION_SCALE } from "./sky-dots";

/** Makes the file that `readSkyDots` reads. Satellites without a usable orbit are left out. */
export function packSky(orbits: readonly OrbitRecord[], date: Date): Int16Array {
  const siderealTime = gstime(date);
  const numbers: number[] = [];
  for (const orbit of orbits) {
    const state = propagate(toSatRec(orbit), date);
    if (!state) continue;
    const place = Object.values(eciToEcf(state.position, siderealTime)).slice(0, 3);
    const speed = Object.values(eciToEcf(state.velocity, siderealTime)).slice(0, 3);
    const radius = Math.hypot(...place);
    // Below the ground means the data is too old. Beyond 8 Earth radii does not fit.
    if (!(radius > EARTH_RADIUS_KM && radius < 7.9 * EARTH_RADIUS_KM)) continue;
    const up = place.map((value) => value / radius);
    const climb = up.reduce((sum, value, axis) => sum + value * speed[axis], 0);
    const flat = speed.map((value, axis) => value - climb * up[axis]);
    const size = Math.hypot(...flat);
    if (!(size > 0)) continue;
    numbers.push(
      ...place.map((value) => Math.round((value / EARTH_RADIUS_KM) * POSITION_SCALE)),
      ...flat.map((value) => Math.round((value / size) * DIRECTION_SCALE)),
    );
  }
  return Int16Array.from(numbers);
}
