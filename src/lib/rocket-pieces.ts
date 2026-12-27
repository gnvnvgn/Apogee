import { drawings } from "./rocket-drawings";

/** What a rocket is made of, from the ground up, to take our 3D model apart. */
export interface Piece {
  /** Also the word for what it does, see `words` below. */
  kind: keyof typeof words;
  /** Between which heights of the drawing, in metres. */
  from: number;
  to: number;
  /** Its own engines: how many, and how wide each one is in metres. */
  engines?: [count: number, width: number];
}

/** In plain words. The sources are with the explanation of each term. */
export const words = {
  first: {
    name: "First stage",
    term: "stage",
    text: "The biggest part. It lifts everything off the ground, then drops away.",
  },
  second: {
    name: "Second stage",
    term: "stage",
    text: "Takes over high above the ground and pushes on towards orbit.",
  },
  third: {
    name: "Third stage",
    term: "stage",
    text: "Gives the last push, when the stages below it are gone.",
  },
  upper: {
    name: "Upper stages",
    term: "stage",
    text: "Small engines on top that bring the cargo to exactly the right path.",
  },
  booster: {
    name: "Boosters",
    term: "booster",
    text: "Extra push for the heavy start. They fall away when they are empty.",
  },
  fairing: {
    name: "Nose cone and cargo",
    term: "fairing",
    text: "Two halves keep the wind off the cargo. The satellite here is a stand-in.",
  },
  ship: {
    name: "Spacecraft",
    term: "payload",
    text: "What all the rest is for: the part that goes on into space.",
  },
} as const;

const pieces: Record<string, readonly Piece[] | undefined> = {
  "sputnik-rocket": [
    { kind: "booster", from: 0, to: 19.6 },
    { kind: "first", from: 0, to: 26 },
    { kind: "fairing", from: 26, to: 29.2 },
  ],
  "vostok-rocket": [
    { kind: "booster", from: 0, to: 19.6 },
    { kind: "first", from: 0, to: 28.7 },
    { kind: "second", from: 28.7, to: 31.5, engines: [1, 1.1] },
    { kind: "ship", from: 31.5, to: 38.4 },
  ],
  "gemini-titan-ii": [
    { kind: "first", from: 0, to: 21.4 },
    { kind: "second", from: 21.4, to: 27.1, engines: [1, 1.6] },
    { kind: "ship", from: 27.1, to: 32.9 },
  ],
  "saturn-v": [
    { kind: "first", from: 0, to: 42 },
    { kind: "second", from: 42, to: 67, engines: [5, 1.9] },
    { kind: "third", from: 67, to: 85, engines: [1, 1.9] },
    { kind: "ship", from: 85, to: 111 },
  ],
  "ariane-1": [
    { kind: "first", from: 0, to: 20 },
    { kind: "second", from: 20, to: 33, engines: [1, 1.5] },
    { kind: "third", from: 33, to: 38.8, engines: [1, 0.9] },
    { kind: "fairing", from: 38.8, to: 47.4 },
  ],
  "long-march": [
    { kind: "first", from: 0, to: 24 },
    { kind: "second", from: 24, to: 34.1, engines: [1, 1.5] },
    { kind: "fairing", from: 34.1, to: 41.1 },
  ],
  pslv: [
    { kind: "booster", from: 0, to: 13 },
    { kind: "first", from: 0, to: 20.3 },
    { kind: "second", from: 20.3, to: 33, engines: [1, 1.5] },
    { kind: "upper", from: 33, to: 35.5, engines: [1, 0.9] },
    { kind: "fairing", from: 35.5, to: 44 },
  ],
  "ariane-5": [
    { kind: "booster", from: 0, to: 31.6 },
    { kind: "first", from: 0, to: 30.5 },
    { kind: "second", from: 30.5, to: 36, engines: [1, 1.2] },
    { kind: "fairing", from: 36, to: 52.5 },
  ],
  "atlas-v": [
    { kind: "first", from: 0, to: 35.5 },
    { kind: "second", from: 35.5, to: 45.3, engines: [1, 1.4] },
    { kind: "fairing", from: 45.3, to: 57.3 },
  ],
  "falcon-9": [
    { kind: "first", from: 0, to: 47.5 },
    { kind: "second", from: 47.5, to: 57, engines: [1, 2.4] },
    { kind: "fairing", from: 57, to: 70 },
  ],
  electron: [
    { kind: "first", from: 0, to: 12.1 },
    { kind: "second", from: 12.1, to: 15.5, engines: [1, 0.7] },
    { kind: "fairing", from: 15.5, to: 18 },
  ],
  "falcon-heavy": [
    { kind: "booster", from: 0, to: 46 },
    { kind: "first", from: 0, to: 47.5 },
    { kind: "second", from: 47.5, to: 57, engines: [1, 2.4] },
    { kind: "fairing", from: 57, to: 70 },
  ],
  sls: [
    { kind: "booster", from: 0, to: 54 },
    { kind: "first", from: 0, to: 64.6 },
    { kind: "second", from: 64.6, to: 79, engines: [1, 2.1] },
    { kind: "ship", from: 79, to: 98 },
  ],
  h3: [
    { kind: "booster", from: 0, to: 14.6 },
    { kind: "first", from: 0, to: 37 },
    { kind: "second", from: 37, to: 46.6, engines: [1, 1.9] },
    { kind: "fairing", from: 46.6, to: 63 },
  ],
  starship: [
    { kind: "first", from: 0, to: 72 },
    { kind: "ship", from: 72, to: 124, engines: [3, 2.2] },
  ],
  vulcan: [
    { kind: "booster", from: 0, to: 21.9 },
    { kind: "first", from: 0, to: 33.3 },
    { kind: "second", from: 33.3, to: 46, engines: [2, 1.6] },
    { kind: "fairing", from: 46, to: 61.6 },
  ],
  "ariane-6": [
    { kind: "booster", from: 0, to: 22 },
    { kind: "first", from: 0, to: 31 },
    { kind: "second", from: 31, to: 40, engines: [1, 1.8] },
    { kind: "fairing", from: 40, to: 60 },
  ],
  "new-glenn": [
    { kind: "first", from: 0, to: 57.5 },
    { kind: "second", from: 57.5, to: 76, engines: [2, 2.4] },
    { kind: "fairing", from: 76, to: 98 },
  ],
};

export const piecesOf = (id: string) => pieces[id];

/** Half the width of the hull in the middle. What stands further out is beside it. */
export const coreOf = (id: string) =>
  Math.max(
    ...drawings[id]
      .filter(({ x }) => !x)
      .map(({ width, topWidth = 0 }) => Math.max(width, topWidth)),
  ) / 2;
