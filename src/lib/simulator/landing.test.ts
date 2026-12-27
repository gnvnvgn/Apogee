// @vitest-environment node
import { expect, test } from "vitest";
import { judge } from "./flight";
import {
  actLanding,
  adviseSteer,
  guideSteer,
  helpLanding,
  landingDue,
  LOCK,
  type LandingState,
  nextLanding,
  predict,
  speedOf,
  startLanding,
  stepLanding,
} from "./landing";
import { buildRocket, canLand, copies } from "./parts";

const { design } = copies["falcon-9"];
const rocket = buildRocket(design);
const { dropped } = judge(design).flight;

/** Comes back with the computer at the fins, and with `press` at the button. */
function comeDown(press: (state: LandingState) => void) {
  const state = startLanding(rocket, dropped!);
  let spot = 0;
  for (let i = 0; !state.ending && i < 20_000; i++) {
    if (i % 4 === 0) spot = predict(rocket, state);
    state.steer = adviseSteer(state, spot);
    press(state);
    stepLanding(rocket, state, 0.05);
  }
  return state;
}

test("only a rocket with legs keeps fuel to land", () => {
  expect(canLand(design)).toBe(true);
  expect(rocket.reserve).toBeGreaterThan(0);
  expect(dropped!.fuel).toBeGreaterThan(0);
  expect(canLand(copies["saturn-v"].design)).toBe(false);
  expect(buildRocket(copies["saturn-v"].design).reserve).toBe(0);
});

test("the computer lands softly in the middle of the ship", () => {
  const end = comeDown((state) => helpLanding(rocket, state));
  expect(end.ending).toBe("landed");
  expect(end.impact).toBeLessThan(8);
  expect(Math.abs(end.distance - end.ship)).toBeLessThan(10);
  expect(end.fuel).toBeGreaterThan(0);
});

test("a player only has to hold one button until the ship is near", () => {
  const state = startLanding(rocket, dropped!);
  let off = 0;
  for (let i = 0; !state.ending && i < 20_000; i++) {
    // At ten times the speed the page looks ahead only once in a while.
    if (i % 16 === 0) off = predict(rocket, state) - state.ship;
    state.steer = guideSteer(state, off, off < -LOCK ? 1 : 0);
    helpLanding(rocket, state);
    stepLanding(rocket, state, 0.05);
  }
  expect(state.ending).toBe("landed");
  expect(Math.abs(state.distance - state.ship)).toBeLessThan(15);
});

test("without steering at all it misses the ship", () => {
  const state = startLanding(rocket, dropped!);
  while (!state.ending) {
    helpLanding(rocket, state);
    stepLanding(rocket, state, 0.05);
  }
  expect(state.ending).toBe("sea");
});

test("a second too late still works, without braking it does not", () => {
  let since = 0;
  const late = comeDown((state) => {
    const action = nextLanding(state);
    if (!action || !landingDue(rocket, state).isDue) return;
    since ||= state.time;
    if (state.time - since < 1) return;
    actLanding(state, action);
    since = 0;
  });
  expect(late.ending).toBe("landed");

  const never = comeDown((state) => {
    if (state.step < 2) helpLanding(rocket, state);
  });
  expect(never.ending).toBe("burnt");
  expect(speedOf(never)).toBeGreaterThan(1_000);
});
