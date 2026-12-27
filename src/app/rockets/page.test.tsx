import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { ExplainerProvider } from "@/components/explainer";
import { timeline } from "@/lib/content/entries";
import RocketsPage from "./page";

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
afterEach(cleanup);
const show = () => render(<RocketsPage />, { wrapper: ExplainerProvider });

test("every rocket has a link to its explanation and two sources", () => {
  show();
  const rows = within(screen.getByRole("table")).getAllByRole("row").slice(1);
  expect(rows).toHaveLength(timeline.length);
  for (const row of rows) expect(within(row).getAllByRole("link")).toHaveLength(3);
  const region = screen.getByRole("region", { name: "Rockets, side by side" });
  const names = within(region).getAllByRole("heading", { level: 2 });
  expect(names).toHaveLength(timeline.length);
  for (const name of names) expect(within(name).getByRole("link")).toBeTruthy();
});

test("every small rocket leads to its place in the row", () => {
  show();
  const links = within(screen.getByRole("navigation")).getAllByRole("link");
  expect(links).toHaveLength(timeline.length);
  expect(links[0].getAttribute("aria-label")).toBe("Sputnik rocket, 1957");
  for (const link of links) {
    expect(document.getElementById(link.getAttribute("href")!.slice(1))).toBeTruthy();
  }
});

test("every rocket has a link to its own page", () => {
  show();
  const pages = screen
    .getAllByRole("link")
    .map((link) => link.getAttribute("href"))
    .filter((href) => href?.startsWith("/rockets/"));
  expect(pages).toEqual(timeline.map(({ id }) => `/rockets/${id}`));
});

test("two rockets can be compared", () => {
  show();
  expect(screen.getByRole("status").textContent).toMatch(/^Saturn V is about 41 metres/);
  fireEvent.change(screen.getByLabelText("Second rocket"), {
    target: { value: "starship" },
  });
  expect(screen.getByRole("status").textContent).toMatch(
    /^Starship is about 13 metres taller than Saturn V/,
  );
});
