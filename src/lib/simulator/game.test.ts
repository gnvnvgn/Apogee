// @vitest-environment node
import { describe, expect, test } from "vitest";
import { planOf, startWatch, watchFlight } from "./events";
import {
  act,
  advise,
  adviseAction,
  advisePush,
  judge,
  read,
  rehearse,
  start,
  step,
} from "./flight";
import {
  emptyLog,
  missions,
  parseLog,
  record,
  recordLanding,
  type Trip,
} from "./missions";
import { buildRocket, copies, type Design, presets, shapeOf } from "./parts";

const fly = (design: Design, hadHelp = false): Trip => ({
  design,
  rocket: buildRocket(design),
  state: rehearse(design),
  hadHelp,
});

describe("copies of real rockets", () => {
  // The heights of the real ones, as on their pages.
  test.each([
    ["electron", 18],
    ["falcon-9", 70],
    ["ariane-5", 52.5],
    ["saturn-v", 111],
  ] as const)("%s reaches orbit and is about as tall as the real one", (id, real) => {
    const { design } = copies[id];
    expect(judge(design).verdict).toBe("orbit");
    const { tall } = buildRocket(design);
    expect(Math.abs(tall / real - 1)).toBeLessThan(0.16);
  });

  test("a nose cone always covers its cargo", () => {
    for (const width of ["slim", "standard", "wide", "giant"] as const) {
      const { nose } = shapeOf({ ...presets.allround, width });
      expect(nose).toBeGreaterThanOrEqual(2.3);
    }
  });
});

test("the rocket leaves the pad without a jump to the side", () => {
  const { rocket, state } = start(presets.allround);
  act(rocket, state, "ignite");
  let before = 0;
  for (let i = 0; i < 200; i++) {
    step(rocket, state, 0.05);
    const { distance } = read(rocket, state);
    expect(Math.abs(distance - before)).toBeLessThan(0.1);
    before = distance;
  }
  expect(state.hasLeft).toBe(true);
});

test.each([
  ["Falcon 9", copies["falcon-9"].design],
  ["Saturn V", copies["saturn-v"].design],
])("a flight of %s does every step of its plan, once and in order", (_, design) => {
  const { cargo } = design;
  const { rocket, state } = start(design);
  const watch = startWatch();
  act(rocket, state, "ignite");
  watchFlight(watch, rocket, state, read(rocket, state), cargo);
  expect(watch.moments).toEqual([]);
  for (let i = 0; i < 30_000 && !state.ending; i++) {
    step(rocket, state, 0.05);
    const action = adviseAction(rocket, state);
    if (action) act(rocket, state, action);
    state.course = advise(rocket, state);
    state.throttle = advisePush(rocket, state);
    watchFlight(watch, rocket, state, read(rocket, state), cargo);
  }
  const names = watch.moments.map(({ name }) => name);
  const ids: string[] = watch.moments.map(({ id }) => id);
  const plan: string[] = planOf(rocket, cargo).map(({ id }) => id);
  expect(ids.filter((id) => plan.includes(id)).toSorted()).toEqual(plan.toSorted());
  expect(names.indexOf("Main engine cut-off")).toBe(
    names.indexOf("Stage separation") - 1,
  );
  expect(new Set(names).size).toBe(names.length);
});

describe("challenges", () => {
  test("a first orbit completes several at once, and only once", () => {
    const trip = fly(presets.light, true);
    const first = record(emptyLog, trip);
    expect(first.fresh.map(({ id }) => id)).toEqual(["space", "orbit"]);
    expect(first.log).toMatchObject({ flights: 1, orbits: 1 });
    const second = record(first.log, trip);
    expect(second.fresh).toEqual([]);
    expect(second.log.flights).toBe(2);
    // Without the computer it also counts as flown by hand.
    expect(record(second.log, fly(presets.light)).fresh.map(({ id }) => id)).toEqual([
      "hands",
    ]);
  });

  test("the small and the Moon challenge can be done with the copies", () => {
    const done = (id: string, design: Design) =>
      missions.find((mission) => mission.id === id)!.isDone(fly(design));
    expect(done("small", copies.electron.design)).toBe(true);
    expect(done("small", copies["falcon-9"].design)).toBe(false);
    expect(done("moon", copies["saturn-v"].design)).toBe(true);
    expect(done("spare", copies["ariane-5"].design)).toBe(true);
    expect(done("clean", { ...presets.allround, cargo: "capsule" })).toBe(true);
  });

  test("a landing counts once", () => {
    const { log, fresh } = recordLanding(emptyLog);
    expect(fresh.map(({ id }) => id)).toEqual(["back"]);
    expect(recordLanding(log).fresh).toEqual([]);
  });

  test("a damaged log is replaced by an empty one", () => {
    expect(parseLog(null)).toMatchObject(emptyLog);
    expect(parseLog("{oops")).toEqual(emptyLog);
    expect(parseLog("null")).toMatchObject(emptyLog);
    expect(parseLog('{"done":["orbit","magic"],"flights":"9","highest":-4}')).toEqual({
      ...emptyLog,
      done: ["orbit"],
      lightest: undefined,
    });
  });
});
