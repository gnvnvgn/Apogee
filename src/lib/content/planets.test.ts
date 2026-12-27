// @vitest-environment node
import { existsSync } from "node:fs";
import { clockText, between, standing } from "@/components/planets/flight";
import {
  ageOn,
  degreesText,
  farText,
  timeText,
  weightOn,
} from "@/components/planets/sums";
import { describe, expect, test } from "vitest";
import { getEntry, planets } from "./entries";
import { parseText } from "./rich-text";

test("the eight planets stand in order from the Sun", () => {
  expect(planets.map(({ id }) => id)).toEqual([
    "mercury",
    "venus",
    "earth",
    "mars",
    "jupiter",
    "saturn",
    "uranus",
    "neptune",
  ]);
  const far = planets.map(({ figures }) => figures.distance);
  expect(far).toEqual(far.toSorted((a, b) => a - b));
});

test("the sharp maps for large screens exist", () => {
  const sharp = ["mercury", "venus", "earth", "mars", "jupiter", "saturn"];
  const files = sharp.map((id) => `${id}-4096`);
  files.push(...sharp.slice(0, 4).map((id) => `${id}-8192`));
  expect(files.filter((file) => !existsSync(`public/planets/${file}.webp`))).toEqual([]);
});

describe.each(planets.map((planet) => [planet.id, planet] as const))(
  "%s",
  (id, planet) => {
    const parts = [
      { sources: planet.introSources, text: planet.intro },
      planet.size,
      planet.day,
      ...planet.inside.layers,
      ...planet.places,
      ...planet.visits,
    ];

    test("has an explanation, a map and a page at NASA", () => {
      expect(getEntry(id)?.kind).toBe("planet");
      for (const size of [1024, 2048]) {
        expect(existsSync(`public/planets/${id}-${size}.webp`)).toBe(true);
      }
      expect(planet.link).toMatch(/^https:\/\/science\.nasa\.gov\//);
    });

    test("every text has a source that exists, and every source is used", () => {
      const used = parts.flatMap(({ sources }) => sources);
      expect(used.filter((number) => !planet.sources[number - 1])).toEqual([]);
      expect(planet.sources.filter((_, i) => !used.includes(i + 1))).toEqual([]);
    });

    test("links in texts lead somewhere", () => {
      const links = parts
        .flatMap(({ text }) => parseText(text))
        .flatMap((x) => x.id ?? []);
      expect(links.filter((link) => !getEntry(link))).toEqual([]);
    });

    test("the layers grow from the middle to the surface", () => {
      const edges = planet.inside.layers.map(({ to }) => to);
      expect(edges).toEqual(edges.toSorted((a, b) => a - b));
    });
  },
);

test("the layers of Earth match the thickness in the source", () => {
  const earth = planets[2];
  const radius = earth.figures.diameter / 2;
  const [inner, outer] = earth.inside.layers.map(({ to }) => to * radius);
  expect(Math.abs(inner - 1221)).toBeLessThan(30);
  expect(Math.abs(outer - inner - 2300)).toBeLessThan(40);
});

test("weight and age are worked out from gravity and the length of a year", () => {
  expect(weightOn(60, 3.7)).toBeCloseTo(22.65, 2);
  expect(ageOn(10, 365.2)).toBe(10);
  expect(ageOn(30, 4331)).toBeCloseTo(2.53, 2);
});

test("figures read easily", () => {
  expect(timeText(9.9)).toBe("9.9 hours");
  expect(timeText(4222.6)).toBe("176 days");
  expect(timeText(4331 * 24)).toBe("11.9 years");
  expect(farText(57.9)).toBe("57.9 million km");
  expect(farText(1432)).toBe("1.43 billion km");
  expect(degreesText(-65)).toBe("−65 °C");
  expect(clockText(12, 24)).toBe("12.0 hours");
  expect(clockText(2400, 4222)).toBe("100 Earth days");
});

test("a planet that is tipped over turns the other way", () => {
  expect(standing(planets[1].figures).way).toBe(-1);
  expect(standing(planets[1].figures).tilt).toBeCloseTo(2.6);
  expect(standing(planets[6].figures).tilt).toBeCloseTo(82.2);
  expect(standing(planets[2].figures)).toEqual({ tilt: 23.4, way: 1 });
});

test("the tour rests on every place", () => {
  expect(between(1 / 6, 3)).toMatchObject({ from: 0, share: 0 });
  expect(between(1 / 2, 3)).toMatchObject({ from: 1, share: 0 });
  expect(between(5 / 6, 3)).toMatchObject({ to: 2, share: 1 });
});
