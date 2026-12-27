import { shuttleStory } from "@/lib/content/entries";
import { expect, test } from "vitest";
import { blend, moments } from "./moments";

test("the 3D shuttle knows every step of the story", () => {
  for (const { state } of shuttleStory.beats) expect(moments[state], state).toBeDefined();
  expect(moments.parts).toBeDefined();
});

test("between two steps nothing jumps", () => {
  const states = ["parts", ...shuttleStory.beats.map(({ state }) => state)];
  states.slice(1).forEach((state, i) => {
    const [from, to] = [moments[states[i]](1), moments[state](0)];
    const [start, end] = [blend(from, to, 0), blend(from, to, 1)];
    expect(start.turn.angleTo(from.turn)).toBeCloseTo(0, 4);
    expect(end.turn.angleTo(to.turn)).toBeCloseTo(0, 4);
    expect(start.tank).toBe(from.tank);
    expect(end.heat).toBeCloseTo(to.heat, 6);
  });
});
