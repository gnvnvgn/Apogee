import { render } from "@testing-library/react";
import { expect, test } from "vitest";
import { DataUpdated } from "./data-updated";

const text = (result: Parameters<typeof DataUpdated>[0]["result"]) =>
  render(<DataUpdated result={result} />).container.textContent;
const saved = { data: 1, fetchedAt: Date.UTC(2026, 11, 25, 21, 5) };

test("shows the date, and says so when data is old or missing", () => {
  expect(text({ status: "fresh", ...saved })).toBe(
    "Data last updated 25 December 2026 at 21:05 UTC.",
  );
  expect(text({ status: "stale", ...saved })).toMatch(/21:05 UTC\. .*out of date/);
  expect(text({ status: "unavailable" })).toMatch(/not available/);
});
