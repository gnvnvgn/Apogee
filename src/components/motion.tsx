"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import ui from "./ui.module.css";

/** One choice for the whole visit: every scene listens to the same button. */
let isPaused = false;
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
export function pauseMotion(value: boolean) {
  isPaused = value;
  for (const listener of listeners) listener();
}

/** Whether this visitor allows movement, and the button to pause it. */
export function useMotion() {
  const [allowed, setAllowed] = useState(false);
  const paused = useSyncExternalStore(
    subscribe,
    () => isPaused,
    () => false,
  );

  useEffect(() => {
    const wish = window.matchMedia?.("(prefers-reduced-motion: no-preference)");
    const update = () => setAllowed(Boolean(wish?.matches));
    update();
    wish?.addEventListener("change", update);
    return () => wish?.removeEventListener("change", update);
  }, []);

  const button = allowed && (
    <button
      type="button"
      className={ui.pause}
      aria-label={paused ? "Play motion" : "Pause motion"}
      onClick={() => pauseMotion(!paused)}
    >
      <svg viewBox="0 0 12 12" aria-hidden="true">
        <path d={paused ? "M2 1L11 6L2 11Z" : "M2 1H5V11H2ZM7 1H10V11H7Z"} />
      </svg>
    </button>
  );
  return { allowed, paused, moving: allowed && !paused, button };
}
