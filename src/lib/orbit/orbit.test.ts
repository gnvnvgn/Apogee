// @vitest-environment node
import { describe, expect, test } from "vitest";
import { issOrbit } from "./iss.fixture";
import { findPasses, sunElevation } from "./passes";
import { positionAt } from "./position";

const start = Date.parse("2026-12-25T12:00:00Z");
const minutes = (n: number) => new Date(start + n * 60_000);

describe("ISS position", () => {
  const day = Array.from({ length: 1440 }, (_, i) => positionAt(issOrbit, minutes(i))!);

  test("average height is within the known 400 to 430 km range", () => {
    const mean = day.reduce((sum, p) => sum + p.altitudeKm, 0) / day.length;
    expect(mean).toBeGreaterThan(400);
    expect(mean).toBeLessThan(430);
  });

  test("height never strays far from that range", () => {
    // Earth is wider at the equator, so height above the surface changes along the orbit.
    for (const p of day) {
      expect(p.altitudeKm).toBeGreaterThan(395);
      expect(p.altitudeKm).toBeLessThan(445);
    }
  });

  test("moves at about 7.7 km/s and stays between 52 degrees north and south", () => {
    for (const p of day) {
      expect(p.speedKmS).toBeCloseTo(7.66, 1);
      expect(Math.abs(p.latitude)).toBeLessThan(52);
    }
    expect(Math.max(...day.map((p) => p.latitude))).toBeGreaterThan(51);
  });

  // From NASA's published ISS trajectory (created 2026-12-18), converted from its J2000
  // frame to latitude, longitude and height. NASA predicted these a week ahead, so a gap
  // of a few seconds of flight is expected.
  test.each([
    ["2026-12-25T15:12:00Z", -20.55, 93.22, 426.72],
    ["2026-12-25T17:52:00Z", -39.63, -69.58, 427.96],
    ["2026-12-25T20:32:00Z", 34.18, 176.75, 415.29],
    ["2026-12-26T01:52:00Z", -45.31, -104.99, 434.43],
  ])("agrees with NASA at %s", (time, latitude, longitude, height) => {
    const p = positionAt(issOrbit, new Date(time))!;
    expect(Math.abs(p.latitude - latitude)).toBeLessThan(0.4);
    expect(Math.abs(p.longitude - longitude)).toBeLessThan(0.4);
    expect(Math.abs(p.altitudeKm - height)).toBeLessThan(2);
  });
});

describe("passes", () => {
  const amsterdam = { latitude: 52.37, longitude: 4.9 };
  const passes = findPasses(issOrbit, amsterdam, new Date(start), 24);

  test("finds several short passes that start and end at the chosen height", () => {
    expect(passes.length).toBeGreaterThanOrEqual(3);
    expect(passes.length).toBeLessThanOrEqual(8);
    for (const pass of passes) {
      const length = (pass.end.at.getTime() - pass.start.at.getTime()) / 60_000;
      expect(length).toBeGreaterThan(0);
      expect(length).toBeLessThan(8);
      expect(pass.start.elevation).toBeCloseTo(10, 0);
      expect(pass.end.elevation).toBeCloseTo(10, 0);
      expect(pass.peak.elevation).toBeGreaterThanOrEqual(pass.start.elevation);
    }
  });

  test("is straight overhead for someone directly below", () => {
    const at = minutes(20);
    const below = positionAt(issOrbit, at)!;
    const from = new Date(at.getTime() - 15 * 60_000);
    const [pass] = findPasses(issOrbit, below, from, 0.5);
    expect(pass.peak.elevation).toBeGreaterThan(88);
    expect(Math.abs(pass.peak.at.getTime() - at.getTime())).toBeLessThan(3000);
  });

  test("never appears for someone near the South Pole", () => {
    const pole = { latitude: -89, longitude: 0 };
    expect(findPasses(issOrbit, pole, new Date(start), 24)).toEqual([]);
  });

  test("a pass can only be seen when the sky is dark", () => {
    for (const pass of passes.filter((p) => p.visible)) {
      const sun = Math.min(
        sunElevation(amsterdam, pass.start.at),
        sunElevation(amsterdam, pass.end.at),
      );
      expect(sun).toBeLessThanOrEqual(-6);
    }
  });

  test("puts the sun overhead at the equator at noon on the equinox", () => {
    const noon = new Date("2026-03-20T12:07:00Z");
    expect(sunElevation({ latitude: 0, longitude: 0 }, noon)).toBeGreaterThan(88);
  });
});
