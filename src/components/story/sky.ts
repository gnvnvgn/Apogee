import type { Beat, Story } from "@/lib/content/schema";

/** The colours behind one step: at the top, in the middle and at the horizon. */
export type Sky = readonly [string, string, string];

const space = {
  edge: ["#030a1e", "#0a2850", "#1b5273"],
  orbit: ["#02040c", "#061228", "#10395f"],
  deep: ["#010206", "#04070f", "#141b2b"],
} satisfies Partial<Record<Beat["zone"], Sky>>;

const day: Record<Beat["zone"], Sky> = {
  ...space,
  pad: ["#0b2f60", "#19476f", "#2a506e"],
  sky: ["#0b2f60", "#19476f", "#2a506e"],
  stratosphere: ["#061a3e", "#0f3b70", "#204f72"],
};

const night: Record<Beat["zone"], Sky> = {
  ...space,
  pad: ["#03060f", "#091529", "#1d2f49"],
  sky: ["#03060f", "#091529", "#1d2f49"],
  stratosphere: ["#03060f", "#0a1a38", "#1a3c5c"],
};

/** Falling back into the air: a dull glow from below. */
const heat: Sky = ["#050914", "#21151f", "#6b3020"];

export const skies = { day, night, heat };

export function skyOf({ light }: Pick<Story, "light">, beat: Pick<Beat, "zone" | "hot">) {
  return beat.hot ? heat : skies[light][beat.zone];
}

const channels = (hex: string) =>
  [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16));

/** A colour between two others: 0 gives the first, 1 the second. */
export function mix(from: string, to: string, share: number) {
  const end = channels(to);
  return `rgb(${channels(from)
    .map((value, index) => Math.round(value + (end[index] - value) * share))
    .join(" ")})`;
}

export const clamp = (value: number, low = 0, high = 1) =>
  Math.min(Math.max(value, low), high);

/** Keeps a sky still during a step and changes it on the way to the next one. */
export function hold(position: number) {
  const step = Math.floor(position);
  const part = clamp((position - step - 0.3) / 0.4);
  return step + part * part * (3 - 2 * part);
}
