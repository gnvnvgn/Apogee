import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, test, vi } from "vitest";
import ElectronPage from "@/app/rockets/electron/page";
import FalconPage from "@/app/rockets/falcon-9/page";
import SaturnPage from "@/app/rockets/saturn-v/page";
import ShuttlePage from "@/app/rockets/space-shuttle/page";
import { ExplainerProvider } from "@/components/explainer";
import {
  electronStory,
  falconStory,
  getEntry,
  saturnStory,
  shuttleStory,
  timeline,
  zones,
} from "@/lib/content/entries";
import { parseText } from "@/lib/content/rich-text";
import { storyLinks } from "@/lib/story-links";
import { between, sharedBody } from "./choreography";
import { ElectronDrawing } from "./electron-drawing";
import { FalconDrawing } from "./falcon-drawing";
import { SaturnDrawing } from "./saturn-drawing";
import { ShuttleDrawing } from "./shuttle-drawing";
import { hold, skies } from "./sky";
import { sourceList } from "./story-end";
import { rulerTicks } from "./story-page";

vi.mock("server-only", () => ({}));
afterEach(cleanup);

const stories = [
  { story: saturnStory, Page: SaturnPage, Drawing: SaturnDrawing },
  { story: shuttleStory, Page: ShuttlePage, Drawing: ShuttleDrawing },
  { story: falconStory, Page: FalconPage, Drawing: FalconDrawing },
  { story: electronStory, Page: ElectronPage, Drawing: ElectronDrawing },
];

describe.each(stories)("$story.title", ({ story, Page, Drawing }) => {
  test("goes up once, and down at most once", () => {
    const heights = rulerTicks(story.beats).map(({ km }) => km);
    const top = heights.indexOf(Math.max(...heights));
    expect(heights.slice(0, top + 1)).toEqual(
      heights.slice(0, top + 1).toSorted((a, b) => a - b),
    );
    expect(heights.slice(top)).toEqual(heights.slice(top).toSorted((a, b) => b - a));
  });

  test("every height lies in its zone", () => {
    for (const { id, height, zone } of story.beats) {
      if (height === undefined) continue;
      const at = zones.findIndex((item) => item.id === zone);
      expect(height, id).toBeGreaterThanOrEqual(zones[at].fromKm);
      expect(height, id).toBeLessThan(zones[at + 1]?.fromKm ?? Infinity);
    }
  });

  test("every step has a drawing", () => {
    for (const state of ["parts", ...story.beats.map(({ state }) => state)]) {
      const { container } = render(<Drawing state={state} />);
      expect(container.querySelector("svg path"), state).toBeTruthy();
    }
  });

  test("every step hands a part of the rocket on to the next, so nothing jumps", () => {
    const states = ["parts", ...story.beats.map(({ state }) => state)];
    const drawings = states.map((state) =>
      render(<Drawing state={state} />).container.querySelector("svg")!,
    );
    drawings.slice(1).forEach((drawing, index) => {
      expect(sharedBody(drawings[index], drawing), states[index + 1]).toBeDefined();
    });
  });

  test("every source is used and every link leads to an entry", () => {
    const used = [
      ...story.introSources,
      ...story.stagesSources,
      ...story.noteSources,
      ...story.nextSources,
      ...[...story.stages, ...story.beats, ...story.facts].flatMap(
        ({ sources }) => sources,
      ),
    ];
    expect(new Set(used).size).toBe(story.sources.length);
    expect(Math.max(...used)).toBe(story.sources.length);
    const links = [
      story.intro,
      story.stagesIntro,
      ...story.next.map(({ text }) => text),
      ...[...story.stages, ...story.beats].flatMap(({ text }) => text),
    ].flatMap((text) => parseText(text).flatMap(({ id }) => id ?? []));
    // "[[space-telescope]]" would show the hyphen, so it needs its own words.
    for (const id of links.filter((id) => id.includes("-"))) {
      expect(JSON.stringify(story)).not.toContain(`[[${id}]]`);
    }
    expect(links.length).toBeGreaterThan(5);
    expect(links.filter((id) => !getEntry(id))).toEqual([]);
  });

  test("the page shows every step and a ruler that leads to it", () => {
    render(<Page />, { wrapper: ExplainerProvider });
    const ruler = screen.getByRole("navigation", { name: "Steps of the flight" });
    const links = within(ruler).getAllByRole("link");
    expect(links).toHaveLength(story.beats.length);
    links.forEach((link, index) => {
      // Every step says what happens there, also when its height is not known.
      expect(link.textContent).toContain(story.beats[index].status);
      expect(link.textContent).not.toMatch(/unknown/i);
    });
    for (const link of links) {
      expect(document.getElementById(link.getAttribute("href")!.slice(1))).toBeTruthy();
    }
    const { height } = timeline.find(({ id }) => id === story.id)!;
    expect(screen.getByText(`${height} m tall`)).toBeTruthy();
    expect(storyLinks[story.id]).toBeDefined();
  });

  test("no name is used twice, so links and scripts find the right step", () => {
    const { container } = render(<Page />, { wrapper: ExplainerProvider });
    const ids = [...container.querySelectorAll("[id]")].map(({ id }) => id);
    expect(ids.filter((id, index) => ids.indexOf(id) !== index)).toEqual([]);
  });

  test("the parts of the rocket can be chosen, in the text and in the drawing", () => {
    const { container } = render(<Page />, { wrapper: ExplainerProvider });
    const group = screen.getByRole("group", { name: story.stagesTitle });
    const choices = within(group).getAllByRole<HTMLInputElement>("radio");
    expect(choices.map(({ value }) => value)).toEqual([
      "",
      ...story.stages.map(({ part }) => part),
    ]);
    expect(choices[0].checked).toBe(true);
    const svg = container.querySelector<SVGSVGElement>("figure svg")!;
    // jsdom cannot measure drawings.
    Object.defineProperty(svg, "viewBox", {
      value: { baseVal: { x: 0, y: 0, width: 40, height: 80 } },
    });
    for (const { part, name } of story.stages) {
      const drawn = svg.querySelector<SVGGElement>(`[data-part="${part}"]`)!;
      expect(drawn, part).toBeTruthy();
      Object.assign(drawn, { getBBox: () => ({ x: 10, y: 10, width: 5, height: 20 }) });
      fireEvent.click(within(group).getByRole("radio", { name }));
      expect(drawn.hasAttribute("data-on")).toBe(true);
      expect(svg.querySelectorAll("[data-on]")).toHaveLength(1);
      // The same part again shows the whole rocket, and once more chooses it.
      fireEvent.click(drawn);
      expect(choices[0].checked).toBe(true);
      expect(svg.hasAttribute("data-picked")).toBe(false);
      fireEvent.click(drawn);
      expect(drawn.hasAttribute("data-on")).toBe(true);
    }
  });

  test("sources are one tap away at the end, not in the steps", () => {
    render(<Page />, { wrapper: ExplainerProvider });
    const { heightSource } = timeline.find(({ id }) => id === story.id)!;
    for (const { title } of story.beats) {
      const step = screen.getByRole("region", { name: title });
      expect(step.textContent).not.toMatch(/Sources?:/);
      expect(step.querySelector('a[href^="http"]')).toBeNull();
    }
    expect(screen.queryByRole("heading", { name: "Where this comes from" })).toBeNull();
    const list = document.getElementById("all-sources")!;
    const shown = [...list.querySelectorAll("a")].map((link) => link.href);
    const expected = sourceList(story).map(({ url }) => new URL(url).href);
    expect(shown).toEqual(expected);
    expect(shown).toContain(new URL(heightSource.url).href);
    expect(shown.length).toBeGreaterThanOrEqual(story.sources.length);
  });

  test("the figures at the end are the ones from the steps", () => {
    const told = JSON.stringify([story.beats, story.stages, story.intro]).toLowerCase();
    const words: Record<string, string> = { 3: "three", 5: "five", 9: "nine" };
    for (const { value, label } of story.facts) {
      const plain = Number(value.replace(",", ""));
      const known =
        story.beats.some(
          ({ height, speed }) => Math.round(height ?? 0) === plain || speed === plain,
        ) || new RegExp(`\\b(${value}|${words[value] ?? value})\\b`).test(told);
      expect(known, `${value}: ${label}`).toBe(true);
    }
  });

  test("the end leads to the other stories and marks this one", () => {
    render(<Page />, { wrapper: ExplainerProvider });
    const others = screen.getByRole("region", { name: "Follow another rocket" });
    const hrefs = within(others)
      .getAllByRole("link")
      .map((link) => link.getAttribute("href"));
    const expected = stories
      .filter((other) => other.story.id !== story.id)
      .map((other) => storyLinks[other.story.id]!.href);
    expect(hrefs.toSorted()).toEqual([...expected, "/rockets"].toSorted());
    expect(others.querySelectorAll('[aria-current="page"]')).toHaveLength(1);
  });

  test("figures that count up already hold their real value for everybody else", () => {
    const { container } = render(<Page />, { wrapper: ExplainerProvider });
    const figures = [...container.querySelectorAll<HTMLElement>("[data-count]")];
    expect(figures.length).toBeGreaterThan(5);
    for (const figure of figures) {
      const value = Math.round(Number(figure.dataset.value)).toLocaleString("en-GB");
      expect(figure.textContent).toBe(value);
      expect(figure.previousElementSibling!.textContent).toBe(value);
      expect(figure.getAttribute("aria-hidden")).toBe("true");
    }
  });
});

const beat = (story: typeof saturnStory, id: string) =>
  story.beats.find((beat) => beat.id === id)!;

test("Saturn V matches NASA's table after conversion", () => {
  // Nautical miles and feet per second, from Apollo by the Numbers.
  const nasa: Record<string, [number, number]> = {
    sound: [4.236, 1054.1],
    pressure: [7.326, 1653.4],
    "first-stage": [35.701, 7851.9],
    "second-stage": [101.142, 21368.2],
    orbit: [103.176, 24243.9],
    "to-the-moon": [180.581, 35545.6],
  };
  for (const [id, [miles, feet]] of Object.entries(nasa)) {
    expect(beat(saturnStory, id).height, id).toBeCloseTo(miles * 1.852, 0);
    expect(beat(saturnStory, id).speed, id).toBeCloseTo(feet * 1.09728, -1);
  }
});

test("the shuttle matches NASA's flight plan after conversion", () => {
  // Feet and feet per second, from the STS-31 press kit.
  const nasa: Record<string, [number, number]> = {
    pressure: [25972, 1155],
    boosters: [159670, 4145],
    tank: [361988, 24768],
  };
  for (const [id, [height, speed]] of Object.entries(nasa)) {
    const step = beat(shuttleStory, id);
    expect(step.basis, id).toBe("planned");
    expect(step.height, id).toBeCloseTo(height * 0.0003048, 0);
    expect(step.speed, id).toBeCloseTo(speed * 1.09728, -1);
  }
  // Nautical miles for Hubble's release, knots for the landing.
  expect(beat(shuttleStory, "hubble").height).toBeCloseTo(332 * 1.852, 0);
  expect(beat(shuttleStory, "landing").speed).toBeCloseTo(180 * 1.852, 0);
});

test("the shuttle's times match the clock times in NASA's report", () => {
  // Day of the year and time, from the STS-31 mission report.
  const at = (day: number, clock: string) =>
    Date.parse(`1990-01-01T${clock}Z`) + day * 864e5;
  const liftOff = at(114, "12:33:51");
  const events: Record<string, number> = {
    pressure: at(114, "12:34:43"),
    boosters: at(114, "12:35:57"),
    hubble: at(115, "19:37:51"),
    entry: at(119, "13:19:29"),
    glide: at(119, "13:43:36"),
    landing: at(119, "13:49:56"),
  };
  const sizes: Record<string, number> = {
    day: 864e5,
    hour: 36e5,
    minute: 6e4,
    second: 1e3,
  };
  for (const [id, time] of Object.entries(events)) {
    const words = beat(shuttleStory, id).time;
    const parts = [...words.matchAll(/(\d+) (day|hour|minute|second)/g)];
    const shown = parts.reduce(
      (sum, [, count, unit]) => sum + Number(count) * sizes[unit],
      0,
    );
    // The last unit is rounded.
    const last = sizes[parts.at(-1)![2]];
    expect(Math.abs(shown - (time - liftOff)), id).toBeLessThanOrEqual(last / 2);
  }
});

test("the Falcon 9 on this page looks like the one that flew", () => {
  const words = (state: string) =>
    render(<FalconDrawing state={state} />).container.textContent;
  expect(words("parts")).toContain("SPACEX");
  // The nose cone is left blank.
  expect(words("parts")).not.toMatch(/orbcomm/i);
  expect(words("re-entry")).toContain("Grid fins");
  expect(words("landing")).toContain("Landing legs");
});

test("a figure that was not measured on this flight says so", () => {
  render(<ShuttlePage />, { wrapper: ExplainerProvider });
  const text = (name: string) => screen.getByRole("region", { name }).textContent;
  expect(text("The tank falls away")).toContain("Planned height and speed");
  expect(text("The hottest part")).toContain("not measured on this flight");
  expect(text("The hottest part")).toContain("Time before landing");
  expect(text("Wheels on the runway")).not.toContain("not measured");
});

test("the Falcon 9 story says which heights are not known and which times were planned", () => {
  render(<FalconPage />, { wrapper: ExplainerProvider });
  const text = (name: string) => screen.getByRole("region", { name }).textContent;
  const unknown = falconStory.beats.filter(({ height }) => height === undefined);
  expect(unknown.map(({ id }) => id)).toEqual(["pressure", "turn", "re-entry"]);
  for (const { title } of unknown) {
    expect(text(title)).toContain("we found no reliable figure");
    expect(text(title)).not.toMatch(/\d km up/);
    expect(text(title)).toContain("(planned)");
  }
  // The step only shows the figure; the table says that it was planned.
  expect(text("The highest point")).not.toContain("not measured");
  expect(text("Step by step")).toMatch(/200 km planned/);
  // SpaceX's plan and the height reported for the split.
  expect(beat(falconStory, "separation").time).toBe("2 minutes 24 seconds");
  expect(beat(falconStory, "separation").height).toBe(80);
});

test("the Electron story marks what was expected and gives no height it does not know", () => {
  render(<ElectronPage />, { wrapper: ExplainerProvider });
  const text = (name: string) => screen.getByRole("region", { name }).textContent;
  const unknown = electronStory.beats.filter(({ height }) => height === undefined);
  expect(unknown.map(({ id }) => id)).toEqual(["separation", "top", "fall"]);
  for (const { title } of unknown) {
    expect(text(title)).toContain("we found no reliable figure");
    expect(text(title)).not.toMatch(/\d km up/);
  }
  expect(text("Falling without brakes")).toContain("4 to 7");
  expect(text("Falling without brakes")).toContain("Planned speed, not measured");
  expect(text("Step by step")).toMatch(/13 km planned/);
  expect(text("Caught")).toContain("About 15 minutes");
  // 6,500 feet and 10 metres a second, as reported.
  expect(beat(electronStory, "catch").height).toBe(Math.round((6500 * 0.3048) / 1000));
  expect(beat(electronStory, "catch").speed).toBe((10 * 3600) / 1000);
});

test("movement is only added for people who did not ask for less of it", () => {
  const css = readFileSync("src/components/story/drawing.module.css", "utf8");
  // The script sets data-motion, and only without a wish for less motion.
  const rules = css.matchAll(/([^{}]+)\{[^{}]*animation: [^{}]*\}/g);
  const selectors = [...rules].flatMap(([, selector]) => selector.trim().split(/,\s*/));
  expect(selectors.length).toBeGreaterThan(4);
  for (const selector of selectors) expect(selector).toContain("[data-motion]");
  // Without the script every drawing stands in its final state.
  expect(css).not.toMatch(/var\(--p\)/);
  const script = readFileSync("src/components/story/flight.tsx", "utf8");
  expect(script).toContain("(prefers-reduced-motion: no-preference)");
  const wish = vi.spyOn(window, "matchMedia").mockImplementation(
    () =>
      ({
        matches: false,
        addEventListener() {},
        removeEventListener() {},
      }) as unknown as MediaQueryList,
  );
  const { container } = render(<FalconPage />, { wrapper: ExplainerProvider });
  expect(container.querySelector("[data-motion]")).toBeNull();
  expect(screen.queryByRole("button", { name: "Pause effects" })).toBeNull();
  wish.mockRestore();
});

test("text can be read on every sky", () => {
  const light = (hex: string) => {
    const [r, g, b] = [1, 3, 5]
      .map((start) => parseInt(hex.slice(start, start + 2), 16) / 255)
      .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const contrast = (a: string, b: string) => (light(a) + 0.05) / (light(b) + 0.05);
  const all = [...Object.values(skies.day), ...Object.values(skies.night), skies.heat];
  for (const colour of all.flat()) {
    expect(contrast("#f4f8fa", colour), colour).toBeGreaterThan(4.5);
    expect(contrast("#e2ebf0", colour), colour).toBeGreaterThan(4.5);
    // The same with the highlighter behind the text: 12% white over the sky.
    const lit = [1, 3, 5].map((start) => {
      const value = parseInt(colour.slice(start, start + 2), 16);
      return Math.round(value + (255 - value) * 0.12)
        .toString(16)
        .padStart(2, "0");
    });
    expect(contrast("#e2ebf0", `#${lit.join("")}`), colour).toBeGreaterThan(4.5);
  }
});

test("the sky rests during a step and changes between two steps", () => {
  expect(hold(2)).toBe(2);
  expect(hold(2.25)).toBe(2);
  expect(hold(2.5)).toBeCloseTo(2.5);
  expect(hold(2.75)).toBe(3);
});

test("a rocket turns the short way round between two steps", () => {
  const pose = { x: 0, y: 0, scale: 1 };
  const degrees = (value: number) => (value * Math.PI) / 180;
  const half = between(
    { ...pose, angle: degrees(170) },
    { x: 100, y: 40, scale: 4, angle: degrees(-170) },
    0.5,
  );
  expect(half.angle).toBeCloseTo(Math.PI);
  expect(half).toMatchObject({ x: 50, y: 20, scale: 2 });
});
