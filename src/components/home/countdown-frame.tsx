"use client";

import { type CSSProperties, type ReactNode, useEffect, useRef } from "react";
import { useMotion } from "../motion";
import styles from "./home.module.css";

/** So many faint lines on top of each other fade without a visible step. */
const TAIL = 22;

/**
 * A thin line around the countdown. A light runs along it, once around in each minute, like
 * the second hand of a clock: it is at the start when the seconds are at 0.
 */
export function CountdownFrame({
  time,
  children,
}: {
  time: string;
  children: ReactNode;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const { allowed, paused } = useMotion();

  useEffect(() => {
    const left = Math.max(0, Date.parse(time) - Date.now());
    frame.current?.style.setProperty("--passed", `${-(60_000 - (left % 60_000))}ms`);
  }, [time]);

  return (
    <div
      ref={frame}
      className={styles.frame}
      data-frame
      data-motion={allowed ? "" : undefined}
      data-paused={paused ? "" : undefined}
    >
      <span className={styles.glow} aria-hidden="true" />
      <svg className={styles.outline} aria-hidden="true">
        <rect width="100%" height="100%" rx="28" pathLength="60" />
        <g className={styles.light}>
          {Array.from({ length: TAIL }, (_, part) => (
            <rect
              key={part}
              width="100%"
              height="100%"
              rx="28"
              pathLength="60"
              style={
                {
                  "--length": `${(15 * (1 - part / TAIL) ** 2 + 0.12).toFixed(2)}px`,
                } as CSSProperties
              }
            />
          ))}
        </g>
      </svg>
      {children}
    </div>
  );
}
