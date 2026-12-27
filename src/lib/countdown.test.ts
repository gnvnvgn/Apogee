// @vitest-environment node
import type { Launch } from "@/lib/data/launches";
import { expect, test } from "vitest";
import { findNextLaunch, roughTimeLeft, splitTime } from "./countdown";

const now = Date.parse("2026-12-26T10:00:00Z");
const launch = (id: string, time: string, precision: string | null, status = 1) =>
  ({
    id,
    time,
    precision: precision && { name: precision, description: "" },
    status: { id: status, name: "", description: "" },
  }) as Launch;
const show = (ms: number, exact: Parameters<typeof splitTime>[1]) =>
  splitTime(ms, exact)
    .map(({ value, unit }) => `${value} ${unit}`)
    .join(" ");

test("picks the earliest launch that is still to come and has a known time", () => {
  const found = findNextLaunch(
    [
      launch("past", "2026-12-26T09:00:00Z", "Second"),
      launch("only-the-day", "2026-12-26T12:00:00Z", "Day"),
      launch("no-precision", "2026-12-26T12:00:00Z", null),
      launch("rough-guess", "2026-12-26T12:00:00Z", "Hour", 2),
      launch("on-hold", "2026-12-26T12:00:00Z", "Minute", 5),
      launch("later", "2026-12-28T12:00:00Z", "Second"),
      launch("next", "2026-12-27T12:00:00Z", "Minute", 8),
    ],
    now,
  );
  expect(found?.launch.id).toBe("next");
  expect(found?.exact).toBe("minute");
  expect(findNextLaunch([], now)).toBeUndefined();
});

test("never shows a finer unit than the launch time is known to", () => {
  const ms = ((2 * 24 + 3) * 3600 + 4 * 60 + 5) * 1000 + 600;
  expect(show(ms, "second")).toBe("2 days 3 hours 4 minutes 5 seconds");
  expect(show(ms, "minute")).toBe("2 days 3 hours 4 minutes");
  expect(show(ms, "hour")).toBe("2 days 3 hours");
});

test("rounds rough times to the nearest hour and leaves out zero days", () => {
  expect(show(108 * 60_000, "hour")).toBe("2 hours");
  expect(show(10 * 60_000, "hour")).toBe("1 hour");
  expect(show(23.8 * 3_600_000, "hour")).toBe("1 day 0 hours");
  expect(show(61_000, "second")).toBe("0 hours 1 minute 1 second");
});

test("the list shows the time left in one rough unit", () => {
  const HOUR = 3_600_000;
  expect(roughTimeLeft(72 * HOUR)).toBe("in 3 days");
  expect(roughTimeLeft(30 * HOUR)).toBe("in 30 hours");
  expect(roughTimeLeft(HOUR)).toBe("in 1 hour");
  expect(roughTimeLeft(20 * 60_000)).toBe("in 20 minutes");
  expect(roughTimeLeft(5000)).toBe("in 1 minute");
  expect(roughTimeLeft(0)).toBe("Planned time has passed");
});
