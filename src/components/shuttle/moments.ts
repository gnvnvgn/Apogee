import { Euler, Quaternion } from "three";

/**
 * What the shuttle looks like at each step, and at every point within a step. All of it is
 * numbers, so the way from one step to the next is simply in between.
 */
export interface Moment {
  /** Where the point `pivot` of the ship is, in the units of the step's drawing (y is up). */
  x: number;
  y: number;
  pivotY: number;
  pivotZ: number;
  turn: Quaternion;
  /** How far the boosters and the tank have fallen away: 0 is attached, 1 is as drawn. */
  boosters: number;
  tank: number;
  boosterFire: number;
  engineFire: number;
  vapour: number;
  bay: number;
  /** Hubble: 0 is in the bay, 1 is lifted out above it. */
  hubble: number;
  /** Hubble flies away on its own: 0 is still here, 1 is out of sight. */
  gone: number;
  /** The robot arm: 0 lies along the bay, 1 holds Hubble. */
  arm: number;
  heat: number;
  gear: number;
  /** How much it moves by itself. */
  sway: number;
}

const clamp = (value: number) => Math.min(Math.max(value, 0), 1);
const ease = (share: number) => share * share * (3 - 2 * share);
const radians = Math.PI / 180;

/** Nose up: turned around its long side, then leaned to the right on the screen. */
const upright = (yaw: number, lean: number, nod = 0) =>
  new Quaternion().setFromEuler(
    new Euler(nod * radians, yaw * radians, -lean * radians, "ZXY"),
  );

/** Nose to the right with its back up. */
const sideways = new Quaternion()
  .setFromEuler(new Euler(0, 0, -Math.PI / 2))
  .premultiply(new Quaternion().setFromEuler(new Euler(-Math.PI / 2, 0, 0)));

/**
 * Flying to the right. `up` lifts the nose, `tip` shows the back (positive) or the belly
 * (negative), and `swing` turns the nose towards us.
 */
const flying = (up: number, tip: number, swing: number) =>
  new Quaternion()
    .setFromEuler(new Euler(tip * radians, -swing * radians, up * radians, "ZXY"))
    .multiply(sideways);

const base: Moment = {
  x: 0,
  y: 27,
  pivotY: 27,
  pivotZ: -4,
  turn: upright(0, 0),
  boosters: 0,
  tank: 0,
  boosterFire: 0,
  engineFire: 0,
  vapour: 0,
  bay: 0,
  hubble: 0,
  gone: 0,
  arm: 0,
  heat: 0,
  gear: 0,
  sway: 0,
};
/** After the climb: nothing but the ship itself. */
const alone = {
  ...base,
  boosters: 4,
  tank: 5,
  pivotY: 20,
  pivotZ: 0,
  hubble: 1,
  gone: 1,
};

/** `p` is how far the reader is through the step, from 0 to 1. */
export const moments: Record<string, (p: number) => Moment> = {
  parts: () => ({ ...base, turn: upright(-16, 0, 3) }),
  "lift-off": (p) => {
    const fire = clamp((p - 0.2) / 0.16);
    const rise = clamp((p - 0.35) / 0.65);
    return {
      ...base,
      y: 21 + 14 * rise,
      turn: upright(-16 + 38 * ease(p), 0, 3),
      boosterFire: fire,
      engineFire: fire,
      sway: 0.2 * fire,
    };
  },
  pressure: (p) => {
    const act = clamp((p - 0.18) / 0.6);
    return {
      ...base,
      y: 28,
      turn: upright(22 + 26 * ease(act), 12 * act),
      boosterFire: 1,
      engineFire: 1,
      vapour: act,
      sway: 0.3,
    };
  },
  boosters: (p) => {
    const act = clamp((p - 0.18) / 0.6);
    return {
      ...base,
      y: 28,
      turn: upright(48 - 30 * ease(act), 12 - 6 * act, 6 * act),
      boosters: ease(act),
      boosterFire: 0.5 * (1 - clamp(act * 2.4)),
      engineFire: 1,
      sway: 0.3,
    };
  },
  tank: (p) => {
    const act = clamp((p - 0.18) / 0.6);
    return {
      ...base,
      x: 1,
      y: 28 + 4 * act,
      boosters: 4,
      pivotY: 20,
      pivotZ: 0,
      tank: ease(act),
      turn: upright(38 + 30 * ease(act), 10 + 18 * act, 10 * act),
      engineFire: 0,
      sway: 0.7,
    };
  },
  // One thing at a time: the doors open, the arm takes hold, and only then Hubble rises.
  hubble: (p) => {
    const lift = ease(clamp((p - 0.46) / 0.42));
    const act = clamp((p - 0.18) / 0.7);
    return {
      ...alone,
      x: 16,
      y: 6,
      turn: flying(4 - 4 * act, 46 - 10 * act, 24 + 8 * act),
      bay: clamp((p - 0.04) / 0.28),
      arm: ease(clamp((p - 0.3) / 0.15)) - 0.45 * ease(clamp((p - 0.9) / 0.1)),
      hubble: lift,
      gone: 0,
      sway: 0.8,
    };
  },
  entry: (p) => ({
    ...alone,
    x: 18,
    y: 5,
    turn: flying(26 + 8 * p, 14 - 24 * p, 30 - 6 * p),
    heat: 0.12 * p,
    sway: 0.8,
  }),
  heat: (p) => {
    const act = clamp((p - 0.18) / 0.6);
    return {
      ...alone,
      x: 18,
      y: 6,
      turn: flying(34, -16 - 6 * act, 26 + 6 * act),
      heat: 0.35 + 0.65 * act,
      sway: 0.5,
    };
  },
  glide: (p) => {
    const act = clamp((p - 0.18) / 0.6);
    return {
      ...alone,
      x: 18,
      y: 4,
      turn: flying(20 - 34 * ease(act), 20 + 14 * act, 34 - 10 * act),
      sway: 0.5,
    };
  },
  landing: (p) => {
    const act = clamp((p - 0.18) / 0.6);
    return {
      ...alone,
      x: 18 - 14 * (1 - act),
      y: 3.2 + 12 * (1 - act),
      turn: flying(9 * (1 - act), 9, 20 + 8 * (1 - act)),
      gear: clamp(p * 4),
      sway: 0.2 * (1 - act),
    };
  },
};

/** On the way from one moment to the other. Places on the screen are mixed elsewhere. */
export function blend(from: Moment, to: Moment, share: number): Moment {
  const mixed = { ...to };
  for (const key of Object.keys(to) as (keyof Moment)[]) {
    if (key === "turn") continue;
    mixed[key] = from[key] + (to[key] - from[key]) * share;
  }
  if (from.gone < to.gone) {
    // Hubble leaves first, and then the doors close.
    mixed.hubble = from.hubble;
    mixed.gone = clamp(share / 0.6);
    mixed.arm = from.arm * (1 - clamp(share / 0.3));
    mixed.bay = from.bay * (1 - clamp((share - 0.35) / 0.45));
  }
  mixed.turn = from.turn.clone().slerp(to.turn, share);
  return mixed;
}
