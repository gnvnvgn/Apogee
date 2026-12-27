import type { FlightState } from "./flight";
import { type Design, massOf, type Rocket } from "./parts";

export interface Trip {
  design: Design;
  rocket: Rocket;
  state: FlightState;
  /** Whether the computer steered for even a moment. */
  hadHelp: boolean;
}

export interface Mission {
  id: string;
  name: string;
  goal: string;
  hint: string;
  isDone: (trip: Trip) => boolean;
}

const inOrbit = ({ state }: Trip) => state.ending === "orbit";
/** The share of fuel left in the stage that finished the job. */
export const fuelLeft = ({ rocket, state }: Pick<Trip, "rocket" | "state">) =>
  state.fuel[state.stage] / rocket.stages[state.stage].fuel;

/** From easy to hard. Each one teaches something about real rockets. */
export const missions: readonly Mission[] = [
  {
    id: "space",
    name: "Touch space",
    goal: "Reach a height of 100 km.",
    hint: "Straight up will do. You do not have to stay there.",
    isDone: ({ state }) => state.top >= 100_000,
  },
  {
    id: "orbit",
    name: "Stay up",
    goal: "Bring any cargo into orbit.",
    hint: "Follow the orange mark. Going sideways fast is what keeps you up.",
    isDone: inOrbit,
  },
  {
    id: "hands",
    name: "Hands on",
    goal: "Reach orbit without help from the computer.",
    hint: "Lean over slowly from about 1 km, and be almost flat at 100 km.",
    isDone: (trip) => inOrbit(trip) && !trip.hadHelp,
  },
  {
    id: "small",
    name: "Small but fast",
    goal: "Reach orbit with a rocket of less than 20 tons.",
    hint: "A slim rocket can carry the small satellites, and little more.",
    isDone: (trip) => inOrbit(trip) && massOf(trip.rocket) < 20_000,
  },
  {
    id: "clean",
    name: "No boosters",
    goal: "Bring the crew into orbit without boosters.",
    hint: "The main engines must lift everything. Watch the push on the right.",
    isDone: (trip) =>
      inOrbit(trip) && trip.design.cargo === "capsule" && !trip.design.boosters,
  },
  {
    id: "back",
    name: "Bring it back",
    goal: "Land the main stage on the ship at sea.",
    hint: "Take Falcon 9. After the flight you can steer its main stage down.",
    isDone: () => false,
  },
  {
    id: "gentle",
    name: "A gentle ride",
    goal: "Bring the crew into orbit and never go above 3.5 g.",
    hint: "A stage pushes harder as it gets lighter. Turn the engine power down in time.",
    isDone: (trip) =>
      inOrbit(trip) && trip.design.cargo === "capsule" && trip.state.strongest <= 3.5,
  },
  {
    id: "spare",
    name: "Fuel to spare",
    goal: "Reach orbit with a quarter left in the tank you fly on.",
    hint: "Do not climb too steeply, and drop empty parts at once.",
    isDone: (trip) => inOrbit(trip) && fuelLeft(trip) >= 0.25,
  },
  {
    id: "moon",
    name: "Moon class",
    goal: "Bring the Moon ship of 45 tons into orbit.",
    hint: "That takes a wide rocket with boosters, or a giant.",
    isDone: (trip) => inOrbit(trip) && trip.design.cargo === "moonship",
  },
  {
    id: "walk",
    name: "Moonwalker",
    goal: "Land on the Moon and step outside.",
    hint: "Take Saturn V. From orbit you fly on to the Moon.",
    isDone: () => false,
  },
];

/** The best results so far. They stay in this browser. */
export interface Log {
  done: string[];
  flights: number;
  orbits: number;
  /** In metres. */
  highest: number;
  /** The lightest rocket that made it to orbit, in kg. */
  lightest?: number;
}

export const emptyLog: Log = { done: [], flights: 0, orbits: 0, highest: 0 };

/** The log after one more flight, and which missions that flight completed. */
export function record(log: Log, trip: Trip): { log: Log; fresh: Mission[] } {
  const fresh = missions.filter(
    (mission) => !log.done.includes(mission.id) && mission.isDone(trip),
  );
  const made = inOrbit(trip);
  const mass = massOf(trip.rocket);
  return {
    fresh,
    log: {
      done: [...log.done, ...fresh.map(({ id }) => id)],
      flights: log.flights + 1,
      orbits: log.orbits + (made ? 1 : 0),
      highest: Math.max(log.highest, trip.state.top),
      lightest: made ? Math.min(log.lightest ?? Infinity, mass) : log.lightest,
    },
  };
}

/** The log after the main stage landed, or after a walk on the Moon. */
export function recordLanding(
  log: Log,
  which: "back" | "walk" = "back",
): { log: Log; fresh: Mission[] } {
  const fresh = missions.filter(({ id }) => id === which && !log.done.includes(id));
  return { fresh, log: { ...log, done: [...log.done, ...fresh.map(({ id }) => id)] } };
}

/** Reads a log from an earlier visit. Anything odd in it is left out. */
export function parseLog(text: string | null): Log {
  try {
    const data = JSON.parse(text ?? "") as Partial<Log> | null;
    const number = (value: unknown) =>
      typeof value === "number" && Number.isFinite(value) && value > 0 ? value : 0;
    const known = missions.map(({ id }) => id);
    return {
      done: Array.isArray(data?.done)
        ? known.filter((id) => data.done!.includes(id))
        : [],
      flights: number(data?.flights),
      orbits: number(data?.orbits),
      highest: number(data?.highest),
      lightest: number(data?.lightest) || undefined,
    };
  } catch {
    return emptyLog;
  }
}
