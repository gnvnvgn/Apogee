/**
 * Our own simplified outlines, in metres. The height of each drawing is exact, see the test.
 * Widths follow the real rockets, but small details are left out.
 */
export interface Part {
  bottom: number;
  top: number;
  /** Width at the bottom, and at the top where it differs. 0 at the top draws a nose. */
  width: number;
  topWidth?: number;
  /** Distance from the middle, at the bottom and at the top where it differs. */
  x?: number;
  topX?: number;
}

const part = (bottom: number, top: number, width: number, topWidth = width): Part => ({
  bottom,
  top,
  width,
  topWidth,
});

/** The same part on the left and on the right. */
const pair = (x: number, one: Part, topX = x): Part[] => [
  { ...one, x: -x, topX: -topX },
  { ...one, x, topX },
];

const r7Boosters = pair(3.8, part(0, 19.6, 2.68, 0.4), 1.6);
const falconCore = [part(0, 41, 3.7), part(41, 47.5, 3.7), part(47.5, 57, 3.7)];

export const drawings: Record<string, readonly Part[]> = {
  "sputnik-rocket": [
    part(0, 15, 2.1, 2.95),
    part(15, 26, 2.95, 2),
    part(26, 29.2, 2, 0),
    ...r7Boosters,
  ],
  "juno-1": [
    ...pair(1.3, part(0, 2, 1, 0.2), 1),
    part(0, 14, 1.78),
    part(14, 17.4, 1.78, 1.3),
    part(17.4, 19.6, 0.9),
    part(19.6, 21.7, 0.16, 0),
  ],
  "vostok-rocket": [
    part(0, 15, 2.1, 2.95),
    part(15, 27, 2.95, 2),
    part(27, 28.7, 2.2, 2.56),
    part(28.7, 31.5, 2.56),
    part(31.5, 38.4, 2.7, 0),
    ...r7Boosters,
  ],
  "gemini-titan-ii": [
    part(0, 21.4, 3.05),
    part(21.4, 27.1, 3.05),
    part(27.1, 29.4, 3.05, 2.3),
    part(29.4, 31.6, 2.3, 0.9),
    part(31.6, 32.9, 0.9, 0.8),
  ],
  "saturn-v": [
    ...pair(5.9, part(0, 5, 3, 0.4), 5),
    part(0, 42, 10.1),
    part(42, 67, 10.1),
    part(67, 72.5, 10.1, 6.6),
    part(72.5, 85, 6.6),
    part(85, 93.5, 6.6, 3.9),
    part(93.5, 98.5, 3.9),
    part(98.5, 102, 3.9, 1),
    part(102, 111, 0.7, 0),
  ],
  "ariane-1": [
    ...pair(2.6, part(0, 3, 1.8, 0.3), 2),
    part(0, 20, 3.8),
    part(20, 23, 3.8, 2.6),
    part(23, 38.8, 2.6),
    part(38.8, 43, 3.2),
    part(43, 47.4, 3.2, 0),
  ],
  "space-shuttle": [
    part(9, 44, 8.4),
    part(44, 56, 8.4, 0),
    ...pair(6.1, part(0, 41, 3.7)),
    ...pair(6.1, part(41, 45.5, 3.7, 0)),
    part(5, 21, 23.8, 5.2),
    part(4, 36, 5.2),
    part(36, 41, 5.2, 0),
  ],
  "long-march": [
    part(0, 24, 3.35),
    part(24, 34.1, 3.35),
    part(34.1, 37.5, 3.35),
    part(37.5, 41.1, 3.35, 0),
  ],
  pslv: [
    part(0, 20.3, 2.8),
    part(20.3, 33, 2.8),
    part(33, 35.5, 2.8, 3.2),
    part(35.5, 40.3, 3.2),
    part(40.3, 44, 3.2, 0),
    ...pair(1.9, part(0, 11, 1)),
    ...pair(1.9, part(11, 13, 1, 0)),
  ],
  "ariane-5": [
    part(0, 30.5, 5.4),
    part(30.5, 36, 5.4),
    part(36, 45.5, 5.4),
    part(45.5, 52.5, 5.4, 0),
    ...pair(4.25, part(0, 27.5, 3.05)),
    ...pair(4.25, part(27.5, 31.6, 3.05, 0)),
  ],
  "atlas-v": [
    part(0, 32.5, 3.8),
    part(32.5, 35.5, 3.8, 3.1),
    part(35.5, 45.3, 3.1),
    part(45.3, 47, 3.1, 4.2),
    part(47, 52.8, 4.2),
    part(52.8, 57.3, 4.2, 0),
  ],
  "falcon-9": [...falconCore, part(57, 64.5, 5.2), part(64.5, 70, 5.2, 0)],
  electron: [
    part(0, 12.1, 1.2),
    part(12.1, 15.5, 1.2),
    part(15.5, 16.4, 1.2),
    part(16.4, 18, 1.2, 0),
  ],
  "falcon-heavy": [
    ...falconCore,
    part(57, 64.5, 5.2),
    part(64.5, 70, 5.2, 0),
    ...pair(4.25, part(0, 41, 3.7)),
    ...pair(4.25, part(41, 46, 3.7, 0)),
  ],
  sls: [
    part(0, 64.6, 8.4),
    part(64.6, 72.5, 8.4, 5.1),
    part(72.5, 79, 5.1),
    part(79, 83.5, 5.1),
    part(83.5, 88, 5.1, 1.2),
    part(88, 98, 0.9, 0),
    ...pair(6.05, part(0, 49.5, 3.7)),
    ...pair(6.05, part(49.5, 54, 3.7, 0)),
  ],
  h3: [
    part(0, 37, 5.2),
    part(37, 46.6, 5.2),
    part(46.6, 57, 5.2),
    part(57, 63, 5.2, 0),
    ...pair(3.85, part(0, 12, 2.5)),
    ...pair(3.85, part(12, 14.6, 2.5, 0)),
  ],
  starship: [
    ...pair(5.6, part(73, 82, 3, 1), 4.8),
    ...pair(4.6, part(110, 116, 2, 0.4), 4),
    part(0, 72, 9),
    part(72, 108, 9),
    part(108, 124, 9, 0),
  ],
  vulcan: [
    part(0, 33.3, 5.4),
    part(33.3, 46, 5.4),
    part(46, 55.5, 5.4),
    part(55.5, 61.6, 5.4, 0),
    ...pair(3.5, part(0, 19.5, 1.6)),
    ...pair(3.5, part(19.5, 21.9, 1.6, 0)),
  ],
  "ariane-6": [
    part(0, 31, 5.4),
    part(31, 40, 5.4),
    part(40, 53, 5.4),
    part(53, 60, 5.4, 0),
    ...pair(4.4, part(0, 18, 3.4)),
    ...pair(4.4, part(18, 22, 3.4, 0)),
  ],
  "new-glenn": [
    ...pair(4.6, part(2, 8, 2.4, 0.5), 3.7),
    part(0, 57.5, 7),
    part(57.5, 76, 7),
    part(76, 88, 7),
    part(88, 98, 7, 0),
  ],
};

/** Total width in metres. Drawings are the same on the left and the right. */
export const widthOf = (parts: readonly Part[]) =>
  2 *
  Math.max(
    ...parts.flatMap(({ x = 0, topX = x, width, topWidth = width }) => [
      Math.abs(x) + width / 2,
      Math.abs(topX) + topWidth / 2,
    ]),
  );

const round = (value: number) => Math.round(value * 100) / 100;

/** The outline of one part as an SVG path, with up as negative y. */
export function pathOf(part: Part) {
  const { bottom, top, width, topWidth = width, x = 0, topX = x } = part;
  const left = round(x - width / 2);
  const right = round(x + width / 2);
  const start = `M${left} ${-bottom}`;
  if (topWidth === 0) {
    // A nose starts straight up and bends towards its tip.
    const bend = round(-(bottom + (top - bottom) * 0.6));
    return `${start}Q${left} ${bend} ${topX} ${-top}Q${right} ${bend} ${right} ${-bottom}Z`;
  }
  return `${start}L${round(topX - topWidth / 2)} ${-top}H${round(topX + topWidth / 2)}L${right} ${-bottom}Z`;
}
