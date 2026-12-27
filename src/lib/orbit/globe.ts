import { EARTH_RADIUS_KM, type OrbitRecord, type Vector } from "./position";

/** Where we look at the globe from. */
export interface View {
  /** The place in the middle of the picture, in degrees. */
  longitude: number;
  latitude: number;
  /** Radius of the Earth, as a part of half the picture. 1 fills the picture. */
  zoom: number;
}

export interface Point {
  /** In Earth radii from the middle. x runs to the right and y up. */
  x: number;
  y: number;
  /** False when the Earth is in the way. */
  inFront: boolean;
}

const RADIANS = Math.PI / 180;
const MINUTES_A_DAY = 1440;
/** Earth's gravity, in km³/s². */
const MU = 398_600.4418;

/** Prepares a view once, so thousands of points can be placed quickly. */
export function createProjection({ longitude, latitude }: View) {
  const sinLon = Math.sin(longitude * RADIANS);
  const cosLon = Math.cos(longitude * RADIANS);
  const sinLat = Math.sin(latitude * RADIANS);
  const cosLat = Math.cos(latitude * RADIANS);
  return (px: number, py: number, pz: number): Point => {
    const forward = cosLon * px + sinLon * py;
    const x = cosLon * py - sinLon * px;
    const y = cosLat * pz - sinLat * forward;
    const depth = cosLat * forward + sinLat * pz;
    return { x, y, inFront: depth >= 0 || x * x + y * y > 1 };
  };
}

export function toVector(latitude: number, longitude: number): Vector {
  const flat = Math.cos(latitude * RADIANS);
  return [
    flat * Math.cos(longitude * RADIANS),
    flat * Math.sin(longitude * RADIANS),
    Math.sin(latitude * RADIANS),
  ];
}

export const minZoom = 0.1;
export const maxZoom = 5;

/** Keeps a view within its limits. Turning past 180 degrees comes out on the other side. */
export const limitView = ({ longitude, latitude, zoom }: View): View => ({
  longitude: ((((longitude + 180) % 360) + 360) % 360) - 180,
  latitude: Math.min(90, Math.max(-90, latitude)),
  zoom: Math.min(maxZoom, Math.max(minZoom, zoom)),
});

export const lapMinutes = (orbit: OrbitRecord) => MINUTES_A_DAY / orbit.MEAN_MOTION;

/** Furthest distance from the centre of the Earth, in Earth radii. */
export function reach(orbit: OrbitRecord): number {
  const turn = (orbit.MEAN_MOTION * 2 * Math.PI) / 86_400;
  return (Math.cbrt(MU / turn ** 2) * (1 + orbit.ECCENTRICITY)) / EARTH_RADIUS_KM;
}

/** A zoom that shows nearly all of these satellites. A few far-off ones may fall outside. */
export function fitZoom(orbits: readonly OrbitRecord[]): number {
  const sorted = orbits.map(reach).sort((a, b) => a - b);
  const wide = sorted[Math.floor((sorted.length - 1) * 0.95)] ?? 1;
  return Math.max(minZoom, 0.92 / wide);
}

/** The launch year is the first part of the international number, such as 1998-067A. */
export const launchYear = (orbit: OrbitRecord) =>
  /^((?:19|20)\d\d)-/.exec(orbit.OBJECT_ID)?.[1];

const directions = [
  "north",
  "north-east",
  "east",
  "south-east",
  "south",
  "south-west",
  "west",
  "north-west",
];
export const compass = (azimuth: number) => directions[Math.round(azimuth / 45) % 8];

export function describePlace(latitude: number, longitude: number): string {
  const part = (value: number, positive: string, negative: string) =>
    `${Math.abs(value).toFixed(1)}° ${value >= 0 ? positive : negative}`;
  return `${part(latitude, "north", "south")}, ${part(longitude, "east", "west")}`;
}
