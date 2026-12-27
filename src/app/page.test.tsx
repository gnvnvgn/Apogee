import { storyLinks } from "@/lib/story-links";
import { ExplainerProvider } from "@/components/explainer";
import { render, screen, within } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import Home from "./page";

// The live part waits for a request. It is tested in next-launch.test.tsx.
vi.mock("next/server", () => ({ connection: () => new Promise(() => {}) }));

test("the homepage leads to every flight while the next launch loads", async () => {
  render(<Home />, { wrapper: ExplainerProvider });
  expect((await screen.findByRole("heading", { level: 1 })).textContent).toBe(
    "Next lift-off",
  );
  expect(screen.getByText(/loading the next launch/i)).toBeTruthy();
  const doors = within(screen.getByRole("navigation", { name: "Discover" }));
  expect(
    doors
      .getAllByRole("link")
      .map((link) => [link.textContent, link.getAttribute("href")]),
  ).toEqual([
    ["Discover Mars", "/planets/mars"],
    ["Discover Nancy Grace Roman", "/telescopes/roman"],
    ["Build and fly a rocket", "/simulator"],
    ["Discover Saturn", "/planets/saturn"],
  ]);
  const flights = screen.getAllByRole("link", { name: /^start flight with/i });
  expect(flights.map((link) => link.getAttribute("href"))).toEqual(
    Object.values(storyLinks).flatMap((link) =>
      link?.href.startsWith("/rockets/") ? link.href : [],
    ),
  );
});
