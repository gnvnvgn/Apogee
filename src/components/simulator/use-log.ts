"use client";

import { useSyncExternalStore } from "react";
import {
  emptyLog,
  type Log,
  parseLog,
  record,
  recordLanding,
  type Trip,
} from "@/lib/simulator/missions";

const NAME = "apogee-simulator";
const listeners = new Set<() => void>();
let log: Log | undefined;

function current() {
  if (log) return log;
  try {
    log = parseLog(window.localStorage.getItem(NAME));
  } catch {
    // Some browsers forbid storage. The log then lasts as long as the page.
    log = emptyLog;
  }
  return log;
}

function save(next: Log) {
  log = next;
  try {
    window.localStorage.setItem(NAME, JSON.stringify(next));
  } catch {
    // See above.
  }
  for (const listener of listeners) listener();
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/** The best flights of this visitor. They stay in this browser and are never sent anywhere. */
export const useLog = () => useSyncExternalStore(subscribe, current, () => emptyLog);

/** Adds a flight, and tells which challenges it completed. */
export function addTrip(trip: Trip) {
  const { log: next, fresh } = record(current(), trip);
  save(next);
  return fresh;
}

export function addLanding() {
  const { log: next, fresh } = recordLanding(current());
  save(next);
  return fresh;
}

export function addWalk() {
  const { log: next, fresh } = recordLanding(current(), "walk");
  save(next);
  return fresh;
}

export const clearLog = () => save(emptyLog);
