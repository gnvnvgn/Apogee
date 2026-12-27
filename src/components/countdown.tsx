"use client";

import { type Exactness, roughTimeLeft, splitTime } from "@/lib/countdown";
import { useNow } from "@/lib/use-now";
import { useSyncExternalStore } from "react";
import styles from "./countdown.module.css";

interface CountdownProps {
  /** Planned lift-off, as an ISO date. */
  time: string;
  exact: Exactness;
  /** The server's clock, so the first render is the same on both sides. */
  now: number;
}

const HOUR = 3_600_000;

export function Countdown({ time, exact, now: serverNow }: CountdownProps) {
  const now = useNow(serverNow, 1000);
  const left = Date.parse(time) - now;
  if (left <= 0) {
    return (
      <p className={styles.passed}>
        The planned lift-off time has passed. We do not know yet whether the rocket has
        launched. Load the page again later for news.
      </p>
    );
  }
  const rough = exact === "hour";
  return (
    <p className={rough ? styles.rough : styles.clock} role="timer">
      {rough && <span>{left < HOUR ? "In less than" : "In about"} </span>}
      {splitTime(left, exact).map(({ value, unit }) => (
        <span key={unit.replace(/s$/, "")} className={styles.part}>
          <span className={styles.figure}>
            {rough
              ? value
              : // Each digit is new when it changes, so it can roll into place.
                [...String(value).padStart(2, "0")].map((digit, index) => (
                  <span key={`${index}-${digit}`} className={styles.digit}>
                    {digit}
                  </span>
                ))}
          </span>{" "}
          <span>{unit}</span>{" "}
        </span>
      ))}
    </p>
  );
}

/** "in 3 days", for a launch in a list. */
export function TimeLeft({ time, now: serverNow }: Omit<CountdownProps, "exact">) {
  return <>{roughTimeLeft(Date.parse(time) - useNow(serverNow, 60_000))}</>;
}

const styleOptions = {
  long: { weekday: "long", month: "long" },
  short: { weekday: "short", month: "short", year: "numeric" },
} as const;

const format = (time: string, style: keyof typeof styleOptions, timeZone?: string) =>
  new Intl.DateTimeFormat("en-GB", {
    ...styleOptions[style],
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone,
  }).format(new Date(time));

const never = () => () => {};

interface LaunchTimeProps {
  time: string;
  style?: keyof typeof styleOptions;
}

/** UTC from the server, then the visitor's own time zone. */
export function LaunchTime({ time, style = "long" }: LaunchTimeProps) {
  const text = useSyncExternalStore(
    never,
    () => `${format(time, style)}${style === "long" ? ", your time" : ""}`,
    () => `${format(time, style, "UTC")} UTC`,
  );
  return <time dateTime={time}>{text}</time>;
}
