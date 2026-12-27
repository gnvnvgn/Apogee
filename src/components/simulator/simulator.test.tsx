import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import SimulatorPage from "@/app/simulator/page";
import { clearLog } from "@/components/simulator/use-log";
import { ExplainerProvider } from "@/components/explainer";

beforeEach(() => {
  vi.useFakeTimers({
    toFake: [
      "performance",
      "requestAnimationFrame",
      "cancelAnimationFrame",
      "setTimeout",
      "clearTimeout",
    ],
  });
  vi.stubGlobal("scrollTo", () => {});
});
afterEach(() => {
  clearLog();
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const open = () => render(<SimulatorPage />, { wrapper: ExplainerProvider });
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const pass = (ms: number) => act(() => vi.advanceTimersByTime(ms));

test("says that it is a game, and names its sources", () => {
  open();
  expect(screen.getByText(/this is a game/i)).toBeTruthy();
  expect(
    screen.getByRole("link", { name: "Ideal rocket equation", hidden: true }),
  ).toBeTruthy();
});

const tab = (name: RegExp) => fireEvent.click(screen.getByRole("tab", { name }));

test("tells whether the rocket you build can fly", () => {
  open();
  expect(screen.getByRole("heading", { name: "Can reach orbit" })).toBeTruthy();
  tab(/^Main stage/);
  // One engine is not enough for the large tank.
  fireEvent.click(screen.getByRole("radio", { name: "1" }));
  expect(screen.getByRole("heading", { name: "Too heavy to lift off" })).toBeTruthy();
  tab(/^Real rockets/);
  fireEvent.click(button("Light"));
  expect(screen.getByRole("heading", { name: "Can reach orbit" })).toBeTruthy();
});

test("the parts are tabs that work with the arrow keys", () => {
  open();
  const first = screen.getByRole("tab", { name: /^Real rockets/ });
  fireEvent.click(first);
  fireEvent.keyDown(first, { key: "ArrowRight" });
  const next = screen.getByRole("tab", { name: /^Cargo/ });
  expect(next.getAttribute("aria-selected")).toBe("true");
  expect(first.getAttribute("tabindex")).toBe("-1");
  expect(screen.getByRole("tabpanel", { name: /^Cargo/ })).toBeTruthy();
});

test("flies without 3D, and asks before it stops the engines too early", () => {
  open();
  fireEvent.click(button(/go to launch/i));
  fireEvent.click(button(/start the main engines/i));
  pass(9_000);
  expect(screen.getAllByText(/^T\+0:0/).length).toBeGreaterThan(1);
  expect(screen.getAllByText("Lift-off").length).toBeGreaterThan(0);
  expect(screen.getByText(/go straight up first/i)).toBeTruthy();

  fireEvent.click(button(/^Main engine cut-off/));
  expect(button(/Too early! Press again/)).toBeTruthy();
  pass(3_200);
  expect(screen.queryByRole("button", { name: /Too early/ })).toBeNull();

  fireEvent.keyDown(window.document.body, { key: "d" });
  expect(screen.getByRole("slider", { name: /course/i })).toHaveProperty("value", "2");
  fireEvent.click(button("Stop"));
  expect(screen.getByRole("tablist", { name: "Parts of your rocket" })).toBeTruthy();
});

test("the computer flies to orbit and lands the booster of the Falcon 9", () => {
  open();
  fireEvent.click(button("Build a copy of Falcon 9"));
  fireEvent.click(button(/go to launch/i));
  fireEvent.click(button("Computer"));
  fireEvent.click(button(/start the main engines/i));
  fireEvent.click(button("10×"));
  pass(75_000);
  expect(screen.getByRole("heading", { name: "Mission accomplished" })).toBeTruthy();
  expect(screen.getByText(/challenge done: stay up/i)).toBeTruthy();
  expect(screen.getByText("Main engine cut-off")).toBeTruthy();

  fireEvent.click(button(/land the booster/i));
  pass(150_000);
  expect(screen.getByRole("heading", { name: "The booster has landed" })).toBeTruthy();
  expect(screen.getByText(/challenge done: bring it back/i)).toBeTruthy();
  fireEvent.click(button("Change the rocket"));
  expect(screen.getByText(/of 10 done/)).toBeTruthy();
}, 30_000);

test("the computer flies Saturn V to the Moon, lands, and you step outside", () => {
  open();
  expect(screen.getByText("Moon Landing")).toBeTruthy();
  fireEvent.click(button(/Build a copy of Saturn V/));
  fireEvent.click(button(/go to launch/i));
  fireEvent.click(button("Computer"));
  fireEvent.click(button(/start the main engines/i));
  fireEvent.click(button("10×"));
  for (let i = 0; i < 120 && !screen.queryByText("Three days later"); i++) pass(1_000);
  expect(screen.getByText("In orbit around the Moon")).toBeTruthy();
  for (let i = 0; i < 40 && screen.queryByText("Three days later"); i++) pass(1_000);

  expect(screen.getByRole("heading", { name: "Landing on the Moon" })).toBeTruthy();
  fireEvent.click(button("Computer"));
  fireEvent.click(button("10×"));
  const out = /^Step outside/;
  for (let i = 0; i < 160 && !screen.queryByRole("button", { name: out }); i++)
    pass(1_000);
  fireEvent.click(button(out));
  pass(40_000);
  expect(screen.getByRole("heading", { name: "You walked on the Moon" })).toBeTruthy();
  expect(screen.getByText(/challenge done: moonwalker/i)).toBeTruthy();
}, 30_000);

test("rebuilds a real rocket and links to the page about it", () => {
  open();
  fireEvent.click(button("Build a copy of Electron"));
  const copy = button("Build a copy of Electron");
  expect(copy.getAttribute("aria-pressed")).toBe("true");
  expect(screen.getByRole("heading", { name: "Can reach orbit" })).toBeTruthy();
  const links = screen.getAllByRole("link").map((link) => link.getAttribute("href"));
  expect(links).toContain("/rockets/electron");
  // A small change makes it your own.
  tab(/^Boosters/);
  fireEvent.click(screen.getByRole("radio", { name: /^2/ }));
  tab(/^Real rockets/);
  expect(button("Build a copy of Electron").getAttribute("aria-pressed")).toBe("false");
});
