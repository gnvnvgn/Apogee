/**
 * The path of a launch around Earth, at its real scale. One unit is the radius of Earth.
 * Our source only names the kind of orbit, so the height is a typical one and the direction
 * is our own estimate. The page says so.
 */
export type Vec = readonly [x: number, y: number, z: number];

export const EARTH_RADIUS = 6371;
const RADIANS = Math.PI / 180;
/** Minutes for one round just above the ground: 2π √(r³ / μ). */
const LAP = (2 * Math.PI * Math.sqrt(EARTH_RADIUS ** 3 / 398_600.4418)) / 60;

interface Kind {
  /** Height of the lowest and the highest point in km. */
  low: number;
  high?: number;
  /** Tilt compared with the equator in degrees. Without it, one that suits the launch site. */
  tilt?: number;
  /** What the path ends at, for flights that leave Earth, and how far that is in km. */
  goal?: { name: "Moon" | "L2"; away: number };
  /** Why we draw it at this height. */
  because: string;
}

const kinds: Record<string, Kind | undefined> = {
  "Low Earth Orbit": { low: 400, because: "about as high as the Space Station" },
  "Sun-Synchronous Orbit": {
    low: 700,
    tilt: 98,
    because: "in the middle of the usual 600 to 800 km",
  },
  "Polar Orbit": { low: 600, tilt: 90, because: "in the middle of the usual heights" },
  "Medium Earth Orbit": { low: 20_200, tilt: 55, because: "as high as GPS satellites" },
  "Geostationary Transfer Orbit": {
    low: 250,
    high: 35_786,
    because: "from close to Earth up to the height of geostationary satellites",
  },
  "Geostationary Orbit": { low: 35_786, tilt: 0, because: "its exact height" },
  "Geosynchronous Orbit": { low: 35_786, tilt: 0, because: "its usual height" },
  "Lunar Orbit": {
    low: 200,
    goal: { name: "Moon", away: 384_400 },
    because: "first around Earth, then away",
  },
  "Sun-Earth L2": {
    low: 200,
    goal: { name: "L2", away: 1_500_000 },
    because: "first around Earth, then away",
  },
};

export const hasPath = (orbit: string) => Boolean(kinds[orbit]);

const sum = (a: Vec, k: number, b: Vec, m: number): Vec => [
  a[0] * k + b[0] * m,
  a[1] * k + b[1] * m,
  a[2] * k + b[2] * m,
];
const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec, b: Vec): Vec => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const unit = (a: Vec) => sum(a, 1 / Math.hypot(...a), a, 0);

/** A place on the ground, as the planet model has it: up is north, x is 0° east. */
export function onGround(longitude: number, latitude: number): Vec {
  const [lon, lat] = [longitude * RADIANS, latitude * RADIANS];
  return [Math.cos(lat) * Math.cos(lon), Math.sin(lat), -Math.cos(lat) * Math.sin(lon)];
}

export interface OrbitPath {
  /** From the launch site to the orbit. */
  climb: Vec[];
  /** Once around, or the way to the goal. */
  way: Vec[];
  /** Around and around, or gone. Every step on the way takes the same time. */
  isRound: boolean;
  /** The middle of everything, and how far it reaches from there. */
  middle: Vec;
  reach: number;
  /** Straight up from the plane of the orbit. */
  normal: Vec;
  minutes?: number;
  low: number;
  high: number;
  tilt: number;
  because: string;
  goal?: { name: "Moon" | "L2"; away: number; at: Vec };
}

const STEPS = 240;

export function makeOrbit(
  orbit: string,
  site: { longitude: number; latitude: number },
): OrbitPath | undefined {
  const kind = kinds[orbit];
  if (!kind) return;
  const { low, high = low, goal, because } = kind;
  const { longitude, latitude } = site;
  const start = onGround(longitude, latitude);
  const steep = Math.abs(latitude);
  // Without help, a rocket cannot reach an orbit with less tilt than its launch site.
  const least = high > low || goal ? steep : Math.max(steep + 2, 43);
  const isLevel = kind.tilt === 0;
  const tilt = isLevel ? 0 : Math.min(Math.max(kind.tilt ?? least, steep), 180 - steep);

  // The first direction of flight. Over the poles that is mostly south, over the sea.
  const bySin = Math.cos(tilt * RADIANS) / Math.cos(latitude * RADIANS);
  const lean = Math.asin(Math.min(Math.max(bySin, -1), 1));
  // From California every rocket flies south.
  const isWest = longitude > -125 && longitude < -115;
  const isNorth = !isWest && (steep < 10 || latitude > 55 || (tilt < 80 && latitude > 0));
  const lon = longitude * RADIANS;
  const east: Vec = [-Math.sin(lon), 0, -Math.cos(lon)];
  const north = cross(start, east);
  const ahead = isLevel
    ? east
    : unit(sum(east, Math.sin(lean), north, Math.cos(lean) * (isNorth ? 1 : -1)));
  const from = isLevel ? onGround(longitude, 0) : start;
  const at = (angle: number, radius: number) =>
    sum(from, Math.cos(angle) * radius, ahead, Math.sin(angle) * radius);

  const [near, far] = [1 + low / EARTH_RADIUS, 1 + high / EARTH_RADIUS];
  // Low orbits begin about 2,000 km on. To a high one it is half a round further up.
  const long = low < 2000 ? 19 * RADIANS : Math.PI;
  const climb = Array.from({ length: 81 }, (_, i): Vec => {
    const share = i / 80;
    const angle = share * long;
    const radius =
      low < 2000
        ? 1 + (near - 1) * Math.sin((share * Math.PI) / 2) ** 0.8
        : 2 / (1 + 1 / near + (1 - 1 / near) * Math.cos(angle));
    if (!isLevel) return at(angle, radius);
    // Towards the equator while it climbs.
    const lat = latitude * RADIANS * (1 - share) ** 2;
    const flat = at(angle, 1);
    return sum(flat, Math.cos(lat) * radius, [0, 1, 0], Math.sin(lat) * radius);
  });

  const normal = unit(cross(from, ahead));
  if (goal) {
    // The real distance does not fit on any screen, so this is close to Earth.
    const away = 3.1;
    const parked = 250 * RADIANS;
    const swing = 75 * RADIANS;
    const way = Array.from({ length: STEPS + 1 }, (_, i): Vec => {
      const angle = (i / STEPS) * (parked + swing * 1.6);
      const out = Math.max(0, angle - parked) / (swing * 1.6);
      const turned = angle <= parked ? angle : parked + swing * (1 - (1 - out) ** 1.6);
      return at(long + turned, near + (away - near) * out ** 1.7);
    });
    const end = way[STEPS];
    return {
      climb,
      way,
      isRound: false,
      middle: sum(end, 0.42, end, 0),
      reach: 2.15,
      normal,
      low,
      high,
      tilt,
      because,
      goal: { ...goal, at: end },
    };
  }
  const [axis, off] = [(near + far) / 2, (far - near) / 2];
  const squash = Math.sqrt(axis ** 2 - off ** 2);
  const way = Array.from({ length: STEPS + 1 }, (_, i): Vec => {
    // Equal steps of time: slow far away, fast close to Earth (Kepler).
    const mean = (i / STEPS) * 2 * Math.PI;
    let round = mean;
    for (let n = 0; n < 12; n++) {
      const share = off / axis;
      round -= (round - share * Math.sin(round) - mean) / (1 - share * Math.cos(round));
    }
    const [x, y] = [axis * Math.cos(round) - off, squash * Math.sin(round)];
    return at(long + Math.atan2(y, x), Math.hypot(x, y));
  });
  return {
    climb,
    way,
    isRound: true,
    middle: at(long + Math.PI, off),
    reach: axis,
    normal,
    minutes: LAP * axis ** 1.5,
    low,
    high,
    tilt,
    because,
  };
}

/** From where the orbit looks open instead of like a line, with the launch site in view. */
export function viewOf(
  path: OrbitPath | undefined,
  site: { longitude: number; latitude: number },
  sun?: Vec,
) {
  const start = onGround(site.longitude, site.latitude);
  if (!path) return { longitude: site.longitude - 12, latitude: site.latitude * 0.7 };
  if (path.tilt === 0) return { longitude: site.longitude + 25, latitude: 27 };
  const by = (path.reach < 1.5 ? 34 : 56) * RADIANS;
  const views = [1, -1].map((side) =>
    sum(start, Math.cos(by), path.normal, Math.sin(by) * side),
  );
  // Rather the side with more daylight, and not straight above a pole.
  const worth = (view: Vec) =>
    (sun ? dot(view, sun) : 0) - Math.max(0, Math.abs(view[1]) - 0.75) * 4;
  const [x, y, z] = worth(views[0]) >= worth(views[1]) ? views[0] : views[1];
  return {
    longitude: Math.atan2(-z, x) / RADIANS,
    latitude: Math.max(-62, Math.min(62, Math.asin(y) / RADIANS)),
  };
}
