// @vitest-environment node
import { expect, test } from "vitest";
import {
  matches,
  noFilters,
  readFilters,
  uniqueOptions,
  whenOptions,
  writeFilters,
} from "./launch-filters";

const options = {
  when: whenOptions,
  who: [{ value: "121", label: "SpaceX" }],
  where: [{ value: "US", label: "United States" }],
  mission: [{ value: "Government/Top Secret", label: "Government/Top Secret" }],
};
const now = Date.parse("2026-12-26T10:00:00Z");
const DAY = 86_400_000;
const facts = { who: "121", where: "US", mission: "Tourism", day: now + 8 * DAY };

test("filters survive a trip through the address", () => {
  const filters = { ...noFilters, when: "7", mission: "Government/Top Secret" };
  expect(readFilters(writeFilters(filters), options)).toEqual(filters);
  expect(writeFilters(noFilters)).toBe("");
});

test("values that are not on offer are ignored", () => {
  expect(readFilters("who=999&when=soon&x=1", options)).toEqual(noFilters);
});

test("every filter must match", () => {
  expect(matches(facts, noFilters, now)).toBe(true);
  expect(matches(facts, { ...noFilters, who: "121", where: "US" }, now)).toBe(true);
  expect(matches(facts, { ...noFilters, who: "121", where: "JP" }, now)).toBe(false);
});

test("a rough date never counts as falling within a number of days", () => {
  const when = (day: number | null, value: string) =>
    matches({ ...facts, day }, { ...noFilters, when: value }, now);
  expect(when(now + 8 * DAY, "7")).toBe(false);
  expect(when(now + 8 * DAY, "30")).toBe(true);
  expect(when(now + 80 * DAY, "known")).toBe(true);
  expect(when(null, "30")).toBe(false);
  expect(when(null, "known")).toBe(false);
  expect(when(null, "rough")).toBe(true);
  expect(when(now, "rough")).toBe(false);
});

test("options are listed once, in alphabetical order", () => {
  const list = ["b", "a", "b"].map((value) => ({ value, label: value }));
  expect(uniqueOptions(list).map(({ value }) => value)).toEqual(["a", "b"]);
});
