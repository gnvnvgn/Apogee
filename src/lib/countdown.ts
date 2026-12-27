import type { Launch } from "@/lib/data/launches";

const units = [
  ["day", 86_400_000],
  ["hour", 3_600_000],
  ["minute", 60_000],
  ["second", 1000],
] as const;

const HOUR = 3_600_000;

/** The finest unit the launch time is known to. */
export type Exactness = "hour" | "minute" | "second";

const exactness: Record<string, Exactness | undefined> = {
  Hour: "hour",
  Minute: "minute",
  Second: "second",
};

// Launch Library status ids: 1 is "Go for Launch", 8 is "To Be Confirmed".
const plannedStatuses = [1, 8];
export const isPlanned = (launch: Launch) => plannedStatuses.includes(launch.status.id);

/** Undefined when the time is too rough to count down to. */
export const getExactness = (launch: Launch) => exactness[launch.precision?.name ?? ""];

/** The first launch still to come whose time is known well enough to count down to. */
export function findNextLaunch(launches: readonly Launch[], now: number) {
  return launches
    .flatMap((launch) => {
      const exact = getExactness(launch);
      const isComing = isPlanned(launch) && Date.parse(launch.time) > now;
      return exact && isComing ? [{ launch, exact }] : [];
    })
    .sort((a, b) => Date.parse(a.launch.time) - Date.parse(b.launch.time))
    .at(0);
}

export interface CountdownPart {
  value: number;
  unit: string;
}

/** Splits the time left into units, never finer than the launch time is known. */
export function splitTime(ms: number, exact: Exactness): CountdownPart[] {
  // A time known to the hour is a rough one, so the nearest hour is the fairest answer.
  let left = exact === "hour" ? Math.max(1, Math.round(ms / HOUR)) * HOUR : ms;
  const parts: CountdownPart[] = [];
  for (const [unit, size] of units) {
    const value = Math.floor(left / size);
    left -= value * size;
    if (unit !== "day" || value > 0) {
      parts.push({ value, unit: value === 1 ? unit : `${unit}s` });
    }
    if (unit === exact) break;
  }
  return parts;
}

/** One rough unit, such as "in 3 days", for use in a list. */
export function roughTimeLeft(ms: number): string {
  if (ms <= 0) return "Planned time has passed";
  // Days from 48 hours on. Never seconds, because the list refreshes once a minute.
  const [unit, size] =
    ms >= 2 * units[0][1] ? units[0] : ms >= HOUR ? units[1] : units[2];
  const value = Math.max(1, Math.round(ms / size));
  return `in ${value} ${value === 1 ? unit : `${unit}s`}`;
}
