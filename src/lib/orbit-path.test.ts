// @vitest-environment node
import { expect, test } from "vitest";
import {
  EARTH_RADIUS,
  hasPath,
  makeOrbit,
  onGround,
  viewOf,
  type Vec,
} from "./orbit-path";

const cape = { longitude: -80.6, latitude: 28.6 };
const vandenberg = { longitude: -120.6, latitude: 34.6 };
const heights = (points: Vec[]) =>
  points.map((point) => (Math.hypot(...point) - 1) * EARTH_RADIUS);
const steepest = (points: Vec[]) =>
  Math.max(...points.map((at) => (Math.asin(at[1] / Math.hypot(...at)) * 180) / Math.PI));

test("a low orbit is a circle at 400 km that starts at the launch site", () => {
  const { climb, way, minutes, tilt } = makeOrbit("Low Earth Orbit", cape)!;
  onGround(cape.longitude, cape.latitude).forEach((value, i) =>
    expect(climb[0][i]).toBeCloseTo(value, 6),
  );
  for (const height of heights(way)) expect(height).toBeCloseTo(400, 3);
  climb.at(-1)!.forEach((value, i) => expect(value).toBeCloseTo(way[0][i], 6));
  // The Space Station needs about 92 to 93 minutes.
  expect(minutes).toBeGreaterThan(91);
  expect(minutes).toBeLessThan(94);
  expect(steepest(way)).toBeCloseTo(tilt, 0);
});

test("a transfer orbit is stretched, with Earth near one end", () => {
  const { way, minutes, climb } = makeOrbit("Geostationary Transfer Orbit", cape)!;
  const all = heights(way);
  expect(Math.min(...all)).toBeCloseTo(250, 0);
  expect(Math.max(...all)).toBeCloseTo(35_786, 0);
  climb.at(-1)!.forEach((value, i) => expect(value).toBeCloseTo(way[0][i], 6));
  expect(minutes! / 60).toBeCloseTo(10.5, 0);
});

test("high round orbits take as long as they should", () => {
  expect(makeOrbit("Geostationary Orbit", cape)!.minutes! / 60).toBeCloseTo(23.93, 1);
  expect(makeOrbit("Medium Earth Orbit", cape)!.minutes! / 60).toBeCloseTo(11.97, 1);
  const { way, climb } = makeOrbit("Geostationary Orbit", cape)!;
  for (const [, y] of way) expect(y).toBeCloseTo(0, 6);
  climb.at(-1)!.forEach((value, i) => expect(value).toBeCloseTo(way[0][i], 6));
});

test("a Sun-synchronous orbit passes close to the poles", () => {
  const { way, climb } = makeOrbit("Sun-Synchronous Orbit", vandenberg)!;
  expect(steepest(way)).toBeCloseTo(82, 0);
  // From California it leaves to the south, over the sea.
  expect(climb.at(-1)![1]).toBeLessThan(climb[0][1]);
});

test("a flight to the Moon leaves Earth", () => {
  const { goal, isRound, way } = makeOrbit("Lunar Orbit", cape)!;
  expect(goal?.away).toBe(384_400);
  expect(isRound).toBe(false);
  expect(Math.hypot(...way.at(-1)!)).toBeGreaterThan(3);
});

test("the launch site is on our side of Earth, and unknown orbits have no path", () => {
  for (const orbit of ["Low Earth Orbit", "Geostationary Transfer Orbit"]) {
    const view = viewOf(makeOrbit(orbit, cape), cape);
    const [a, b] = [
      onGround(view.longitude, view.latitude),
      onGround(cape.longitude, cape.latitude),
    ];
    expect(a[0] * b[0] + a[1] * b[1] + a[2] * b[2]).toBeGreaterThan(0.4);
  }
  expect(hasPath("Heliocentric N/A")).toBe(false);
  expect(makeOrbit("Unknown", cape)).toBeUndefined();
});
