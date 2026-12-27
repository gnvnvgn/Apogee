import type { CategoryId } from "@/lib/data/categories";
import { issOrbit } from "@/lib/orbit/iss.fixture";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { ExplainerProvider } from "../explainer";
import { type CategoryText, SatelliteMap } from "./satellite-map";

// The drawing itself is checked in a real browser. jsdom has no canvas.
vi.mock("next/dynamic", () => ({ default: () => () => null }));

const now = Date.parse("2026-12-25T15:12:00Z");
const text = { id: "satellite", name: "Group", summary: "About this group." };
const texts = {
  stations: text,
  starlink: text,
  gps: text,
  weather: text,
  debris: text,
  bright: text,
} satisfies Record<CategoryId, CategoryText>;

const starlink = [1, 2, 3].map((n) => ({
  ...issOrbit,
  OBJECT_NAME: `STARLINK-${n}`,
  NORAD_CAT_ID: n,
}));
let online = true;
// jsdom lays nothing out, so there is nothing to scroll to.
Element.prototype.scrollIntoView = () => {};
window.matchMedia ??= () => ({ matches: false }) as MediaQueryList;

beforeEach(() => {
  online = true;
  vi.useFakeTimers({ now, toFake: ["Date"] });
  vi.stubGlobal("fetch", async (url: string) => {
    if (!online) throw new Error("offline");
    const data = url.endsWith("starlink") ? starlink : [issOrbit];
    return Response.json({ status: "fresh", fetchedAt: now, data });
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});
const show = () => render(<SatelliteMap texts={texts} />, { wrapper: ExplainerProvider });
const open = (name: string) => fireEvent.click(screen.getByRole("tab", { name }));
const iss = () => screen.getByRole("region", { name: "International Space Station" });

test("the ISS panel shows a live position that matches NASA's", async () => {
  show();
  // NASA: 20.55 south, 93.22 east, 426.72 km.
  expect(await within(iss()).findByText("427 km")).toBeTruthy();
  expect(within(iss()).getByText(/^20\.\d° south, 93\.\d° east$/)).toBeTruthy();
  expect(within(iss()).getByText("Live")).toBeTruthy();
});

test("a paused globe is no longer called live", async () => {
  show();
  await within(iss()).findByText("Live");
  fireEvent.click(screen.getByRole("button", { name: "Pause" }));
  expect(within(iss()).queryByText("Live")).toBeNull();
  expect(within(iss()).getByText("Paused")).toBeTruthy();
});

test("a satellite can be found by name and opened without the globe", async () => {
  show();
  fireEvent.click(screen.getByLabelText("Starlink"));
  expect(await screen.findByText("3 objects on the globe.")).toBeTruthy();
  open("Find one");
  fireEvent.change(screen.getByRole("searchbox"), {
    target: { value: "link-2" },
  });
  fireEvent.click(screen.getByRole("button", { name: "STARLINK-2" }));
  const panel = screen.getByRole("region", { name: "STARLINK-2" });
  expect(within(panel).getByText("427 km")).toBeTruthy();
  open("Find one");
  fireEvent.change(screen.getByRole("searchbox"), { target: { value: "zzz" } });
  expect(screen.getByText("Nothing in this group has that name.")).toBeTruthy();
});

const issPasses = () =>
  screen.getByRole("list", { name: "Passes of The International Space Station" });

test("passes can be listed for the middle of the globe", async () => {
  show();
  await within(iss()).findByText("Live");
  open("Over your home");
  fireEvent.click(
    await screen.findByRole("button", { name: "Use the middle of the globe" }),
  );
  expect(within(issPasses()).getAllByRole("listitem").length).toBeGreaterThan(2);
  expect(screen.getByText(/^(in \d.*(h|min)|now)$/)).toBeTruthy();
});

test("a pass that has already begun is listed as going on now", async () => {
  show();
  fireEvent.click(
    await screen.findByRole("button", { name: "Show the ISS on the globe" }),
  );
  open("Over your home");
  fireEvent.click(screen.getByRole("button", { name: "Use the middle of the globe" }));
  expect(within(issPasses()).getAllByText(/going on now/i)).toHaveLength(1);
});

test("a place found by name gets its passes, and only our own server hears the name", async () => {
  const places = [
    {
      id: 1,
      name: "Rotterdam",
      area: "South Holland, Netherlands",
      latitude: 51.9,
      longitude: 4.5,
    },
    {
      id: 2,
      name: "Rotterdam",
      area: "New York, United States",
      latitude: 42.8,
      longitude: -74,
    },
  ];
  const asked: string[] = [];
  const satellites = fetch;
  vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
    asked.push(url);
    if (url !== "/api/places") return satellites(url);
    expect(JSON.parse(String(init?.body))).toEqual({ name: "Rotterdam" });
    return Response.json({ status: "ok", places });
  });
  show();
  await within(iss()).findByText("Live");
  open("Over your home");
  fireEvent.change(await screen.findByLabelText("Your town or city"), {
    target: { value: " Rotterdam " },
  });
  fireEvent.click(screen.getByRole("button", { name: "Find" }));
  fireEvent.click(await screen.findByRole("button", { name: /South Holland/ }));
  expect(within(issPasses()).getAllByRole("listitem").length).toBeGreaterThan(2);
  expect(screen.getByText("Over Rotterdam, South Holland, Netherlands")).toBeTruthy();
  expect(asked.every((url) => url.startsWith("/api/"))).toBe(true);
});

test("an unknown place and a failed search are explained", async () => {
  const satellites = fetch;
  let status = 200;
  vi.stubGlobal("fetch", async (url: string) =>
    url === "/api/places"
      ? Response.json({ status: "ok", places: [] }, { status })
      : satellites(url),
  );
  show();
  open("Over your home");
  const input = await screen.findByLabelText("Your town or city");
  fireEvent.change(input, { target: { value: "Qqqq" } });
  fireEvent.click(screen.getByRole("button", { name: "Find" }));
  expect(await screen.findByText(/no place with that name/)).toBeTruthy();
  status = 503;
  fireEvent.click(screen.getByRole("button", { name: "Find" }));
  expect(await screen.findByText(/cannot look up places right now/)).toBeTruthy();
});

test("a refused location is explained", async () => {
  vi.stubGlobal("navigator", {
    geolocation: { getCurrentPosition: (_: unknown, fail: () => void) => fail() },
  });
  show();
  open("Over your home");
  fireEvent.click(await screen.findByRole("button", { name: "Use my location" }));
  expect(screen.getByText(/did not get your location/i)).toBeTruthy();
});

test("missing data is said clearly and can be tried again", async () => {
  online = false;
  show();
  const retry = await screen.findByRole("button", { name: "Try again" });
  expect(screen.getAllByText(/not available right now/i).length).toBeGreaterThan(0);
  expect(screen.queryByText("Live")).toBeNull();
  online = true;
  fireEvent.click(retry);
  expect(await within(iss()).findByText("Live")).toBeTruthy();
});

test("the arrow keys go from tab to tab, and one block shows at a time", async () => {
  show();
  await within(iss()).findByText("Live");
  fireEvent.keyDown(screen.getByRole("tab", { name: "Where it is" }), {
    key: "ArrowLeft",
  });
  const last = screen.getByRole("tab", { name: "Find one" });
  expect(last.getAttribute("aria-selected")).toBe("true");
  expect(document.activeElement).toBe(last);
  expect(
    screen.queryByRole("region", { name: "International Space Station" }),
  ).toBeNull();
});
