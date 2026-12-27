// @vitest-environment node
import { describe, expect, test } from "vitest";
import {
  act,
  advise,
  airAt,
  EARTH,
  isDue,
  judge,
  nextAction,
  ORBIT,
  pathOf,
  read,
  rehearse,
  start,
  step,
} from "./flight";
import { buildRocket, type Design, liftOf, massOf, presets, speedOf } from "./parts";

const run = (design: Design, seconds: number, course = 0) => {
  const { rocket, state } = start(design);
  act(rocket, state, "ignite");
  state.course = course;
  for (let t = 0; t < seconds + 4 && !state.ending; t += 0.05) step(rocket, state, 0.05);
  return { rocket, state, now: read(rocket, state) };
};

test.each(Object.entries(presets))("the %s example reaches orbit", (_, design) => {
  const end = rehearse(design);
  expect(end.ending).toBe("orbit");
  const { low, high } = pathOf(end.x, end.y, end.vx, end.vy);
  expect(low).toBeGreaterThanOrEqual(ORBIT);
  expect(high).toBeLessThan(400_000);
  // A real trip to a low orbit takes about eight to ten minutes.
  expect(end.time).toBeGreaterThan(240);
  expect(end.time).toBeLessThan(960);
  expect(end.worst).toBeLessThan(0.8);
});

describe("the sums", () => {
  test("a circle at 400 km needs about 7.67 km/s, as the space station flies", () => {
    const far = EARTH + 400_000;
    const { high, low } = pathOf(0, far, 7_672.6, 0);
    expect(high / 1000).toBeCloseTo(400, -1);
    expect(low / 1000).toBeCloseTo(400, -1);
  });

  test("air thins out with height", () => {
    expect(airAt(0).density).toBeCloseTo(1.225);
    // The standard atmosphere gives 0.26 of the pressure at 10 km and 0.055 at 20 km.
    expect(airAt(10_000).pressure).toBeGreaterThan(0.22);
    expect(airAt(10_000).pressure).toBeLessThan(0.34);
    expect(airAt(20_000).pressure).toBeLessThan(0.09);
    expect(airAt(150_000).density).toBe(0);
  });

  test("without boosters the speed is that of the rocket equation", () => {
    const rocket = buildRocket(presets.allround);
    const [main, upper] = rocket.stages;
    const all = massOf(rocket);
    const g = 9.80665;
    const above = upper.dry + upper.fuel + rocket.cargo + rocket.nose;
    const wish =
      main.space * g * Math.log(all / (main.dry + above)) +
      upper.space * g * Math.log(above / (above - upper.fuel));
    expect(speedOf(rocket)).toBeCloseTo(wish, 3);
  });

  test("more engines lift better, more fuel weighs more", () => {
    const few = { ...presets.allround, main: { ...presets.allround.main, engines: 3 } };
    expect(liftOf(buildRocket(few))).toBeLessThan(liftOf(buildRocket(presets.allround)));
    const small = {
      ...presets.allround,
      main: { ...presets.allround.main, tank: "small" as const },
    };
    expect(massOf(buildRocket(small))).toBeLessThan(
      massOf(buildRocket(presets.allround)),
    );
  });
});

describe("the flight", () => {
  test("nothing moves before the engines start", () => {
    const { rocket, state } = start(presets.light);
    step(rocket, state, 10);
    expect(state.time).toBe(-4);
    expect(nextAction(rocket, state)).toBe("ignite");
    expect(read(rocket, state).height).toBeCloseTo(0);
  });

  test("it goes up, burns fuel and gets lighter", () => {
    const { rocket, state, now } = run(presets.allround, 30);
    expect(now.height).toBeGreaterThan(1_000);
    expect(now.climb).toBeGreaterThan(50);
    expect(Math.abs(now.distance)).toBeLessThan(200);
    expect(state.fuel[0]).toBeLessThan(rocket.stages[0].fuel);
    expect(now.mass).toBeLessThan(massOf(rocket));
  });

  test("a rocket that is too heavy stays on the pad", () => {
    const design = {
      ...presets.allround,
      main: { ...presets.allround.main, engines: 1 },
    };
    const { now, state } = run(design, 20);
    expect(now.height).toBeCloseTo(0);
    expect(state.hasLeft).toBe(false);
    expect(judge(design).verdict).toBe("heavy");
  });

  test("turning flat in thick air breaks it", () => {
    expect(run(presets.light, 90, 90).state.ending).toBe("broken");
  });

  test("the nose may only come off where the air is thin", () => {
    const low = run(presets.allround, 60);
    act(low.rocket, low.state, "nose");
    expect(low.state.ending).toBe("cargo");
  });

  test("straight up is not enough: without going sideways it falls back", () => {
    const { rocket, state } = start(presets.light);
    while (!state.ending && state.time < 3_000) {
      act(rocket, state, "ignite");
      state.throttle = state.time > 122 ? 0 : 1;
      step(rocket, state, 0.1);
    }
    expect(state.top).toBeGreaterThan(100_000);
    expect(state.ending).toBe("crash");
  });

  test("the next stage takes over after a short pause", () => {
    const { rocket, state } = run(presets.allround, 60);
    // Engines off, let go, next engine on: each is a step of its own.
    expect(nextAction(rocket, state)).toBe("cut");
    expect(isDue(rocket, state)).toBe(false);
    act(rocket, state, "separate");
    expect(state.stage).toBe(0);
    for (const action of ["cut", "separate", "start"] as const) {
      expect(nextAction(rocket, state)).toBe(action);
      act(rocket, state, action);
    }
    expect(state.stage).toBe(1);
    expect(read(rocket, state).thrust).toBe(0);
    for (let i = 0; i < 60; i++) step(rocket, state, 0.05);
    expect(read(rocket, state).thrust).toBeGreaterThan(0);
  });

  test("the advice starts straight up and ends nearly flat", () => {
    const { rocket, state } = run(presets.allround, 2);
    expect(advise(rocket, state)).toBe(0);
    const end = rehearse(presets.allround);
    expect(end.tilt).toBeGreaterThan(75);
    expect(end.tilt).toBeLessThan(105);
  });
});
