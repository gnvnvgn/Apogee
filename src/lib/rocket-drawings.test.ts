// @vitest-environment node
import { expect, test } from "vitest";
import { compareHeights } from "./compare-heights";
import { getEntry, timeline } from "./content/entries";
import { drawings, pathOf, widthOf } from "./rocket-drawings";
import { details } from "./rocket-details";
import { looks } from "./rocket-looks";

test.each(timeline)("$id is drawn at its real height, from the ground up", (rocket) => {
  const parts = drawings[rocket.id];
  expect(Math.max(...parts.map(({ top }) => top))).toBe(rocket.height);
  expect(Math.min(...parts.map(({ bottom }) => bottom))).toBe(0);
  expect(widthOf(parts)).toBeLessThan(rocket.height);
  expect(parts.map(pathOf).join("")).not.toContain("NaN");
});

test("the timeline runs from the 1950s to today and every rocket is explained", () => {
  const dates = timeline.map(({ firstFlight }) => firstFlight);
  expect(dates).toEqual(dates.toSorted());
  expect(dates[0]).toMatch(/^195/);
  expect(timeline.filter(({ id }) => getEntry(id)?.kind !== "rocket")).toEqual([]);
  expect(Object.keys(drawings).toSorted()).toEqual(
    timeline.map(({ id }) => id).toSorted(),
  );
});

test("every part of every rocket has a colour", () => {
  expect(Object.keys(looks).toSorted()).toEqual(Object.keys(drawings).toSorted());
  for (const [id, { colours }] of Object.entries(looks)) {
    expect(colours, id).toHaveLength(drawings[id].length);
  }
});

test("Starship is the tallest, as its text says", () => {
  const tallest = timeline.toSorted((a, b) => b.height - a.height)[0];
  expect(tallest.known).toBe("The tallest in this timeline");
});

test("heights are compared in one sentence", () => {
  const a = { id: "a", name: "A", height: 111 };
  const b = { id: "b", name: "B", height: 70 };
  const text = "A is about 41 metres taller than B. That is 1.6 times as tall.";
  expect(compareHeights(a, b)).toBe(text);
  expect(compareHeights(b, a)).toBe(text);
  expect(compareHeights(b, { ...a, height: 70.2 })).toMatch(/equally tall/);
  expect(compareHeights(b, { ...a, height: 71 })).toBe(
    "A is about 1 metre taller than B.",
  );
  expect(compareHeights(a, a)).toMatch(/two different/);
});

test("small details belong to a rocket and stay on it", () => {
  for (const [id, more] of Object.entries(details)) {
    const parts = drawings[id];
    expect(parts, id).toBeDefined();
    const top = Math.max(...parts.map((part) => part.top));
    for (const { y, size, text } of more.letters ?? []) {
      expect(y + (size * text.length) / 2, `${id}: ${text}`).toBeLessThan(top);
      expect(y - (size * text.length) / 2, `${id}: ${text}`).toBeGreaterThan(0);
    }
    for (const { to } of more.ducts ?? []) expect(to, id).toBeLessThan(top);
    for (const i of [...(more.halves ?? []), ...(more.frames ?? [])])
      expect(parts[i], id).toBeDefined();
  }
});
