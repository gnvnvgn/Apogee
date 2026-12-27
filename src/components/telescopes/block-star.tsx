"use client";

import { useEffect, useRef, useState } from "react";
import ui from "../ui.module.css";
import styles from "./telescope.module.css";

const format = new Intl.NumberFormat("en-GB");

/** A star with a button that covers it. A planet turns out to be next to it. */
export function BlockStar({
  times,
  result,
  done,
}: {
  times: number;
  result: string;
  done: string;
}) {
  const [blocked, setBlocked] = useState(false);
  const figure = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const element = figure.current;
    if (!blocked || !element) return;
    if (!window.matchMedia?.("(prefers-reduced-motion: no-preference)").matches) return;
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const share = Math.min(1, Math.max(0, (now - start) / 2600));
      element.textContent = format.format(Math.round(times ** share));
      if (share < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      element.textContent = format.format(times);
    };
  }, [blocked, times]);

  return (
    <>
      <div
        className={styles.star}
        data-blocked={blocked ? "" : undefined}
        aria-hidden="true"
      >
        <svg viewBox="-500 -500 1000 1000">
          <defs>
            <radialGradient id="star-glare">
              <stop offset="0" stopColor="#fff" />
              <stop offset="0.12" stopColor="#fff3d9" stopOpacity="0.95" />
              <stop offset="0.35" stopColor="#ffd08a" stopOpacity="0.42" />
              <stop offset="0.7" stopColor="#ff9a5a" stopOpacity="0.1" />
              <stop offset="1" stopColor="#ff9a5a" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="star-planet" cx="0.3" cy="0.3">
              <stop offset="0" stopColor="#ffe6c4" />
              <stop offset="1" stopColor="#c27a4a" />
            </radialGradient>
          </defs>
          <circle className={styles.orbit} r="250" />
          <g className={styles.planet}>
            <circle cx="250" r="26" fill="url(#star-glare)" />
            <circle cx="250" r="8" fill="url(#star-planet)" />
          </g>
          <g className={styles.glare}>
            <circle r="490" fill="url(#star-glare)" />
            <path
              fill="#fff6e4"
              d="M0 -480L9 -30L480 0L9 30L0 480L-9 30L-480 0L-9 -30ZM-210 -210L-14 -30L30 14L210 210L14 30L-30 -14ZM210 -210L30 -14L-14 30L-210 210L-30 14L14 -30Z"
            />
          </g>
          <circle className={styles.mask} r="92" />
        </svg>
      </div>
      <div className={styles.try}>
        <button
          type="button"
          className={ui.button}
          aria-pressed={blocked}
          onClick={() => setBlocked((value) => !value)}
        >
          Block the star
        </button>
        <div role="status">
          {blocked && (
            <div className={styles.found}>
              <p>
                <span className={ui.hidden}>
                  {format.format(times)} {result}. A planet appears.
                </span>
                <span className={styles.dimmer} ref={figure} aria-hidden="true">
                  {format.format(times)}
                </span>
                <span aria-hidden="true">{result}</span>
              </p>
              <p>{done}</p>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
