import { airAt, type Dropped, EARTH } from "./flight";
import { pushAt, type Rocket } from "./parts";

/**
 * The way back of a main stage with legs. It falls engines first, brakes twice, steers with
 * its fins and comes down on a ship at sea. Seen from the ground, in a flat plane.
 */
export type LandingAction = "flip" | "fins" | "entry" | "entry-off" | "landing" | "legs";

export const landingSteps: readonly LandingAction[] = [
  "flip",
  "fins",
  "entry",
  "entry-off",
  "landing",
  "legs",
];

export type Touchdown =
  | "landed"
  /** Too fast. */
  | "crash"
  /** Next to the ship. */
  | "sea"
  /** Without legs. */
  | "toppled"
  /** Into thick air without braking first. */
  | "burnt";

export interface LandingState {
  /** Seconds since lift-off of the whole rocket. */
  time: number;
  /** Of the feet, above the deck of the ship. */
  height: number;
  distance: number;
  climb: number;
  along: number;
  /** Degrees from upright, positive to the east. The engines point down. */
  tilt: number;
  /** Where you steer to: -1 is back to the west, 1 is further to the east. */
  steer: number;
  fuel: number;
  engines: 0 | 1 | 3;
  throttle: number;
  /** How many of the steps are done. */
  step: number;
  /** Seconds since the last step. */
  since: number;
  /** From 0 (folded) to 1 (out). */
  fins: number;
  legs: number;
  ship: number;
  ending?: Touchdown;
  /** The speed at which it touched down, in m/s. */
  impact?: number;
}

const PULL = 3.986_004e14;
/** Half the length of the deck we draw, in metres. */
export const DECK = 34;
const WIND_LIMIT = 90_000;

const thrustOf = (rocket: Rocket, state: LandingState, air: number) =>
  state.fuel > 0
    ? (pushAt(rocket.stages[0], air) / rocket.stages[0].engines) * state.engines
    : 0;
const gravityAt = (height: number, along: number) => {
  const far = EARTH + height;
  return PULL / far ** 2 - along ** 2 / far;
};

export const speedOf = ({ climb, along }: LandingState) => Math.hypot(climb, along);

export function windOn(state: LandingState) {
  return 0.5 * airAt(Math.max(0, state.height)).density * speedOf(state) ** 2;
}

/** The lowest height at which one engine can still bring it to a stop, in metres. */
export function brakeHeight(rocket: Rocket, state: LandingState) {
  const push = pushAt(rocket.stages[0], 1) / rocket.stages[0].engines;
  const mass = rocket.stages[0].dry + state.fuel;
  // The air helps to brake at first.
  const brake = push / mass - 9.81 + 2.5;
  return state.climb ** 2 / (2 * brake);
}

export const nextLanding = ({ step, ending }: LandingState) =>
  ending ? undefined : landingSteps[step];

/** Whether this is a good moment for the next step, and how many seconds that still takes. */
export function landingDue(rocket: Rocket, state: LandingState) {
  const { climb, height, since } = state;
  const down = Math.max(1, -climb);
  const until = (level: number) => {
    if (height <= level) return 0;
    // Up to the top first and then down, as a ball that is thrown.
    const root = climb ** 2 + 2 * 9.6 * (height - level);
    return height > 45_000 ? (climb + Math.sqrt(root)) / 9.6 : (height - level) / down;
  };
  let wait: number;
  switch (nextLanding(state)) {
    case "flip":
      wait = 2 - since;
      break;
    case "fins":
      wait = 9 - since;
      break;
    case "entry":
      wait = until(58_000);
      break;
    case "entry-off":
      wait = (speedOf(state) - 950) / 60;
      break;
    case "landing":
      wait = (height - brakeHeight(rocket, state) * 1.4) / down;
      break;
    case "legs":
      wait = (height - 420) / down;
      break;
    default:
      return { isDue: false, wait: 0 };
  }
  return { isDue: wait <= 0, wait: Math.max(0, wait) };
}

export function actLanding(state: LandingState, action: LandingAction) {
  if (nextLanding(state) !== action) return;
  state.step++;
  state.since = 0;
  if (action === "entry") state.engines = 3;
  if (action === "entry-off") state.engines = 0;
  if (action === "landing") state.engines = 1;
  state.throttle = 1;
}

/** Slows down so that it arrives with walking speed, like the computer of a real one. */
function throttleFor(rocket: Rocket, state: LandingState, push: number, mass: number) {
  const brake = Math.max(3, (push / mass) * 0.8 - 9.81);
  const wish = -Math.max(1.6, Math.sqrt(2 * brake * Math.max(0, state.height - 1)));
  return Math.min(
    1,
    Math.max(
      0.25,
      ((wish - state.climb) * 1.6 + 9.81 + (state.height > 4 ? brake : 0)) *
        (mass / push),
    ),
  );
}

export function stepLanding(rocket: Rocket, state: LandingState, seconds: number) {
  if (state.ending) return;
  state.time += seconds;
  state.since += seconds;
  const toward = (value: number, wish: number, pace: number) =>
    value + Math.max(-pace * seconds, Math.min(pace * seconds, wish - value));
  const [flip, fins, , , landing, legs] = landingSteps.map((_, i) => state.step > i);
  state.fins = toward(state.fins, Number(fins), 0.45);
  state.legs = toward(state.legs, Number(legs), 0.36);

  const { height, climb, along } = state;
  const { density, pressure } = airAt(Math.max(0, height));
  const speed = Math.max(0.01, speedOf(state));
  const wind = 0.5 * density * speed ** 2;
  const mass = rocket.stages[0].dry + state.fuel;
  const full = thrustOf(rocket, state, pressure);
  if (landing && full) state.throttle = throttleFor(rocket, state, full, mass);
  const push = full * state.throttle;

  // Engines first: the nose points back to where it came from.
  const back = (Math.atan2(-along, -climb) * 180) / Math.PI;
  const lean = Math.max(-9, Math.min(9, state.steer * (push ? 6 : -9) * state.fins));
  const isLow = landing && height < 900;
  const upright = isLow ? Math.max(-6, Math.min(6, back)) : back;
  const wish = flip ? upright + lean : state.tilt;
  const turn = ((((wish - state.tilt + 180) % 360) + 360) % 360) - 180;
  state.tilt += Math.max(-14 * seconds, Math.min(14 * seconds, turn));

  const angle = (state.tilt * Math.PI) / 180;
  const drag = (wind * (12 + 5 * state.fins)) / mass / speed;
  // The body leans into the wind like a wing. Near the ground the engine does the steering.
  const lift = ((wind * 5.5) / mass + (push ? 1.6 : 0)) * state.steer * state.fins;
  const side = Math.abs(climb) / speed;
  state.climb +=
    ((push / mass) * Math.cos(angle) - gravityAt(height, along) - climb * drag) * seconds;
  state.along += ((push / mass) * Math.sin(angle) - along * drag + lift * side) * seconds;
  if (landing && height < 1_500) {
    // The last sideways speed is taken away before it touches down.
    state.along -= state.along * Math.min(1, 0.55 * seconds);
  }
  state.height += state.climb * seconds;
  state.distance += (state.along * seconds * EARTH) / (EARTH + height);
  state.fuel = Math.max(
    0,
    state.fuel - (push / (rocket.stages[0].space * 9.80665)) * seconds,
  );

  if (wind > WIND_LIMIT) state.ending = "burnt";
  else if (state.height <= 0) {
    state.impact = speedOf(state);
    state.height = 0;
    state.engines = 0;
    const off = Math.abs(state.distance - state.ship);
    state.ending =
      off > DECK
        ? "sea"
        : state.impact > 7
          ? "crash"
          : state.legs < 0.95
            ? "toppled"
            : "landed";
    if (state.ending === "landed") Object.assign(state, { climb: 0, along: 0, tilt: 0 });
  }
}

/** Where it comes down when nobody steers and every step comes on time. */
export function predict(rocket: Rocket, state: LandingState): number {
  const test = { ...state, steer: 0, fins: Math.max(state.fins, 0.01) };
  for (let i = 0; i < 4_000 && !test.ending; i++) {
    helpLanding(rocket, test);
    stepLanding(rocket, test, test.height > 3_000 ? 0.25 : 0.05);
  }
  return test.distance;
}

/** Presses the buttons on time. */
export function helpLanding(rocket: Rocket, state: LandingState) {
  const action = nextLanding(state);
  if (action && landingDue(rocket, state).isDue) actLanding(state, action);
}

/** How the computer steers: towards the ship, and softly when it is almost there. */
export function adviseSteer(state: LandingState, expected: number) {
  const off = state.ship - expected;
  return Math.max(-1, Math.min(1, off / (state.height > 6_000 ? 500 : 90)));
}

/** Within this many metres of the ship the guidance computer holds the course for you. */
export const LOCK = 500;

/**
 * What the fins do with the wish of a player. Far away they follow it. Close to the ship they
 * bring the landing point to the deck, unless the player pushes away from it.
 */
export function guideSteer(state: LandingState, off: number, wish: number) {
  const isAway = wish !== 0 && Math.sign(wish) === Math.sign(off) && Math.abs(off) > 150;
  if (Math.abs(off) < LOCK && !isAway) return adviseSteer(state, off + state.ship);
  return wish;
}

export function startLanding(rocket: Rocket, dropped: Dropped): LandingState {
  const state: LandingState = {
    ...dropped,
    steer: 0,
    engines: 0,
    throttle: 1,
    step: 0,
    since: 0,
    fins: 0,
    legs: 0,
    ship: 0,
  };
  // The ship waits a little further on, so that you have to steer.
  state.ship = Math.round(predict(rocket, state) + 1_100);
  return state;
}
