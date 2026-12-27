"use client";

import { DataUpdated } from "@/components/data-updated";
import { useEffect, useRef, useState } from "react";
import styles from "./home.module.css";
import { Info } from "../info";
import ui from "../ui.module.css";

interface Sky {
  count: number;
  fetchedAt: number;
  status: "fresh" | "stale";
}

const format = new Intl.NumberFormat("en-GB");

/** How many satellites the globe shows. The number comes with the satellites themselves. */
export function SatelliteCount() {
  const [sky, setSky] = useState<Sky | null>();
  const figure = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const onSky = (event: Event) => setSky((event as CustomEvent<Sky | null>).detail);
    window.addEventListener("sky", onSky);
    return () => window.removeEventListener("sky", onSky);
  }, []);

  useEffect(() => {
    const element = figure.current;
    if (!sky || !element || typeof IntersectionObserver === "undefined") return;
    if (!window.matchMedia("(prefers-reduced-motion: no-preference)").matches) return;
    let frame = 0;
    const observer = new IntersectionObserver(([{ isIntersecting }]) => {
      if (!isIntersecting) return;
      observer.disconnect();
      const start = performance.now();
      const tick = (now: number) => {
        const share = Math.min(1, Math.max(0, (now - start) / 1600));
        element.textContent = format.format(
          Math.round(sky.count * (1 - (1 - share) ** 4)),
        );
        if (share < 1) frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      element.textContent = format.format(sky.count);
    };
  }, [sky]);

  return (
    <div className={styles.count}>
      <h2 id="satellites-title">
        {sky && (
          <>
            <span className={ui.hidden}>{format.format(sky.count)}</span>
            <span ref={figure} className={styles.big} aria-hidden="true">
              {format.format(sky.count)}
            </span>{" "}
          </>
        )}
        <span>{sky ? "satellites, right now" : "Satellites, right now"}</span>
      </h2>
      <div className={styles.line}>
        {sky === null ? (
          "We cannot show them at the moment. Please try again later."
        ) : (
          <>
            Every dot is a real one.
            <Info id="about-satellites" label="About these satellites">
              <p>
                Starlink, GPS and weather satellites and space stations. Not every
                satellite there is. The dots are placed by calculation.
              </p>
              {sky && (
                <DataUpdated
                  result={{ status: sky.status, fetchedAt: sky.fetchedAt, data: null }}
                />
              )}
              <p>
                Source: <a href="https://celestrak.org/">CelesTrak</a>
              </p>
            </Info>
          </>
        )}
      </div>
    </div>
  );
}
