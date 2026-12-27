import type { Launch } from "@/lib/data/launches";
import { whenOptions } from "@/lib/launch-filters";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { ExplainerProvider } from "../explainer";
import { type LaunchItem, LaunchList } from "./launch-list";
import { LaunchRow } from "./launch-row";

const query = vi.hoisted(() => ({ current: "" }));
vi.mock("next/navigation", () => ({
  usePathname: () => "/launches",
  useSearchParams: () => new URLSearchParams(query.current),
}));

const now = Date.parse("2026-12-26T10:00:00Z");
const item = (id: string, who: string, day: number | null): LaunchItem => ({
  id,
  facts: { who, where: "US", mission: "Tourism", day },
  row: <span>{id}</span>,
});
const items = [item("Alpha", "1", now), item("Beta", "2", now), item("Gamma", "1", null)];
const options = {
  when: whenOptions,
  who: [
    { value: "1", label: "One" },
    { value: "2", label: "Two" },
  ],
  where: [],
  mission: [],
};
const list = () => render(<LaunchList items={items} options={options} now={now} />);
const status = () => screen.getByRole("status").textContent;

beforeEach(() => {
  query.current = "";
  window.history.replaceState(null, "", "/launches");
});
afterEach(cleanup);

test("choosing a filter narrows the list, says how many are left and can be shared", () => {
  list();
  expect(status()).toBe("Showing 3 of 3 launches.");
  fireEvent.change(screen.getByLabelText("Launched by"), { target: { value: "2" } });
  expect(status()).toBe("Showing 1 of 3 launches.");
  expect(screen.getByText("Beta")).toBeTruthy();
  expect(screen.queryByText("Alpha")).toBeNull();
  expect(screen.queryByRole("heading", { name: "Only a rough date" })).toBeNull();
  expect(window.location.search).toBe("?who=2");
});

test("an empty result says so and the filters can be cleared", () => {
  query.current = "who=2&when=rough";
  list();
  expect(status()).toBe("No launch matches these filters.");
  fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
  expect(status()).toBe("Showing 3 of 3 launches.");
  expect(window.location.search).toBe("");
  expect(document.activeElement).toBe(screen.getByLabelText("When"));
});

const launch: Launch = {
  id: "a",
  sourceUrl: "https://example.com/a",
  name: "Falcon 9 | Test",
  status: { id: 1, name: "Go for Launch", description: "" },
  lastUpdated: "2026-12-26T09:00:00Z",
  time: "2026-12-29T10:00:00Z",
  precision: { name: "Second", description: "" },
  windowStart: null,
  windowEnd: null,
  provider: { id: 121, name: "SpaceX", type: null },
  rocket: { id: 164, name: "Falcon 9 Block 5" },
  mission: { name: "Demo", type: "Unknown", description: "A test.", orbit: null },
  pad: {
    name: "Pad",
    location: "Here",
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
const row = (changes: Partial<Launch> = {}) =>
  render(<LaunchRow launch={{ ...launch, ...changes }} articles={[]} now={now} />, {
    wrapper: ExplainerProvider,
  });

test("a launch shows its countdown, mission, source and open names", () => {
  row();
  expect(screen.getByRole("heading", { name: "Demo" })).toBeTruthy();
  expect(screen.getByText("in 3 days")).toBeTruthy();
  expect(screen.getByRole("timer", { hidden: true })).toBeTruthy();
  expect(screen.getByText("A test.")).toBeTruthy();
  const source = screen.getByText("this launch in Launch Library 2");
  expect(source.getAttribute("href")).toBe("https://example.com/a");
});

test("a missing description is not confused with a missing mission", () => {
  const mission = {
    name: "Demo",
    type: "Unknown",
    description: "Details TBD.",
    orbit: null,
  };
  row({ mission });
  expect(screen.getByText(/does not describe this mission yet/i)).toBeTruthy();
  cleanup();
  row({ mission: { ...mission, name: "Unknown Payload" } });
  expect(screen.getByText(/do not know yet what this rocket will carry/i)).toBeTruthy();
});

test("a launch known only to the day never claims its time has passed", () => {
  row({ time: "2026-12-26T00:00:00Z", precision: { name: "Day", description: "" } });
  expect(screen.queryByText(/has passed/i)).toBeNull();
  expect(screen.queryByRole("timer", { hidden: true })).toBeNull();
  expect(screen.getByText(/exact time is not known yet/i)).toBeTruthy();
});
