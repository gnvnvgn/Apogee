import { romanTiles } from "@/components/telescopes/sky-field";
import { readFileSync } from "node:fs";
import { expect, test, vi } from "vitest";
import { entries, hubbleStory, romanStory, telescopes, webbStory } from "./entries";
import { parseText } from "./rich-text";
import { wordMap } from "./word-map";

vi.mock("server-only", () => ({}));

/** Every value stored under this name, however deep. */
function collect(value: unknown, wanted: (key: string) => boolean): unknown[] {
  if (typeof value !== "object" || value === null) return [];
  return Object.entries(value).flatMap(([key, inside]) =>
    wanted(key) ? [inside] : collect(inside, wanted),
  );
}

const stories = [
  ["hubble", hubbleStory],
  ["webb", webbStory],
  ["roman", romanStory],
] as const;

test.each(stories)(
  "every fact about %s names sources that exist, and every source is used",
  (_, { sources, ...facts }) => {
    const used = collect(facts, (key) => /sources$/i.test(key)) as number[][];
    expect(used.length).toBeGreaterThan(8);
    expect(used.filter((numbers) => numbers.length === 0)).toEqual([]);
    expect([...new Set(used.flat())].toSorted((a, b) => a - b)).toEqual(
      sources.map((_, i) => i + 1),
    );
  },
);

test.each(stories)("links in the %s story lead to an explanation", (_, story) => {
  const ids = [...JSON.stringify(story).matchAll(/\[\[[^\]]+\]\]/g)].flatMap(([link]) =>
    parseText(link).map(({ id }) => id),
  );
  const known = new Set(entries.map(({ id }) => id));
  expect(ids.filter((id) => !id || !known.has(id))).toEqual([]);
});

test.each(stories)(
  "each part of %s that can be chosen is in its drawing",
  (id, story) => {
    const drawing = readFileSync(`src/components/telescopes/${id}-drawing.tsx`, "utf8");
    const drawn = [...drawing.matchAll(/data-part="(\w+)"/g)].map(([, part]) => part);
    expect(story.parts.map(({ part }) => part).toSorted()).toEqual(
      [...new Set(drawn)].toSorted(),
    );
  },
);

test("the comparison shows three telescopes that each have an explanation, by launch", () => {
  expect(telescopes.map(({ id }) => id)).toEqual(["hubble", "webb", "roman"]);
  const known = new Set(entries.map(({ id }) => id));
  expect(telescopes.filter(({ id }) => !known.has(id))).toEqual([]);
  const years = telescopes.map(({ since }) => Number(since));
  expect(years).toEqual(stories.map(([, { launched }]) => Number(launched.slice(0, 4))));
});

test("Roman's 18 squares cover 100 times one Hubble picture and do not overlap", () => {
  expect(romanTiles).toHaveLength(18);
  expect(romanTiles.reduce((sum, { size }) => sum + size ** 2, 0)).toBeCloseTo(100);
  const overlapping = romanTiles.filter((a, i) =>
    romanTiles.some(
      (b, j) => i < j && Math.abs(a.x - b.x) < a.size && Math.abs(a.y - b.y) < a.size,
    ),
  );
  expect(overlapping).toEqual([]);
});

test("the word map places every word apart from the others, with links both ways", () => {
  expect(wordMap).toHaveLength(entries.length);
  wordMap.forEach((word, i) => {
    for (const j of word.links) expect(wordMap[j].links).toContain(i);
    const nearest = Math.min(
      ...wordMap.map((other) =>
        other === word ? Infinity : Math.hypot(other.x - word.x, other.y - word.y),
      ),
    );
    expect(nearest).toBeGreaterThan(20);
  });
});
