// @vitest-environment node
import { describe, expect, test } from "vitest";
import {
  compass,
  createProjection,
  describePlace,
  fitZoom,
  lapMinutes,
  launchYear,
  limitView,
  reach,
  toVector,
} from "./globe";
import { issOrbit } from "./iss.fixture";
import { sunOverhead } from "./passes";
import { positionAt, toSatRec, vectorAt } from "./position";

const view = { longitude: 5, latitude: 52, zoom: 1 };

describe("projection", () => {
  const project = createProjection(view);

  test("the chosen place is in the middle and its opposite is hidden", () => {
    const middle = project(...toVector(52, 5));
    expect(middle.x).toBeCloseTo(0);
    expect(middle.y).toBeCloseTo(0);
    expect(middle.inFront).toBe(true);
    expect(project(...toVector(-52, -175)).inFront).toBe(false);
  });

  test("north is up and east is to the right", () => {
    expect(project(...toVector(60, 5)).y).toBeGreaterThan(0);
    expect(project(...toVector(52, 15)).x).toBeGreaterThan(0);
  });

  test("a satellite behind the Earth shows once it is beside the disc", () => {
    const fromEquator = createProjection({ longitude: 0, latitude: 0, zoom: 1 });
    expect(fromEquator(-1.05, 0.5, 0).inFront).toBe(false);
    expect(fromEquator(-1.05, 1.2, 0).inFront).toBe(true);
  });
});

test("the drawn place agrees with the place shown in numbers", () => {
  const date = new Date("2026-12-25T15:12:00Z");
  const position = positionAt(issOrbit, date)!;
  const [x, y, z] = vectorAt(toSatRec(issOrbit), date)!;
  expect((Math.atan2(y, x) * 180) / Math.PI).toBeCloseTo(position.longitude, 3);
  // The Earth is slightly flat, so the two kinds of latitude differ by up to 0.2 degrees.
  const latitude = (Math.asin(z / Math.hypot(x, y, z)) * 180) / Math.PI;
  expect(Math.abs(latitude - position.latitude)).toBeLessThan(0.25);
});

test("views stay within their limits", () => {
  expect(limitView({ longitude: 190, latitude: 95, zoom: 99 })).toEqual({
    longitude: -170,
    latitude: 90,
    zoom: 5,
  });
  expect(limitView({ longitude: -541, latitude: -95, zoom: 0 }).longitude).toBe(179);
});

test("laps, distance and launch year come out right for the ISS", () => {
  expect(lapMinutes(issOrbit)).toBeCloseTo(92.9, 1);
  const km = (reach(issOrbit) - 1) * 6371;
  expect(km).toBeGreaterThan(400);
  expect(km).toBeLessThan(440);
  expect(launchYear(issOrbit)).toBe("1998");
  expect(launchYear({ ...issOrbit, OBJECT_ID: "" })).toBeUndefined();
});

test("the zoom makes room for high orbits", () => {
  const high = { ...issOrbit, MEAN_MOTION: 1.0027 };
  expect(fitZoom([issOrbit])).toBeGreaterThan(0.8);
  expect(fitZoom([issOrbit, high, high])).toBeCloseTo(0.92 / 6.62, 2);
  expect(fitZoom([])).toBeCloseTo(0.92);
});

test("the Sun is over the tropic in December and near Greenwich at noon", () => {
  const sun = sunOverhead(new Date("2026-12-21T12:00:00Z"));
  expect(sun.latitude).toBeCloseTo(-23.4, 1);
  expect(Math.abs(sun.longitude)).toBeLessThan(2);
});

test("directions and places read as words", () => {
  expect([0, 44, 180, 292, 350].map(compass)).toEqual([
    "north",
    "north-east",
    "south",
    "west",
    "north",
  ]);
  expect(describePlace(-20.55, 93.2)).toBe("20.6° south, 93.2° east");
});
