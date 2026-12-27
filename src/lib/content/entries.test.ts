// @vitest-environment node
import { globSync, readFileSync } from "node:fs";
import { categories } from "@/lib/data/categories";
import { describe, expect, test } from "vitest";
import {
  entries,
  findDrawn,
  findEntry,
  getCategoryEntry,
  getEntry,
  zones,
} from "./entries";
import { parseText, plainText } from "./rich-text";

const words = (text: string) => plainText(text).split(/\s+/).length;

describe.each(entries.map((entry) => [entry.id, entry] as const))("%s", (_id, entry) => {
  test("has a one-sentence summary", () => {
    expect(entry.summary).toMatch(/^[^!?]+\.$/);
    expect(entry.summary.match(/\.(\s|$)/g)).toHaveLength(1);
  });

  test("has an explanation of 80 to 150 words", () => {
    const count = words(entry.explanation.join(" "));
    expect(count).toBeGreaterThanOrEqual(80);
    expect(count).toBeLessThanOrEqual(150);
  });

  test("links only to entries that exist, and not to itself", () => {
    const links = entry.explanation.flatMap(parseText).flatMap(({ id }) => id ?? []);
    expect(links.filter((id) => !getEntry(id) || id === entry.id)).toEqual([]);
  });
});

test("ids and live links are unique", () => {
  const all = entries.flatMap((entry) => [
    entry.id,
    ...(entry.launchLibraryIds ?? []).map((id) => `${entry.kind}:${id}`),
    ...(entry.matches ?? []),
  ]);
  expect(all.filter((value, index) => all.indexOf(value) !== index)).toEqual([]);
});

test("the three rockets for the first deep dives are present", () => {
  for (const id of ["saturn-v", "space-shuttle", "falcon-9"]) {
    expect(getEntry(id)?.kind).toBe("rocket");
  }
});

test("every satellite map category has an entry", () => {
  for (const id of Object.keys(categories)) expect(getCategoryEntry(id)).toBeDefined();
});

test("every term written in the code opens an entry", () => {
  const ids = globSync("src/**/*.tsx", { exclude: ["**/*.test.tsx"] }).flatMap((file) =>
    [...readFileSync(file, "utf8").matchAll(/(?:<Term\s+id|explain)="([^"]+)"/g)].map(
      (match) => match[1],
    ),
  );
  expect(ids.length).toBeGreaterThan(0);
  expect(ids.filter((id) => !getEntry(id))).toEqual([]);
});

test("live names find their entry", () => {
  const find = (...args: Parameters<typeof findEntry>) => findEntry(...args)?.id;
  expect(find({ kind: "rocket", id: 164, name: "Falcon 9 Block 5" })).toBe("falcon-9");
  expect(find({ kind: "provider", id: 31, name: "ISRO" })).toBe("isro");
  expect(find({ kind: "orbit", name: "Polar Orbit" })).toBe("polar-orbit");
  // Same number, other kind.
  expect(find({ kind: "provider", id: 164, name: "Nobody" })).toBeUndefined();
});

test("zones climb from the ground up, each with a source above the ground", () => {
  const heights = zones.map((zone) => zone.fromKm);
  expect(heights).toEqual(heights.toSorted((a, b) => a - b));
  expect(zones.filter((zone) => zone.fromKm > 0 && !zone.source)).toEqual([]);
});

test("text links are split from plain text", () => {
  expect(parseText("A [[rocket|big rocket]] in [[orbit]].")).toEqual([
    { text: "A " },
    { text: "big rocket", id: "rocket" },
    { text: " in " },
    { text: "orbit", id: "orbit" },
    { text: "." },
  ]);
});

test("shows our model only for the rocket it was made after", () => {
  expect(findDrawn({ id: 164, name: "Falcon 9" })?.id).toBe("falcon-9");
  expect(findDrawn({ id: 26, name: "Electron" })?.id).toBe("electron");
  expect(findDrawn({ id: 0, name: "A rocket nobody knows" })).toBeUndefined();
});
