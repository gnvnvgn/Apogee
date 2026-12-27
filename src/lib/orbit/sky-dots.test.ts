// @vitest-environment node
import { eciToEcf, gstime, propagate } from "satellite.js";
import { expect, test } from "vitest";
import { EARTH_RADIUS_KM } from "./earth-radius";
import { issOrbit } from "./iss.fixture";
import { packSky } from "./pack-sky";
import { toSatRec } from "./position";
import { readSkyDots } from "./sky-dots";

const start = Date.parse("2026-12-25T12:00:00Z");

// The homepage moves satellites along a circle. This compares that with the full calculation.
test.each([
  [0, 5],
  [300, 60],
  [1800, 150],
])("the ISS on the homepage is in the right place after %i seconds", (seconds, km) => {
  const sky = readSkyDots(packSky([issOrbit], new Date(start)));
  expect(sky.count).toBe(1);
  const dot = new Float32Array(3);
  sky.at(seconds, dot);
  const date = new Date(start + seconds * 1000);
  const real = eciToEcf(propagate(toSatRec(issOrbit), date)!.position, gstime(date));
  const gap = Math.hypot(
    dot[0] * EARTH_RADIUS_KM - real.x,
    dot[1] * EARTH_RADIUS_KM - real.y,
    dot[2] * EARTH_RADIUS_KM - real.z,
  );
  expect(gap).toBeLessThan(km);
});
