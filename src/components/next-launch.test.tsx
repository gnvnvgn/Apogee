import type { Launch } from "@/lib/data/launches";
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { ExplainerProvider } from "./explainer";
import { NextLaunch, UpNext } from "./next-launch";

const now = Date.parse("2026-12-26T10:00:00Z");
const launch: Launch = {
  id: "a",
  sourceUrl: "https://example.com/",
  name: "Falcon 9 | Test",
  status: { id: 1, name: "Go for Launch", description: "" },
  lastUpdated: "2026-12-26T09:00:00Z",
  time: "2026-12-26T10:00:03Z",
  precision: { name: "Second", description: "" },
  windowStart: null,
  windowEnd: null,
  provider: { id: 121, name: "SpaceX", type: null },
  rocket: { id: 164, name: "Falcon 9 Block 5" },
  mission: { name: "Unknown Payload", type: "Unknown", description: null, orbit: null },
  pad: {
    name: "Unknown Pad",
    location: "Somewhere",
    timeZone: null,
    country: null,
    latitude: null,
    longitude: null,
  },
  image: null,
  maker: null,
  build: {
    height: null,
    width: null,
    mass: null,
    firstFlight: null,
    flights: null,
    successes: null,
  },
  boosters: [],
  thisYear: { here: null, world: null },
};

const show = (changes: Partial<Launch> = {}) =>
  render(
    <NextLaunch
      now={now}
      result={{ status: "fresh", fetchedAt: now, data: [{ ...launch, ...changes }] }}
    />,
    { wrapper: ExplainerProvider },
  );
const clock = () => screen.getByRole("timer").textContent?.trim();

beforeEach(() => void vi.useFakeTimers({ now }));
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

test("counts down each second and says so when the time has passed", () => {
  show();
  expect(clock()).toBe("00 hours 00 minutes 03 seconds");
  act(() => vi.advanceTimersByTime(1000));
  expect(clock()).toBe("00 hours 00 minutes 02 seconds");
  act(() => vi.advanceTimersByTime(2000));
  expect(screen.queryByRole("timer")).toBeNull();
  expect(screen.getByText(/planned lift-off time has passed/i)).toBeTruthy();
});

test("a time known to the hour gets no minutes and an explanation", () => {
  show({
    time: "2026-12-26T15:10:00Z",
    precision: { name: "Hour", description: "" },
  });
  expect(clock()).toBe("In about 5 hours");
  expect(screen.getByText(/only known to about an hour/i)).toBeTruthy();
});

test("names can be opened, and missing names are not passed off as names", () => {
  show();
  for (const name of ["Falcon 9 Block 5", "SpaceX", "Go for Launch"]) {
    expect(screen.getByRole("link", { name, hidden: true })).toBeTruthy();
  }
  expect(screen.getByText("Mission name not known")).toBeTruthy();
  expect(screen.getByText("Somewhere")).toBeTruthy();
  expect(screen.queryByText(/unknown/i)).toBeNull();
  expect(
    screen.getByRole("link", { name: "Launch Library 2", hidden: true }),
  ).toBeTruthy();
  expect(screen.getByText(/data last updated/i)).toBeTruthy();
});

test("notes and sources are one button away", () => {
  show();
  const button = screen.getByRole("button", { name: "About this countdown" });
  const note = document.getElementById(button.getAttribute("popovertarget")!);
  expect(note?.textContent).toMatch(/launch library 2/i);
  expect(note?.textContent).toMatch(/data last updated/i);
});

test("says so in plain sight when the data is old", () => {
  render(
    <NextLaunch now={now} result={{ status: "stale", fetchedAt: now, data: [launch] }} />,
    { wrapper: ExplainerProvider },
  );
  const warnings = screen.getAllByText(/may be out of date/i);
  expect(warnings.some((warning) => !warning.closest("[popover]"))).toBe(true);
});

test("the launches after that leave out the next one and those in the past", () => {
  const later = (id: string, time: string) => ({
    ...launch,
    id,
    time,
    mission: { ...launch.mission!, name: id },
  });
  const data = [
    later("Third", "2026-12-28T10:00:00Z"),
    later("Past", "2026-12-25T10:00:00Z"),
    later("Next", "2026-12-26T12:00:00Z"),
    later("Second", "2026-12-27T10:00:00Z"),
  ];
  render(<UpNext now={now} result={{ status: "fresh", fetchedAt: now, data }} />, {
    wrapper: ExplainerProvider,
  });
  const names = screen
    .getAllByRole("listitem")
    .map((row) => row.querySelector('a[href^="/launches/"]')?.textContent);
  expect(names).toEqual(["Second", "Third"]);
});

test("says so when there is no launch or no data", () => {
  show({ precision: { name: "Month", description: "" } });
  expect(screen.getByText(/no launch in our list has a confirmed time/i)).toBeTruthy();
  cleanup();
  render(<NextLaunch now={now} result={{ status: "unavailable" }} />);
  expect(screen.getByText(/not available right now/i)).toBeTruthy();
  expect(screen.queryByRole("timer")).toBeNull();
});
