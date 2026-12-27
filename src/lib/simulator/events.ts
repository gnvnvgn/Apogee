import {
  type Action,
  type FlightState,
  fuelToBurn,
  isInOrbit,
  type Reading,
} from "./flight";
import { type LandingAction, landingSteps } from "./landing";
import type { MoonAction } from "./moon";
import type { CargoId, Rocket } from "./parts";

export type StepId =
  | "liftoff"
  | "sound"
  | "max-q"
  | "boosters"
  | "space"
  | "nose"
  | "deploy"
  | `${"cut" | "separate" | "start"}-${number}`
  | LandingAction
  | MoonAction
  | "touchdown";

/** Something that happens on the way, by the name that launch teams use. */
export interface Step {
  id: StepId;
  name: string;
  /** The short form you hear on the radio. */
  code?: string;
}

export interface Moment extends Step {
  /** Seconds since lift-off. */
  time: number;
  /** What it means, in one line. */
  note: string;
}

const engineNames = ["Main engine", "Second engine", "Third engine"];
const cutCodes = ["MECO", "SECO", "TECO"];
const separations = ["Stage separation", "Second stage separation"];

export const cutStep = (stage: number): Step => ({
  id: `cut-${stage}`,
  name: `${engineNames[stage]} cut-off`,
  code: cutCodes[stage],
});
const separateStep = (stage: number): Step => ({
  id: `separate-${stage}`,
  name: separations[stage],
});
const startStep = (stage: number): Step => ({
  id: `start-${stage}`,
  name: `${engineNames[stage]} start`,
  code: stage === 1 ? "SES-1" : undefined,
});
const deployStep = (cargo: CargoId): Step =>
  cargo === "moonship"
    ? { id: "deploy", name: "Leave Earth's orbit", code: "TLI" }
    : {
        id: "deploy",
        name: cargo === "capsule" ? "Spacecraft separation" : "Payload deployment",
      };
const boosters: Step = { id: "boosters", name: "Booster separation" };
const nose: Step = { id: "nose", name: "Fairing separation" };

/** Everything that has to happen between the pad and orbit, in the usual order. */
export function planOf(rocket: Rocket, cargo: CargoId): Step[] {
  const plan: Step[] = [
    { id: "liftoff", name: "Lift-off" },
    { id: "max-q", name: "Strongest wind", code: "Max Q" },
  ];
  if (rocket.boosters) plan.push(boosters);
  rocket.stages.forEach((_, i) => {
    if (i) plan.push(startStep(i));
    if (i === 1 && rocket.nose) plan.push(nose);
    plan.push(cutStep(i));
    if (i < rocket.stages.length - 1) plan.push(separateStep(i));
  });
  return [...plan, deployStep(cargo)];
}

/** What the big button does, by its real name. */
export function nameOf(
  action: Action,
  state: FlightState,
  cargo: CargoId,
): Omit<Step, "id"> {
  switch (action) {
    case "ignite":
      return { name: "Start the main engines", code: "Ignition" };
    case "boosters":
      return boosters;
    case "nose":
      return nose;
    case "cut":
      return cutStep(state.stage);
    case "separate":
      return separateStep(state.stage);
    case "start":
      return state.hasBurned ? { name: "Engine restart" } : startStep(state.stage);
    default:
      return deployStep(cargo);
  }
}

/** What the log has to remember between two looks. */
export interface Watch {
  moments: Moment[];
  strongestWind: number;
  isPastWind: boolean;
  wasBurning: boolean;
}

export const startWatch = (): Watch => ({
  moments: [],
  strongestWind: 0,
  isPastWind: false,
  wasBurning: false,
});

const percent = (share: number) => `${Math.max(1, Math.round(share * 100))}%`;

function cutNote(rocket: Rocket, state: FlightState) {
  if (state.stage === rocket.stages.length - 1) {
    return "Fast enough. From here you fall around Earth without engines.";
  }
  if (state.fuel[state.stage] <= 0) return "The tank ran dry and the engines stopped.";
  const left = fuelToBurn(rocket, state);
  if (left > 0.05) return `${percent(left)} of the fuel stays behind, unused.`;
  return rocket.reserve
    ? "Right on time, with fuel left to land the booster."
    : "Right on time: the tank was almost empty.";
}

/** Writes down each milestone of the flight, once. */
export function watchFlight(
  watch: Watch,
  rocket: Rocket,
  state: FlightState,
  now: Reading,
  cargo: CargoId,
) {
  const { moments } = watch;
  const note = (step: Step, text: string) => {
    if (!moments.some(({ id }) => id === step.id)) {
      moments.push({ ...step, time: state.time, note: text });
    }
  };
  if (!state.hasLeft) return;
  note(
    { id: "liftoff", name: "Lift-off" },
    "The engines push harder than the rocket weighs.",
  );
  // 340 m/s is the speed of sound at the ground. Higher up it is a little lower.
  if (now.speed > 340 && now.height > 1_000) {
    note({ id: "sound", name: "Faster than sound" }, "You now outrun your own noise.");
  }
  if (now.wind > watch.strongestWind) watch.strongestWind = now.wind;
  else if (
    !watch.isPastWind &&
    now.wind < watch.strongestWind * 0.93 &&
    now.speed > 250
  ) {
    watch.isPastWind = true;
    note(
      { id: "max-q", name: "Passed max Q" },
      "The air pushed hardest here. From now on it gets thinner.",
    );
  }
  if (rocket.boosters && !state.hasBoosters) {
    note(boosters, "The empty boosters fall away. The rest is much lighter.");
  }
  if (rocket.nose && !state.hasNose && !state.ending) {
    note(nose, "No air left to protect against, so the nose cone can go.");
  }
  for (let i = 0; i < state.stage; i++) {
    // A tank that runs dry stops the engines without anyone pressing a button.
    note(separateStep(i), "The empty stage is gone. The next one takes over.");
  }
  if (watch.wasBurning && !state.isBurning && !state.ending) {
    const isLast = state.stage === rocket.stages.length - 1;
    if (!isLast || isInOrbit(state)) note(cutStep(state.stage), cutNote(rocket, state));
  }
  if (state.stage && state.isBurning) {
    note(startStep(state.stage), "One engine with a wide bell, made for empty space.");
  }
  if (now.height >= 100_000) {
    note(
      { id: "space", name: "You are in space" },
      "Above 100 km there is hardly any air.",
    );
  }
  if (state.ending === "orbit") {
    note(
      deployStep(cargo),
      cargo === "moonship"
        ? "One more burn, and you are on your way to the Moon."
        : "It floats free, in an orbit of its own.",
    );
  }
  watch.wasBurning = state.isBurning;
}

const landingNames: Record<LandingAction, [name: string, note: string]> = {
  flip: ["Flip manoeuvre", "Small gas jets turn it around, engines first."],
  fins: ["Grid fins out", "Four fins like waffle irons, to steer with in the air."],
  entry: ["Entry burn", "Three engines brake before the air gets thick and hot."],
  "entry-off": ["Entry burn shutdown", "Slow enough. The air does the braking now."],
  landing: ["Landing burn", "One engine takes away the last speed."],
  legs: ["Landing legs out", "Four legs fold down, just in time."],
};

export const landingPlan: readonly Step[] = [
  ...landingSteps.map((id) => ({ id, name: landingNames[id][0] })),
  { id: "touchdown", name: "Touchdown" },
];

export const landingMoment = (id: LandingAction, time: number): Moment => ({
  id,
  time,
  name: landingNames[id][0],
  note: landingNames[id][1],
});
