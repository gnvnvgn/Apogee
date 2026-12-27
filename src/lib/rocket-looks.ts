/**
 * How each rocket looks: a colour for every part of its drawing, in the same order as in
 * rocket-drawings.ts. The colours are simplified.
 */
export interface Look {
  colours: readonly string[];
  /** Parts that are thin plates, such as fins and wings. */
  plates?: readonly number[];
  /** The parts beside the middle also stand in front and behind. */
  cross?: boolean;
  /** Coloured bands: from, to, width and colour. `checks` makes that many squares. */
  bands?: readonly {
    from: number;
    to: number;
    width: number;
    colour: string;
    checks?: number;
  }[];
  /** Other colours between two heights, for the hull and everything beside it. */
  tints?: readonly { from: number; to: number; colour: string }[];
  /** These parts are bare metal. */
  metal?: readonly number[];
  /** The spacecraft in front of its tank: its parts, and how far in front. */
  front?: { parts: readonly number[]; by: number };
}

const white = "#e6e8ea";
const soviet = "#7f887d";
const green = "#4a5a43";
const maroon = "#9c2a2d";
const black = "#1b1d20";
const orange = "#b4602c";
const silver = "#b9bec3";
const all = (count: number, colour: string) =>
  Array.from({ length: count }, () => colour);

export const looks: Record<string, Look> = {
  "sputnik-rocket": {
    colours: [soviet, soviet, silver, soviet, soviet],
    cross: true,
    tints: [{ from: 0, to: 2.4, colour: "#4a4e50" }],
  },
  "juno-1": {
    colours: [white, white, "#dfe2e4", white, white, silver],
    plates: [0, 1],
    cross: true,
  },
  "vostok-rocket": {
    colours: [green, green, silver, green, green, green, green],
    cross: true,
    tints: [{ from: 0, to: 2.6, colour: "#43474a" }],
  },
  "gemini-titan-ii": {
    colours: ["#d9dcde", "#e3e5e7", white, black, black],
  },
  "saturn-v": {
    colours: [white, white, white, white, white, white, white, silver, white, white],
    plates: [0, 1],
    cross: true,
    metal: [7],
    bands: [
      { from: 5.5, to: 12, width: 10.1, colour: black, checks: 4 },
      { from: 31, to: 36, width: 10.1, colour: black, checks: 4 },
      { from: 41, to: 44, width: 10.1, colour: black },
      { from: 72.5, to: 75, width: 6.6, colour: black, checks: 2 },
    ],
  },
  "ariane-1": {
    colours: all(7, white),
    plates: [0, 1],
    cross: true,
    bands: [{ from: 19.5, to: 19.9, width: 3.8, colour: "#30343a" }],
  },
  "space-shuttle": {
    colours: [orange, orange, white, white, white, white, "#d9dcde", white, "#3a3d41"],
    plates: [6],
    front: { parts: [6, 7, 8], by: 6.4 },
  },
  "long-march": { colours: all(4, white) },
  pslv: {
    colours: [white, white, white, white, white, white, white, maroon, maroon],
    cross: true,
    tints: [
      { from: 0, to: 4.6, colour: maroon },
      { from: 20.3, to: 26, colour: maroon },
      { from: 31.2, to: 35.5, colour: maroon },
    ],
  },
  "ariane-5": {
    colours: ["#c3c8c8", "#d5d8da", white, white, white, white, white, white],
    bands: [{ from: 30, to: 30.8, width: 5.4, colour: "#3d4147" }],
  },
  "atlas-v": {
    colours: ["#a4683d", white, white, white, white, white],
    bands: [{ from: 32.2, to: 32.8, width: 3.8, colour: "#3d4147" }],
  },
  "falcon-9": { colours: [white, black, white, white, white] },
  electron: { colours: all(4, "#4d545e") },
  "falcon-heavy": { colours: [white, black, ...all(7, white)] },
  sls: {
    colours: [orange, "#c98a55", white, white, white, white, white, white, white, white],
    bands: [{ from: 47, to: 48, width: 8.4, colour: "#8f4a20" }],
  },
  h3: {
    colours: [orange, orange, white, white, white, white, white, white],
    tints: [{ from: 37, to: 40.4, colour: "#26292d" }],
  },
  starship: {
    colours: [black, black, black, black, silver, silver, silver],
    plates: [0, 1, 2, 3],
    metal: [4, 5, 6],
    bands: [{ from: 70.4, to: 72.4, width: 9, colour: "#4a4f55" }],
  },
  vulcan: {
    colours: all(8, white),
    bands: [{ from: 32.8, to: 33.8, width: 5.4, colour: "#3d4147" }],
  },
  "ariane-6": {
    colours: ["#d5d8d8", "#c3c8ca", white, white, white, white, white, white],
    bands: [{ from: 30.4, to: 31.4, width: 5.4, colour: "#3d4147" }],
  },
  "new-glenn": {
    colours: ["#20242a", "#20242a", white, white, white, white],
    plates: [0, 1],
    tints: [
      { from: 0, to: 7.6, colour: "#20242a" },
      { from: 52.2, to: 57.5, colour: "#20242a" },
    ],
  },
};
