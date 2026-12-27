import { describe, expect, it } from "vitest";
import {
  actMoon,
  helpMoon,
  type MoonState,
  moonDue,
  moonSpeed,
  moonSteps,
  nextMoon,
  ORBIT_HEIGHT,
  startMoon,
  stepMoon,
} from "./moon";

/** Flies until it touches the ground. `fly` holds the stick each step. */
function trip(fly: (state: MoonState) => void) {
  const state = startMoon();
  const seen: MoonState[] = [];
  while (!state.ending && state.time < 2_000) {
    fly(state);
    stepMoon(state, 0.05);
    if (Math.round(state.time * 20) % 200 === 0) seen.push({ ...state });
  }
  return { state, seen };
}
/** Presses each button on time, and leaves the stick alone. */
const press = (state: MoonState) => {
  const action = nextMoon(state);
  if (action && moonDue(state).isDue) actMoon(state, action);
};

describe("the Moon landing", () => {
  it("starts in an orbit that takes about two hours", () => {
    const state = startMoon();
    const round = (2 * Math.PI * (1_737_400 + ORBIT_HEIGHT)) / state.along;
    expect(round / 60).toBeGreaterThan(110);
    expect(round / 60).toBeLessThan(125);
  });

  it("is landed softly by the computer, with fuel to spare", () => {
    const { state, seen } = trip(helpMoon);
    expect(state.ending).toBe("landed");
    // The engine stops at contact, and the last 1.7 m is a gentle fall.
    expect(state.impact).toBeLessThan(2.7);
    expect(Math.abs(state.distance)).toBeLessThan(3);
    expect(state.fuel).toBeGreaterThan(300);
    expect(state.step).toBe(moonSteps.length);
    // The real way down took about twelve and a half minutes.
    expect(state.time / 60).toBeGreaterThan(10);
    expect(state.time / 60).toBeLessThan(15);
    // It never dips into the ground or climbs away on the way there.
    for (const { height, part } of seen) {
      if (part !== "orbit") expect(height).toBeLessThan(17_000);
    }
  });

  it("comes down between the boulders when nobody steers", () => {
    const { state } = trip(press);
    expect(state.ending).toBe("rocks");
    expect(state.distance).toBeLessThan(-60);
  });

  it("lands well when you only hold Forward until it locks on", () => {
    const { state } = trip((now) => {
      press(now);
      now.steer = now.part === "hover" && now.distance < -40 ? 1 : 0;
    });
    expect(state.ending).toBe("landed");
  });

  it("breaks when you come down too fast", () => {
    const { state } = trip((now) => {
      press(now);
      now.steer = now.part === "hover" && now.distance < -40 ? 1 : 0;
      now.sink = now.part === "hover" ? 1 : 0;
    });
    expect(state.ending).toBe("crash");
    expect(state.impact).toBeGreaterThan(3);
  });

  it("falls when the tank runs dry", () => {
    const { state } = trip((now) => {
      press(now);
      now.sink = now.part === "hover" ? -1 : 0;
    });
    expect(state.fuel).toBe(0);
    expect(state.ending).toBe("crash");
  });

  it("does nothing out of order", () => {
    const state = startMoon();
    actMoon(state, "brake");
    expect(state.step).toBe(0);
    expect(moonSpeed(state)).toBeGreaterThan(1_600);
  });
});
