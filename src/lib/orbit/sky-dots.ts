import { EARTH_RADIUS_KM } from "./earth-radius";

/**
 * Thousands of satellites in a small file for the homepage. Each one is six whole numbers:
 * where it is, in Earth radii, and which way it flies, at one moment. The browser then moves
 * it along a circle. That is close enough for a picture; the satellite map does it exactly.
 */
export const POSITION_SCALE = 32_767 / 8;
export const DIRECTION_SCALE = 32_767;

const MU = 398_600.4418 / EARTH_RADIUS_KM ** 3;
const EARTH_TURN = 7.292115e-5;

export interface SkyDots {
  count: number;
  /** Fills `out` with x, y, z for each satellite, as seen from the turning Earth. */
  at: (seconds: number, out: Float32Array) => void;
}

/** `seconds` in `at` count from the moment the file was made for. */
export function readSkyDots(file: Int16Array): SkyDots {
  const count = Math.floor(file.length / 6);
  const radii = new Float32Array(count);
  const turns = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const [x, y, z] = file.subarray(i * 6, i * 6 + 3);
    radii[i] = Math.hypot(x, y, z) / POSITION_SCALE;
    turns[i] = Math.sqrt(MU / radii[i] ** 3);
  }
  return {
    count,
    at(seconds, out) {
      const cosEarth = Math.cos(EARTH_TURN * seconds);
      const sinEarth = Math.sin(EARTH_TURN * seconds);
      for (let i = 0; i < count; i++) {
        const j = i * 6;
        const angle = turns[i] * seconds;
        const along = Math.cos(angle) / POSITION_SCALE;
        const ahead = (Math.sin(angle) * radii[i]) / DIRECTION_SCALE;
        const x = file[j] * along + file[j + 3] * ahead;
        const y = file[j + 1] * along + file[j + 4] * ahead;
        out[i * 3] = x * cosEarth + y * sinEarth;
        out[i * 3 + 1] = y * cosEarth - x * sinEarth;
        out[i * 3 + 2] = file[j + 2] * along + file[j + 5] * ahead;
      }
    },
  };
}
