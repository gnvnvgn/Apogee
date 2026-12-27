/** Small things on a rocket that the simple outline in rocket-drawings.ts leaves out. */
export interface Details {
  /** Engines below: how many stand around the middle, how far out and how wide each is. */
  engines?: readonly { count: number; ring: number; width: number; x?: number }[];
  /** How far the engines stick out below the hull, in metres. */
  bells?: number;
  letters?: readonly {
    text: string;
    /** Height of the middle of the word, and the height of one letter. */
    y: number;
    size: number;
    /** Radius of the hull there. */
    radius: number;
    colour: string;
    /** Which way it faces, in degrees. 0 is towards us. */
    angle?: number;
    x?: number;
  }[];
  flags?: readonly { y: number; width: number; radius: number; angle?: number }[];
  /** Parts whose nose opens in two halves, with a line where they meet. */
  halves?: readonly number[];
  /** Parts that are an open frame of bars. */
  frames?: readonly number[];
  /** One side of everything above this height is covered in dark heat tiles. */
  tiles?: number;
  /** Cable covers along the hull: from, to, distance from the middle and direction. */
  ducts?: readonly { from: number; to: number; radius: number; angle: number }[];
}

const red = "#a92832";
const five = { count: 4, ring: 0.62, width: 0.72 };

export const details: Record<string, Details> = {
  "sputnik-rocket": { engines: [five], bells: 0.7, halves: [2] },
  "juno-1": { engines: [{ count: 1, ring: 0, width: 1.1 }], bells: 0.6 },
  "vostok-rocket": { engines: [five], bells: 0.7, frames: [2], halves: [4] },
  "gemini-titan-ii": {
    engines: [{ count: 2, ring: 0.72, width: 1.15 }],
    bells: 1.5,
    ducts: [{ from: 2, to: 20, radius: 1.52, angle: 62 }],
  },
  "saturn-v": {
    engines: [
      { count: 4, ring: 3.6, width: 3.5 },
      { count: 1, ring: 0, width: 3.5 },
    ],
    bells: 3,
    letters: [
      { text: "USA", y: 26, size: 3, radius: 5.05, colour: red, angle: -14 },
      { text: "UNITED", y: 55, size: 2.1, radius: 5.05, colour: red, angle: -24 },
      { text: "STATES", y: 55, size: 2.1, radius: 5.05, colour: red, angle: 4 },
      { text: "USA", y: 79, size: 1.6, radius: 3.3, colour: red, angle: -10 },
    ],
    flags: [{ y: 61.4, width: 2.8, radius: 5.05, angle: 26 }],
    ducts: [
      { from: 5, to: 40, radius: 5.05, angle: 48 },
      { from: 44, to: 66, radius: 5.05, angle: 48 },
    ],
  },
  "ariane-1": {
    engines: [{ count: 4, ring: 1.05, width: 1.1 }],
    bells: 1.1,
    halves: [6],
    ducts: [{ from: 1, to: 19, radius: 1.9, angle: 40 }],
  },
  "long-march": {
    engines: [{ count: 4, ring: 0.95, width: 1 }],
    bells: 1.2,
    halves: [3],
    ducts: [{ from: 2, to: 23, radius: 1.67, angle: 38 }],
  },
  pslv: { engines: [{ count: 1, ring: 0, width: 1.7 }], bells: 1, halves: [4] },
  "ariane-5": {
    engines: [{ count: 1, ring: 0, width: 2.1 }],
    bells: 2,
    halves: [3],
    ducts: [{ from: 3, to: 30, radius: 2.7, angle: 14 }],
  },
  "atlas-v": {
    engines: [{ count: 2, ring: 0.85, width: 1.4 }],
    bells: 1.5,
    halves: [5],
    ducts: [{ from: 2, to: 32, radius: 1.9, angle: 36 }],
  },
  "falcon-9": {
    engines: [
      { count: 8, ring: 1.28, width: 0.92 },
      { count: 1, ring: 0, width: 0.92 },
    ],
    bells: 0.9,
    halves: [4],
    ducts: [{ from: 2, to: 41, radius: 1.85, angle: 88 }],
  },
  electron: {
    engines: [
      { count: 8, ring: 0.42, width: 0.28 },
      { count: 1, ring: 0, width: 0.28 },
    ],
    bells: 0.32,
    halves: [3],
  },
  "falcon-heavy": {
    engines: [-4.25, 0, 4.25].flatMap((x) => [
      { count: 8, ring: 1.28, width: 0.92, x },
      { count: 1, ring: 0, width: 0.92, x },
    ]),
    bells: 0.9,
    halves: [4],
  },
  sls: {
    engines: [{ count: 4, ring: 2.3, width: 2.2 }],
    bells: 2.6,
    ducts: [
      { from: 6, to: 62, radius: 4.2, angle: 22 },
      { from: 6, to: 62, radius: 4.2, angle: -30 },
    ],
  },
  h3: {
    engines: [{ count: 2, ring: 1.35, width: 1.7 }],
    bells: 2,
    halves: [3],
    ducts: [{ from: 3, to: 36, radius: 2.6, angle: 20 }],
  },
  starship: {
    engines: [
      { count: 20, ring: 3.85, width: 1.15 },
      { count: 10, ring: 2.3, width: 1.15 },
      { count: 3, ring: 0.85, width: 1.15 },
    ],
    bells: 1.3,
    tiles: 72,
    ducts: [{ from: 3, to: 68, radius: 4.5, angle: -34 }],
  },
  vulcan: {
    engines: [{ count: 2, ring: 1.35, width: 1.8 }],
    bells: 1.9,
    halves: [3],
    ducts: [{ from: 3, to: 32, radius: 2.7, angle: 18 }],
  },
  "ariane-6": {
    engines: [{ count: 1, ring: 0, width: 2.1 }],
    bells: 2,
    halves: [3],
    ducts: [{ from: 3, to: 30, radius: 2.7, angle: 12 }],
  },
  "new-glenn": {
    engines: [
      { count: 6, ring: 2.2, width: 1.8 },
      { count: 1, ring: 0, width: 1.8 },
    ],
    bells: 1.8,
    halves: [5],
    ducts: [{ from: 7, to: 55, radius: 3.5, angle: 34 }],
  },
};
