/**
 * The parts of the rocket you build yourself. They are parts of a game: we chose their figures,
 * close to those of real rockets but rounded. The page says so.
 */
export type Fuel = "kerosene" | "methane" | "hydrogen";
export type Size = "small" | "medium" | "large";
export type Width = "slim" | "standard" | "wide" | "giant";
export type CargoId = "cubes" | "satellite" | "telescope" | "capsule" | "moonship";
export type Paint = "white" | "orange" | "steel" | "black";
/** Details that only change how it looks, so that you recognise a real rocket. */
export type Trim = "falcon" | "saturn";

export interface Design {
  width: Width;
  cargo: CargoId;
  /** A small stage on top of the others. */
  extra: boolean;
  upper: { fuel: Fuel; tank: Size };
  main: { fuel: Fuel; tank: Size; engines: number };
  boosters: 0 | 2 | 4;
  paint: Paint;
  trim?: Trim;
}

/** What a cubic metre of fuel and oxygen weighs together, and how well it burns. */
const fuels: Record<
  Fuel,
  { density: number; sea: number; space: number; push: number; upperPush: number }
> = {
  kerosene: { density: 1030, sea: 283, space: 312, push: 930, upperPush: 950 },
  methane: { density: 830, sea: 320, space: 350, push: 1000, upperPush: 620 },
  hydrogen: { density: 360, sea: 365, space: 450, push: 980, upperPush: 280 },
};
/** How far the gas can spread in the wide bell of an engine made for space. */
const upperImpulse: Record<Fuel, number> = { kerosene: 345, methane: 370, hydrogen: 455 };

/** `wide` is the room it needs across, in metres. */
export const cargos: Record<
  CargoId,
  { mass: number; hasNose: boolean; tall: number; wide: number }
> = {
  cubes: { mass: 200, hasNose: true, tall: 2.6, wide: 1.25 },
  satellite: { mass: 1_500, hasNose: true, tall: 9, wide: 4.6 },
  telescope: { mass: 6_000, hasNose: true, tall: 13, wide: 4.6 },
  capsule: { mass: 11_000, hasNose: false, tall: 8, wide: 3.7 },
  moonship: { mass: 45_000, hasNose: false, tall: 25, wide: 3.9 },
};

/**
 * How wide the rocket is in metres. A wider one is also longer, and gets larger engines and
 * boosters to go with it: `long` and `side` stretch the stages and the boosters.
 */
export const widths: Record<Width, { wide: number; long: number; side: number }> = {
  slim: { wide: 1.2, long: 0.324, side: 0.324 },
  standard: { wide: 3.7, long: 1, side: 1 },
  wide: { wide: 5.4, long: 1, side: 1.45 },
  giant: { wide: 10, long: 1.4, side: 1.5 },
};
const NORMAL = widths.standard.wide;

const mainTank: Record<Size, number> = { small: 18, medium: 28, large: 40 };
const upperTank: Record<Size, number> = { small: 5, medium: 9, large: 14 };

/** The measures of a design in metres, for whoever draws it. */
export function shapeOf(design: Design) {
  const { wide, long, side } = widths[design.width];
  const cargo = cargos[design.cargo];
  const half = wide / 2;
  const nose = Math.max(cargo.wide / 2, half * 0.8);
  /** The cargo or its nose cone, whichever you see. */
  const top = cargo.hasNose ? nose : cargo.wide / 2;
  const isGiant = design.width === "giant";
  const third = isGiant ? 3.3 : Math.min(half, top) * 0.87;
  const next = design.extra && !cargo.hasNose ? third : top;
  return {
    half,
    /** How much larger than the standard one, across and along. */
    scale: wide / NORMAL,
    long,
    nose,
    third,
    thirdTall: 2.6 * long * (isGiant ? 3 : 1),
    /** A cone that leads from a wide rocket to something slimmer. */
    neck: Math.max(0, half - next) * 1.5,
    cargoTall: cargo.hasNose ? Math.max(cargo.tall, nose * 3.4) : cargo.tall,
    booster: { tall: 17 * side, wide: (2.3 * wide) / NORMAL },
  };
}

export interface Stage {
  name: "main" | "upper" | "extra";
  /** Without fuel, in kg. */
  dry: number;
  fuel: number;
  /** In space, in newton. */
  thrust: number;
  /** How well the fuel is used, in seconds, at sea level and in space. */
  sea: number;
  space: number;
  tall: number;
  engines: number;
}

export interface Rocket {
  /** From the bottom up. The lowest one burns first. */
  stages: Stage[];
  boosters?: {
    count: number;
    dry: number;
    fuel: number;
    thrust: number;
    sea: number;
    space: number;
  };
  cargo: number;
  nose: number;
  tall: number;
  /** How much air it meets head-on, in square metres. */
  area: number;
  /** The share of the main fuel that has to stay in the tank to land the main stage. */
  reserve: number;
}

/** Enough to brake twice on the way down. */
export const RESERVE = 0.072;

/** Legs and fins only fit the normal width, which is that of a Falcon 9. */
export const canLand = ({ trim, width }: Design) =>
  trim === "falcon" && width === "standard";

/** The rocket that belongs to the choices, from the bottom up. */
export function buildRocket(design: Design): Rocket {
  const { main, upper, extra, cargo, boosters } = design;
  const { half, scale, long, nose, thirdTall, neck, cargoTall } = shapeOf(design);
  const { side } = widths[design.width];
  const isGiant = design.width === "giant";
  const real = realOf(design);
  /** How much more fits in it, and how much harder its engines push. */
  const much = scale ** 2 * long;
  const room = (tall: number) => Math.PI * half ** 2 * tall * long * 0.9;
  const below = fuels[main.fuel];
  const mainRoom = room(mainTank[main.tank]);
  const upperRoom = room(upperTank[upper.tank]);
  const stages: Stage[] = [
    {
      name: "main",
      dry: (4_000 + main.engines * 620) * much + mainRoom * 42,
      fuel: mainRoom * below.density,
      thrust: main.engines * below.push * 1000 * much,
      sea: below.sea,
      space: below.space,
      tall: (mainTank[main.tank] + 4) * long,
      engines: main.engines,
    },
    {
      name: "upper",
      dry: 1_300 * much + upperRoom * 36,
      fuel: upperRoom * fuels[upper.fuel].density,
      // A giant has five engines here, like the Saturn V, that push harder together.
      thrust: fuels[upper.fuel].upperPush * 1000 * much * (isGiant ? 1.9 : 1),
      sea: 100,
      space: upperImpulse[upper.fuel],
      tall: (upperTank[upper.tank] + 2.5) * long + neck,
      engines: isGiant ? 5 : 1,
    },
  ];
  if (extra) {
    stages.push({
      name: "extra",
      dry: 700 * much,
      fuel: 5_000 * much,
      thrust: 90_000 * much,
      sea: 100,
      space: 335,
      tall: thirdTall,
      engines: 1,
    });
  }
  const { mass, hasNose } = cargos[cargo];
  const each = boosters * scale ** 2 * side;
  return {
    stages,
    boosters: boosters
      ? {
          count: boosters,
          dry: each * 5_500,
          fuel: each * 48_000,
          thrust: each * 1_950_000,
          sea: 245,
          space: 275,
        }
      : undefined,
    cargo: mass,
    nose: hasNose ? 1_900 * (nose / 2.3) ** 2 : 0,
    tall:
      (real && cargo === copies[real].design.cargo && copies[real].tall) ||
      stages.reduce((sum, stage) => sum + stage.tall, 0) + cargoTall,
    area: 13 * scale ** 2,
    reserve: canLand(design) ? RESERVE : 0,
  };
}

const GRAVITY = 9.80665;

/** The push at some air pressure, from 0 (space) to 1 (sea level). */
export const pushAt = (
  { thrust, sea, space }: { thrust: number; sea: number; space: number },
  air: number,
) => thrust * (1 - (1 - sea / space) * air);

export function massOf({ stages, boosters, cargo, nose }: Rocket) {
  const parts = [...stages, ...(boosters ? [boosters] : [])];
  return parts.reduce((sum, { dry, fuel }) => sum + dry + fuel, cargo + nose);
}

/** How many times its own weight the rocket pushes at lift-off. Below 1 it stays put. */
export function liftOf(rocket: Rocket) {
  const { stages, boosters } = rocket;
  const push = pushAt(stages[0], 1) + (boosters ? pushAt(boosters, 1) : 0);
  return push / (massOf(rocket) * GRAVITY);
}

/** The speed all fuel together can give in empty space, in m/s: the rocket equation. */
export function speedOf(rocket: Rocket) {
  const { stages, boosters } = rocket;
  let mass = massOf(rocket);
  let speed = 0;
  let mainFuel = stages[0].fuel;
  if (boosters) {
    // The boosters and the main stage burn together, until the boosters are empty.
    const flowBoosters = boosters.thrust / (boosters.space * GRAVITY);
    const flowMain = stages[0].thrust / (stages[0].space * GRAVITY);
    const time = boosters.fuel / flowBoosters;
    const spent = Math.min(mainFuel, flowMain * time);
    const pace = (boosters.thrust + stages[0].thrust) / (flowBoosters + flowMain);
    speed += pace * Math.log(mass / (mass - boosters.fuel - spent));
    mass -= boosters.fuel + spent + boosters.dry;
    mainFuel -= spent;
  }
  stages.forEach(({ dry, fuel, space }, i) => {
    const burnt = i ? fuel : mainFuel;
    speed += space * GRAVITY * Math.log(mass / (mass - burnt));
    mass -= burnt + dry;
  });
  return speed;
}

export const presets: Record<"light" | "allround" | "heavy", Design> = {
  light: {
    width: "standard",
    cargo: "satellite",
    extra: false,
    upper: { fuel: "kerosene", tank: "small" },
    main: { fuel: "kerosene", tank: "small", engines: 5 },
    boosters: 0,
    paint: "steel",
  },
  allround: {
    width: "standard",
    cargo: "telescope",
    extra: false,
    upper: { fuel: "kerosene", tank: "medium" },
    main: { fuel: "methane", tank: "large", engines: 7 },
    boosters: 0,
    paint: "white",
  },
  heavy: {
    width: "standard",
    cargo: "capsule",
    extra: false,
    upper: { fuel: "hydrogen", tank: "large" },
    main: { fuel: "hydrogen", tank: "large", engines: 3 },
    boosters: 4,
    paint: "orange",
  },
};

/** The real rocket a design is a copy of. Only the cargo may differ. */
export function realOf(design: Design): RealId | undefined {
  const bare = (one: Design) =>
    JSON.stringify([
      ...[one.width, one.extra, one.boosters, one.paint, one.trim],
      ...[one.upper.fuel, one.upper.tank],
      ...[one.main.fuel, one.main.tank, one.main.engines],
    ]);
  const own = bare(design);
  return (Object.keys(copies) as RealId[]).find((id) => bare(copies[id].design) === own);
}

export type RealId = "electron" | "falcon-9" | "ariane-5" | "saturn-v";

/**
 * Real rockets, copied with the parts of this game. The fuel, the number of engines and the
 * order of the stages are those of the real one; the figures stay those of our parts.
 */
export const copies: Record<
  RealId,
  {
    design: Design;
    note: string;
    tall: number;
    /** It can bring a lander to the Moon. */
    toMoon?: boolean;
  }
> = {
  electron: {
    tall: 18,
    note: "Small, with nine little engines below.",
    design: {
      width: "slim",
      cargo: "cubes",
      extra: false,
      upper: { fuel: "kerosene", tank: "medium" },
      main: { fuel: "kerosene", tank: "large", engines: 9 },
      boosters: 0,
      paint: "black",
    },
  },
  "falcon-9": {
    tall: 70,
    note: "Nine engines below, one on top. Fins and legs for the way back.",
    design: {
      width: "standard",
      cargo: "telescope",
      extra: false,
      upper: { fuel: "kerosene", tank: "medium" },
      main: { fuel: "kerosene", tank: "large", engines: 9 },
      boosters: 0,
      paint: "white",
      trim: "falcon",
    },
  },
  "ariane-5": {
    tall: 52.5,
    note: "One hydrogen engine, with two big boosters to get it going.",
    design: {
      width: "wide",
      cargo: "telescope",
      extra: false,
      upper: { fuel: "hydrogen", tank: "small" },
      main: { fuel: "hydrogen", tank: "medium", engines: 1 },
      boosters: 2,
      paint: "white",
    },
  },
  "saturn-v": {
    toMoon: true,
    tall: 111,
    note: "Three stages and five giant engines, for the way to the Moon.",
    design: {
      width: "giant",
      cargo: "moonship",
      extra: true,
      upper: { fuel: "hydrogen", tank: "large" },
      main: { fuel: "kerosene", tank: "medium", engines: 5 },
      boosters: 0,
      paint: "white",
      trim: "saturn",
    },
  },
};
