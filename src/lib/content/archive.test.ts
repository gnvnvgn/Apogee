// @vitest-environment node
import { describe, expect, test } from "vitest";
import { getEntry, moments } from "./entries";
import { describeLength, findMoments } from "./find-moments";
import { parseText, plainText } from "./rich-text";

test("moments are unique and stand in order of time", () => {
  expect(new Set(moments.map(({ id }) => id)).size).toBe(moments.length);
  expect(new Set(moments.map(({ video }) => video.id)).size).toBe(moments.length);
  const dates = moments.map(({ date }) => date);
  expect(dates).toEqual(dates.toSorted());
});

describe.each(moments.map((moment) => [moment.id, moment] as const))("%s", (_id, m) => {
  test("links only to entries that exist", () => {
    const links = m.text.flatMap(parseText).flatMap(({ id }) => id ?? []);
    expect(links.filter((id) => !getEntry(id))).toEqual([]);
  });

  test("is short enough to read next to a film", () => {
    expect(plainText(m.text.join(" ")).split(/\s+/).length).toBeLessThanOrEqual(80);
    expect(m.summary).toMatch(/[.”]$/);
  });

  test("starts inside its film", () => {
    expect(m.video.start ?? 0).toBeLessThan(m.video.seconds);
  });
});

const ids = (search: string, kind = "") =>
  findMoments(moments, search, kind).map(({ id }) => id);

test("the moments people ask for are there", () => {
  expect(ids("first steps moon")).toContain("apollo-11");
  expect(ids("falcon landed")).toContain("falcon-9-landing");
  expect(ids("blue origin first")).toContain("new-shepard-first");
});

test("search ignores capitals, accents and the order of words", () => {
  expect(ids("GAGARÍN vostok")).toEqual(["gagarin"]);
  expect(ids("moon hammer")).toEqual(["hammer-and-feather"]);
  expect(ids("20 july 1969")).toEqual(["apollo-11"]);
  expect(ids("chang'e")).toEqual(["change-4"]);
  expect(ids("zzz")).toEqual([]);
});

test("search stays inside the chosen kind", () => {
  expect(ids("", "moon")).toContain("artemis-2");
  expect(ids("gagarin", "moon")).toEqual([]);
});

test("lengths are easy to read", () => {
  expect([48, 217, 3544, 22971].map(describeLength)).toEqual([
    "48 sec",
    "4 min",
    "59 min",
    "6 h 23 min",
  ]);
});
