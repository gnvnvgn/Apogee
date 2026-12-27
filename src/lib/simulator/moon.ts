import type { Moment, Step } from "./events";

/**
 * From an orbit around the Moon to the ground, in a lander with one engine. There is no air:
 * every bit of speed has to be taken away by burning fuel. Seen from the side, in a flat plane.
 *
 * The course follows that of Apollo 11 in broad lines. The figures of the lander are ours.
 */
export type MoonAction = "undock" | "descent" | "brake" | "gate" | "stop";

export const moonSteps: readonly MoonAction[] = [
  "undock",
  "descent",
  "brake",
  "gate",
  "stop",
];

export type MoonEnding =
  | "landed"
  /** Too fast. */
  | "crash"
  /** Between the boulders. */
  | "rocks";

export interface MoonState {
  /** Seconds since you arrived in orbit around the Moon. */
  time: number;
  /** Of the feet above the ground. */
  height: number;
  /** Metres past the clear spot, so negative on the way there. */
  distance: number;
  /** All the ground that went by, for the picture. */
  track: number;
  climb: number;
  along: number;
  /** Degrees from upright, positive when it leans the way it flies. */
  tilt: number;
  throttle: number;
  fuel: number;
  step: number;
  since: number;
  /** What the computer is steering for. */
  part: "orbit" | "braking" | "approach" | "hover";
  /** Seconds until this part of the course ends. */
  left: number;
  /** Your wishes: back or forward, and slower or faster down. From -1 to 1. */
  steer: number;
  sink: number;
  ending?: MoonEnding;
  impact?: number;
}

const PULL = 4.902_8e12;
/** Radius of the Moon in metres. */
export const MOON = 1_737_400;
export const ORBIT_HEIGHT = 110_000;
const LOW = 15_000;
/** Push in newtons, speed of the exhaust in m/s, and masses in kilos. */
const LANDER = { push: 47_000, exhaust: 3_050, dry: 6_900, fuel: 8_200 };
export const MOON_FUEL = LANDER.fuel;

/** So close to the clear spot the computer holds the lander above it. */
export const NEAR = 45;
/** Half the size of the ground without boulders. */
export const CLEAR = 20;
/** The probes under the feet touch the ground first. */
export const CONTACT = 1.7;
/** The legs can take this much, in m/s. */
export const SOFT = 3;

const gravityAt = (height: number, along: number) => {
  const far = MOON + height;
  return PULL / far ** 2 - along ** 2 / far;
};
const orbitSpeed = (height: number) => Math.sqrt(PULL / (MOON + height));

export const startMoon = (): MoonState => ({
  time: 0,
  height: ORBIT_HEIGHT,
  distance: -900_000,
  track: 0,
  climb: 0,
  along: orbitSpeed(ORBIT_HEIGHT),
  tilt: -90,
  throttle: 0,
  fuel: LANDER.fuel,
  step: 0,
  since: 0,
  part: "orbit",
  left: 0,
  steer: 0,
  sink: 0,
});

export const moonSpeed = ({ climb, along }: MoonState) => Math.hypot(climb, along);

export const nextMoon = ({ step, ending }: MoonState) =>
  ending ? undefined : moonSteps[step];

/** Whether this is a good moment for the next step, and how many seconds that still takes. */
export function moonDue(state: MoonState) {
  const { since, height, climb } = state;
  const down = Math.max(0.3, -climb);
  let wait: number;
  switch (nextMoon(state)) {
    case "undock":
      wait = 5 - since;
      break;
    case "descent":
      wait = 9 - since;
      break;
    case "brake":
      wait = 4 - since;
      break;
    case "gate":
      wait = state.part === "approach" ? 0 : state.left;
      break;
    case "stop":
      wait = (height - CONTACT) / down;
      break;
    default:
      return { isDue: false, wait: 0 };
  }
  return { isDue: wait <= 0, wait: Math.max(0, wait) };
}

export function actMoon(state: MoonState, action: MoonAction) {
  if (nextMoon(state) !== action) return;
  state.step++;
  state.since = 0;
  if (action === "descent") {
    // Half an orbit later, at the lowest point.
    Object.assign(state, {
      height: LOW,
      climb: 0,
      along: orbitSpeed(LOW) + 22,
      tilt: -88,
    });
  }
  if (action === "brake") {
    // The landing place is chosen so that this is the right moment.
    Object.assign(state, { part: "braking", distance: -478_000, left: 515 });
  }
  if (action === "stop") state.throttle = 0;
}

/** Where each part of the course ends. */
const goals = {
  braking: { distance: -8_000, height: 2_300, along: 155, climb: -46 },
  approach: { distance: -230, height: 135, along: 13, climb: -5 },
};

/** The push in each direction that brings it to the goal in the time that is left. */
function towards(state: MoonState, goal: (typeof goals)["braking"]) {
  const t = Math.max(3, state.left);
  const need = (at: number, speed: number, end: number, endSpeed: number) =>
    (6 * (end - at - speed * t)) / t ** 2 - (2 * (endSpeed - speed)) / t;
  return [
    need(state.distance, state.along, goal.distance, goal.along),
    need(state.height, state.climb, goal.height, goal.climb),
  ];
}

/** Whether the computer brings it to the clear spot by itself. */
export const isLocked = ({ distance, steer, part }: MoonState) =>
  part === "hover" &&
  Math.abs(distance) < NEAR &&
  !(steer && Math.sign(steer) === Math.sign(distance) && Math.abs(distance) > 6);

/** By hand you do not set the push of the engine, but how fast it moves. As on Apollo. */
function byHand(state: MoonState) {
  const { distance, height, steer, sink, along, climb } = state;
  const along2 = isLocked(state)
    ? Math.max(-4, Math.min(4, -distance * 0.2))
    : steer > 0
      ? 10 * steer
      : 5 * steer;
  const calm = Math.min(5.5, Math.max(0.9, height * 0.045));
  const down = sink > 0 ? Math.max(4, calm * 2) : sink < 0 ? 0.25 : calm;
  return [
    Math.max(-0.75, Math.min(0.75, (along2 - along) * 0.5)),
    Math.max(-1.1, Math.min(2.2, (-down - climb) * 1.1)),
  ];
}

export function stepMoon(state: MoonState, seconds: number) {
  if (state.ending) return;
  state.time += seconds;
  state.since += seconds;
  if (state.part === "orbit") {
    state.track += state.along * seconds;
    return;
  }
  state.left -= seconds;
  if (state.part === "braking" && state.left <= 0) {
    state.part = "approach";
    state.left = 92;
  } else if (state.part === "approach" && (state.left <= 0 || state.height < 120)) {
    state.part = "hover";
  }
  // Nobody has to see the ground to land, but the computer will not wait forever.
  if (nextMoon(state) === "gate" && state.height < 900) actMoon(state, "gate");

  const isOff = state.step >= moonSteps.length;
  const [ax, ay] =
    state.part === "hover"
      ? byHand(state)
      : towards(state, goals[state.part as "braking"]);
  const gravity = gravityAt(state.height, state.along);
  const mass = LANDER.dry + state.fuel;
  const most = LANDER.push / mass;
  const up = Math.max(0.15, ay + gravity);
  const wish = (Math.atan2(ax, up) * 180) / Math.PI;
  const turn = Math.max(-12 * seconds, Math.min(12 * seconds, wish - state.tilt));
  state.tilt += turn;
  const angle = (state.tilt * Math.PI) / 180;
  // Only the part of the push that points the right way counts.
  const need = Math.hypot(ax, up) / Math.max(0.5, Math.cos(angle - Math.atan2(ax, up)));
  state.throttle = isOff || state.fuel <= 0 ? 0 : Math.min(1, need / most);
  const push = state.throttle * most;
  state.along += push * Math.sin(angle) * seconds;
  state.climb += (push * Math.cos(angle) - gravity) * seconds;
  state.height += state.climb * seconds;
  const ground = (state.along * seconds * MOON) / (MOON + state.height);
  state.distance += ground;
  state.track += ground;
  state.fuel = Math.max(0, state.fuel - ((push * mass) / LANDER.exhaust) * seconds);

  if (state.height <= 0) {
    state.impact = moonSpeed(state);
    state.height = 0;
    state.throttle = 0;
    state.ending =
      state.impact > SOFT
        ? "crash"
        : Math.abs(state.distance) > CLEAR
          ? "rocks"
          : "landed";
    Object.assign(state, { climb: 0, along: 0 });
    if (state.ending === "landed") state.tilt = 0;
  }
}

/** What the computer does when it flies: it presses the buttons and holds the stick. */
export function helpMoon(state: MoonState): MoonAction | undefined {
  state.sink = 0;
  state.steer =
    state.part === "hover" && state.distance < -NEAR
      ? Math.min(1, (-state.distance - NEAR) / 50 + 0.35)
      : state.distance > NEAR
        ? -1
        : 0;
  const action = nextMoon(state);
  if (!action || !moonDue(state).isDue) return undefined;
  actMoon(state, action);
  return action;
}

const names: Record<MoonAction, [name: string, note: string, code?: string]> = {
  undock: ["Undocking", "One of the crew stays behind in the command module."],
  descent: ["Down to 15 km", "A short burn, and half an orbit later you fly low."],
  brake: ["Braking burn", "No air to slow you down. The engine does it all.", "PDI"],
  gate: ["Pitch over", "The lander tips upright. Now the crew sees the ground."],
  stop: ["Engine stop", "The probes under the feet touched the ground."],
};

export const moonPlan: readonly Step[] = [
  ...moonSteps.map((id) => ({ id, name: names[id][0], code: names[id][2] })),
  { id: "touchdown", name: "Touchdown" },
];

export const moonMoment = (id: MoonAction, time: number): Moment => ({
  id,
  time,
  name: names[id][0],
  note: names[id][1],
  code: names[id][2],
});
