"use client";

import { useSyncExternalStore } from "react";
import styles from "./launches.module.css";

const never = () => () => {};
const part = (time: string, options: Intl.DateTimeFormatOptions, timeZone?: string) =>
  new Intl.DateTimeFormat("en-GB", { ...options, timeZone }).format(new Date(time));

/**
 * The day of a launch as a large number. When the time is known, it is the day where the
 * visitor is; the server first gives the one in UTC.
 */
export function LaunchDay({ time, hasTime }: { time: string; hasTime: boolean }) {
  const zone = useSyncExternalStore<string | undefined>(
    never,
    () => (hasTime ? undefined : "UTC"),
    () => "UTC",
  );
  return (
    <time className={styles.day} dateTime={time}>
      <b>{part(time, { day: "numeric" }, zone)}</b>{" "}
      <span>{part(time, { month: "short" }, zone)}</span>
    </time>
  );
}
