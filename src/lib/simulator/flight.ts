import { buildRocket, type Design, liftOf, pushAt, type Rocket, speedOf } from "./parts";

/** Earth as a round ball with a thin layer of air that turns along. */
export const EARTH = 6_371_000;
const PULL = 3.986_004e14;
const GRAVITY = 9.80665;
/** How fast the ground in Florida moves to the east, in m/s. */
export const HEAD_START = 409;
/** High enough to stay up for a while without falling back. */
export const ORBIT = 150_000;
const TARGET = 200_000;
/** What the hull can take: air pressure times the angle to the wind. */
const LIMIT = 420_000;

export type Ending = "orbit" | "crash" | "broken" | "cargo" | "short";

export type Action =
  | "ignite"
  | "boosters"
  /** Engines off: MECO for the main engines, SECO for the second stage. */
  | "cut"
  | "separate"
  | "start"
  | "nose"
  | "deploy";

/** The main stage at the moment it was let go, for the flight back. */
export interface Dropped {
  time: number;
  height: number;
  distance: number;
  climb: number;
  along: number;
  tilt: number;
  fuel: number;
}

export interface FlightState {
  /** Seconds since lift-off; below 0 while it counts down. */
  time: number;
  /** Place in the plane of the flight, seen from the middle of Earth, in m. */
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Degrees from straight up towards the east. */
  tilt: number;
  /** Where you steer to. */
  course: number;
  /** 0 to 1. */
  throttle: number;
  isLit: boolean;
  hasLeft: boolean;
  /** When it left the pad, on the same clock. */
  leftAt: number;
  /** Which stage burns. */
  stage: number;
  /** Fuel left in kg per stage, and in the boosters. */
  fuel: number[];
  boosterFuel: number;
  hasBoosters: boolean;
  hasNose: boolean;
  /** Whether the engines of this stage are on, and whether they have been. */
  isBurning: boolean;
  hasBurned: boolean;
  /** Seconds until the engine that was started gives its push. */
  wait: number;
  /** Seconds since the last button. */
  since: number;
  dropped?: Dropped;
  /** The highest load on the hull so far, 0 to 1. */
  worst: number;
  /** The most the crew was pressed into their seats, in g. */
  strongest: number;
  top: number;
  ending?: Ending;
}

export interface Reading {
  /** Above the sea, in m. */
  height: number;
  /** Seen from the ground, and seen from the stars. */
  speed: number;
  orbitSpeed: number;
  climb: number;
  /** Along the ground, in m. */
  distance: number;
  /** Air pressure that pushes on the nose, in Pa. */
  wind: number;
  /** Load on the hull; above 1 it breaks. */
  load: number;
  mass: number;
  thrust: number;
  /** How hard the crew is pressed into their seats. */
  force: number;
  /** The highest and lowest point of its path, above the sea. */
  high: number;
  low: number;
  /** Air pressure around it, 1 at the ground. */
  air: number;
  /** The angle of its path from straight up, seen from the ground. */
  path: number;
}

/** Air is thick at the ground and thins out quickly. */
export function airAt(height: number) {
  if (height > 140_000) return { density: 0, pressure: 0 };
  const scale = height < 11_000 ? 8_500 : 7_100;
  const shift = height < 11_000 ? 0 : 11_000 * (1 / 8_500 - 1 / 7_100);
  const share = Math.exp(-height / scale - shift);
  return { density: 1.225 * share, pressure: share };
}

export function start(design: Design): { rocket: Rocket; state: FlightState } {
  const rocket = buildRocket(design);
  return {
    rocket,
    state: {
      time: -4,
      x: 0,
      y: EARTH,
      vx: HEAD_START,
      vy: 0,
      tilt: 0,
      course: 0,
      throttle: 1,
      isLit: false,
      hasLeft: false,
      leftAt: 0,
      stage: 0,
      fuel: rocket.stages.map(({ fuel }) => fuel),
      boosterFuel: rocket.boosters?.fuel ?? 0,
      hasBoosters: Boolean(rocket.boosters),
      hasNose: rocket.nose > 0,
      isBurning: false,
      hasBurned: false,
      wait: 0,
      since: 0,
      worst: 0,
      strongest: 1,
      top: 0,
    },
  };
}

function massNow(rocket: Rocket, state: FlightState) {
  let mass = rocket.cargo + (state.hasNose ? rocket.nose : 0);
  for (let i = state.stage; i < rocket.stages.length; i++) {
    mass += rocket.stages[i].dry + state.fuel[i];
  }
  if (state.hasBoosters) mass += rocket.boosters!.dry + state.boosterFuel;
  return mass;
}

/** The push of everything that burns now, and how much fuel that takes each second. */
function burn(rocket: Rocket, state: FlightState, air: number) {
  const stage = rocket.stages[state.stage];
  const isOn = state.isLit && state.isBurning && state.wait <= 0;
  const share = isOn && state.fuel[state.stage] > 0 ? state.throttle : 0;
  const main = pushAt(stage, air) * share;
  const solid =
    state.isLit && state.hasBoosters && state.boosterFuel > 0
      ? // A solid booster cannot be turned down. It fades a little towards the end.
        pushAt(rocket.boosters!, air) *
        (0.8 + 0.3 * (state.boosterFuel / rocket.boosters!.fuel))
      : 0;
  return {
    main,
    solid,
    flow: (stage.thrust / (stage.space * GRAVITY)) * share,
    solidFlow: solid
      ? (solid / pushAt(rocket.boosters!, air)) *
        (rocket.boosters!.thrust / (rocket.boosters!.space * GRAVITY))
      : 0,
  };
}

/** The highest and lowest point of the path it would follow without engines. */
export function pathOf(x: number, y: number, vx: number, vy: number) {
  const far = Math.hypot(x, y);
  const energy = (vx * vx + vy * vy) / 2 - PULL / far;
  const swing = x * vy - y * vx;
  const stretch = Math.sqrt(
    Math.max(0, 1 + (2 * energy * swing * swing) / (PULL * PULL)),
  );
  const low = (swing * swing) / PULL / (1 + stretch) - EARTH;
  const high = energy < 0 ? -PULL / energy - (low + EARTH) - EARTH : Infinity;
  return { high, low, stretch };
}

export function read(rocket: Rocket, state: FlightState): Reading {
  const { x, y, vx, vy } = state;
  const far = Math.hypot(x, y);
  const height = far - EARTH;
  const [ux, uy] = [x / far, y / far];
  // East is to the right when you stand at the top of the circle.
  const [ex, ey] = [uy, -ux];
  const turning = (HEAD_START * far) / EARTH;
  const [ax, ay] = [vx - ex * turning, vy - ey * turning];
  const speed = Math.hypot(ax, ay);
  const { density, pressure } = airAt(Math.max(0, height));
  const wind = 0.5 * density * speed * speed;
  const climb = ax * ux + ay * uy;
  const along = ax * ex + ay * ey;
  const path = speed < 1 ? 0 : (Math.atan2(along, climb) * 180) / Math.PI;
  const mass = massNow(rocket, state);
  const { main, solid } = burn(rocket, state, pressure);
  const slip = speed < 20 ? 0 : Math.abs(((path - state.tilt + 540) % 360) - 180);
  const { high, low } = pathOf(x, y, vx, vy);
  return {
    height,
    speed,
    orbitSpeed: Math.hypot(vx, vy),
    climb,
    distance: state.hasLeft
      ? Math.atan2(x, y) * EARTH - HEAD_START * (state.time - state.leftAt)
      : 0,
    wind,
    load: (wind * Math.min(slip, 90)) / LIMIT,
    mass,
    thrust: main + solid,
    force: (main + solid) / mass / GRAVITY,
    high,
    low,
    air: pressure,
    path,
  };
}

const heightOf = ({ x, y }: FlightState) => Math.hypot(x, y) - EARTH;
const isLastStage = (rocket: Rocket, state: FlightState) =>
  state.stage === rocket.stages.length - 1;

/** High and fast enough to stay up, even with the engines off. */
export const isInOrbit = ({ x, y, vx, vy }: FlightState) =>
  pathOf(x, y, vx, vy).low >= ORBIT;

/** What the big button does now. Nothing when there is nothing left to do. */
export function nextAction(rocket: Rocket, state: FlightState): Action | undefined {
  if (state.ending) return undefined;
  if (!state.isLit) return "ignite";
  if (state.time < 0) return undefined;
  if (state.hasBoosters) return "boosters";
  const canOpen = state.hasNose && heightOf(state) > 90_000;
  if (state.isBurning) return canOpen ? "nose" : "cut";
  if (!isLastStage(rocket, state)) return state.hasBurned ? "separate" : "start";
  if (isInOrbit(state)) return state.hasNose ? "nose" : "deploy";
  if (canOpen && state.hasBurned) return "nose";
  return state.fuel[state.stage] > 0 ? "start" : undefined;
}

/** Fuel that may still burn before the engines have to stop, as a share of the tank. */
export function fuelToBurn(rocket: Rocket, state: FlightState) {
  const share = state.fuel[state.stage] / rocket.stages[state.stage].fuel;
  return share - (state.stage ? 0 : rocket.reserve);
}

/** With three stages, the last one gives the last push, as on the flights to the Moon. */
const HAND_OVER = 6_900;
const isFastEnough = (state: FlightState) =>
  state.stage > 0 && Math.hypot(state.vx, state.vy) > HAND_OVER;

/** Whether this is a good moment for the next step. */
export function isDue(rocket: Rocket, state: FlightState): boolean {
  const action = nextAction(rocket, state);
  if (!action) return false;
  if (action === "boosters") return state.boosterFuel <= 0;
  if (action !== "cut") return true;
  if (isLastStage(rocket, state)) return isInOrbit(state);
  return fuelToBurn(rocket, state) < 0.025 || isFastEnough(state);
}

/** Seconds until the next step is due, as far as the fuel decides that. */
export function dueIn(rocket: Rocket, state: FlightState): number | undefined {
  const action = nextAction(rocket, state);
  const air = airAt(Math.max(0, heightOf(state))).pressure;
  const { flow, solidFlow, main } = burn(rocket, state, air);
  if (action === "boosters") return solidFlow ? state.boosterFuel / solidFlow : 0;
  if (action !== "cut" || isLastStage(rocket, state) || !flow) return undefined;
  const left = fuelToBurn(rocket, state) - 0.02;
  const empty = (left * rocket.stages[state.stage].fuel) / flow;
  const toGain = HAND_OVER - Math.hypot(state.vx, state.vy);
  const fast = state.stage ? (toGain * massNow(rocket, state)) / main : Infinity;
  return Math.max(0, Math.min(empty, fast));
}

export function act(rocket: Rocket, state: FlightState, action: Action) {
  if (state.ending || (action !== nextAction(rocket, state) && action !== "nose")) return;
  state.since = 0;
  if (action === "ignite") {
    state.isLit = true;
    state.isBurning = state.hasBurned = true;
  } else if (action === "boosters") {
    state.hasBoosters = false;
    state.boosterFuel = 0;
  } else if (action === "nose" && state.hasNose) {
    // In thick air the wind would tear the cargo apart.
    if (read(rocket, state).wind > 800) state.ending = "cargo";
    state.hasNose = false;
  } else if (action === "cut") {
    state.isBurning = false;
  } else if (action === "separate") {
    if (state.stage === 0) state.dropped = letGo(rocket, state);
    state.stage++;
    state.hasBurned = false;
  } else if (action === "start") {
    state.isBurning = state.hasBurned = true;
    state.wait = 0.6;
  } else if (action === "deploy") {
    state.ending = "orbit";
  }
}

function letGo(rocket: Rocket, state: FlightState): Dropped {
  const { height, distance, climb, speed, path } = read(rocket, state);
  const along = Math.sin((path * Math.PI) / 180) * speed;
  const { time, tilt, fuel } = state;
  return { time, height, distance, climb, along, tilt, fuel: fuel[0] };
}

/** Moves the flight on by a small step. Steps of 0.05 s are fine enough. */
export function step(rocket: Rocket, state: FlightState, seconds: number) {
  if (state.ending || !state.isLit) return;
  state.time += seconds;
  state.since += seconds;
  if (state.time < 0) return;
  const { x, y, vx, vy } = state;
  const far = Math.hypot(x, y);
  const height = far - EARTH;
  const [ux, uy] = [x / far, y / far];
  const [ex, ey] = [uy, -ux];
  const { density, pressure } = airAt(Math.max(0, height));
  const force = burn(rocket, state, pressure);
  const mass = massNow(rocket, state);
  const weight = (mass * PULL) / (far * far);
  const push = force.main + force.solid;

  state.fuel[state.stage] = Math.max(0, state.fuel[state.stage] - force.flow * seconds);
  state.boosterFuel = Math.max(0, state.boosterFuel - force.solidFlow * seconds);
  if (state.wait > 0) state.wait -= seconds;
  if (state.fuel[state.stage] <= 0) state.isBurning = false;

  if (!state.hasLeft) {
    // It stands on the pad, and turns along with Earth, until the engines win.
    if (push <= weight) {
      if (push === 0) state.ending = "short";
      return;
    }
    state.hasLeft = true;
    // The step that follows already carries it along with the ground.
    state.leftAt = state.time - seconds;
  }

  // A tall rocket turns slowly. It stays upright until it is clear of the tower.
  const wish = height < 120 ? 0 : state.course;
  const most = (height < 60_000 ? 3 : 5) * seconds;
  state.tilt += Math.max(-most, Math.min(most, wish - state.tilt));

  const angle = (state.tilt * Math.PI) / 180;
  const [nx, ny] = [
    ux * Math.cos(angle) + ex * Math.sin(angle),
    uy * Math.cos(angle) + ey * Math.sin(angle),
  ];
  const turning = (HEAD_START * far) / EARTH;
  const [ax, ay] = [vx - ex * turning, vy - ey * turning];
  const speed = Math.hypot(ax, ay);
  const drag =
    0.5 * density * speed * rocket.area * (state.hasBoosters ? 1.6 : 1) * shape(speed);
  const down = PULL / (far * far * far);
  state.vx += ((nx * push - ax * drag) / mass - x * down) * seconds;
  state.vy += ((ny * push - ay * drag) / mass - y * down) * seconds;
  state.x += state.vx * seconds;
  state.y += state.vy * seconds;

  const now = read(rocket, state);
  state.top = Math.max(state.top, now.height);
  state.worst = Math.max(state.worst, now.load);
  state.strongest = Math.max(state.strongest, now.force);
  const isFalling = now.climb < 0 && state.top - now.height > 1_000;
  if (now.load > 1 && now.height > 200) state.ending = isFalling ? "crash" : "broken";
  else if (now.height < 0) state.ending = "crash";
}

/** Drag is worst around the speed of sound. */
function shape(speed: number) {
  const mach = speed / 310;
  if (mach < 0.8) return 0.3;
  if (mach < 1.2) return 0.3 + ((mach - 0.8) / 0.4) * 0.25;
  return Math.max(0.2, 0.55 - (mach - 1.2) * 0.1);
}

/** No engine can change its path any more. */
export function isSpent(rocket: Rocket, state: FlightState) {
  return (
    state.hasLeft &&
    state.boosterFuel <= 0 &&
    state.stage === rocket.stages.length - 1 &&
    state.fuel[state.stage] <= 0 &&
    !isInOrbit(state)
  );
}

/**
 * The course our computer would steer: first straight up, then slowly over, and in thin air
 * just steep enough to arrive at the right height when it has the right speed.
 */
export function advise(rocket: Rocket, state: FlightState): number {
  const now = read(rocket, state);
  if (now.height < 600 || now.speed < 70) return 0;
  if (now.height < 55_000 && now.wind > 400) {
    // Fall over with the wind: never further from the path than the hull can take.
    const wish = 88 * Math.min(1, (now.height / 78_000) ** 0.56);
    const slack = Math.min(25, (0.4 * LIMIT) / Math.max(now.wind, 1));
    return Math.max(now.path - slack, Math.min(now.path + Math.min(slack, 6), wish));
  }
  const far = EARTH + now.height;
  const around = Math.sqrt(PULL / (EARTH + TARGET));
  const angular = now.orbitSpeed ** 2 - now.climb ** 2;
  const along = Math.sqrt(Math.max(0, angular));
  const stages = rocket.stages.slice(state.stage);
  const left = Math.max(50, around - along);
  // How long it takes to gain the speed that is still missing.
  let mass = now.mass;
  let toGain = left;
  let time = 0;
  for (const [i, stage] of stages.entries()) {
    const gas = stage.space * GRAVITY;
    const fuel = state.fuel[state.stage + i];
    const gain = gas * Math.log(mass / (mass - fuel));
    const flow = stage.thrust / gas;
    if (gain >= toGain || i === stages.length - 1) {
      time += (mass * (1 - Math.exp(-toGain / gas))) / flow;
      break;
    }
    toGain -= gain;
    time += fuel / flow + 2.5;
    mass -= fuel + stage.dry;
  }
  time = Math.max(20, time);
  const rise = (6 * (TARGET - now.height)) / time ** 2 - (4 * now.climb) / time;
  const sink = PULL / far ** 2 - angular / far;
  const power = Math.max(
    1,
    now.thrust > 0 ? now.thrust / now.mass : rocket.stages[state.stage].thrust / now.mass,
  );
  const up = Math.max(-0.35, Math.min(0.82, (rise + sink) / power));
  return 90 - (Math.asin(up) * 180) / Math.PI;
}

/** Less push where the air presses hardest, and when the crew would become too heavy. */
export function advisePush(rocket: Rocket, state: FlightState): number {
  const { wind, force } = read(rocket, state);
  const windy = wind > 30_000 ? 1 - (wind - 30_000) / 25_000 : 1;
  const heavy = force > 4 ? state.throttle * (4 / force) : 1;
  return Math.max(0.4, Math.min(1, windy, heavy));
}

/** What the computer does with the buttons. */
export function adviseAction(rocket: Rocket, state: FlightState): Action | undefined {
  const action = nextAction(rocket, state);
  if (!action || !isDue(rocket, state)) return undefined;
  // It takes a moment between two steps, as a real rocket does.
  if (action === "separate" || action === "start") {
    return state.since > 1.2 ? action : undefined;
  }
  if (action === "deploy") return state.since > 4 ? action : undefined;
  if (action === "cut" && !isLastStage(rocket, state)) {
    const isTime = fuelToBurn(rocket, state) < 0.004 || isFastEnough(state);
    return isTime ? action : undefined;
  }
  return action;
}

/** Flies the whole trip with the computer at the wheel. Used to say what a rocket can do. */
export function rehearse(design: Design, most = 1_500): FlightState {
  const { rocket, state } = start(design);
  while (!state.ending && state.time < most) {
    const action = adviseAction(rocket, state);
    if (action) act(rocket, state, action);
    state.course = advise(rocket, state);
    state.throttle = advisePush(rocket, state);
    step(rocket, state, 0.1);
    if (isSpent(rocket, state)) {
      state.ending = "short";
      const { high } = pathOf(state.x, state.y, state.vx, state.vy);
      state.top = Math.max(state.top, high);
    }
  }
  return state;
}

/** What to say about a design before it flies. */
export type Verdict =
  | "orbit"
  /** It does not even leave the pad. */
  | "heavy"
  /** The main stage cannot carry the rest once the boosters are gone. */
  | "weak"
  /** Too little fuel for the speed it needs. */
  | "fuel"
  | "slow";

export function judge(design: Design): { verdict: Verdict; flight: FlightState } {
  const flight = rehearse(design);
  const rocket = buildRocket(design);
  const alone = { ...rocket, boosters: undefined };
  const verdict =
    flight.ending === "orbit"
      ? "orbit"
      : liftOf(rocket) < 1.02
        ? "heavy"
        : speedOf(rocket) < 9_600
          ? "fuel"
          : rocket.boosters && liftOf(alone) < 1.1
            ? "weak"
            : "slow";
  return { verdict, flight };
}
