"use client";

import { type RefObject, useEffect, useRef } from "react";
import ui from "../ui.module.css";
import styles from "./telescope.module.css";

const clamp = (value: number) => Math.min(Math.max(value, 0), 1);

/** Calls back with the progress of the scene that this element is in, see ScrollScene. */
function useProgress(
  figure: RefObject<HTMLSpanElement | null>,
  onChange: (share: number) => void,
) {
  const latest = useRef(onChange);
  useEffect(() => {
    latest.current = onChange;
  });
  useEffect(() => {
    const scene = figure.current?.closest("section");
    if (!scene || typeof MutationObserver === "undefined") return;
    const observer = new MutationObserver(() =>
      latest.current(Number(scene.style.getPropertyValue("--p") || 1)),
    );
    observer.observe(scene, { attributeFilter: ["style"] });
    return () => observer.disconnect();
  }, [figure]);
}

/** The minutes of one round, and whether the Sun can reach the telescope. */
export function OrbitClock({ minutes, dark }: { minutes: number; dark: number }) {
  const light = useRef<HTMLSpanElement>(null);
  const figure = useRef<HTMLSpanElement>(null);
  useProgress(figure, (share) => {
    const now = Math.round(clamp(share / 0.98) * minutes);
    figure.current!.textContent = String(now);
    // The Sun goes down after a sixth of the round, see `shade` in flight.ts.
    const start = minutes * 0.167;
    const isDark = now >= start && now < start + dark;
    light.current!.textContent = isDark ? "in Earth's shadow" : "in sunlight";
  });
  return (
    <p className={styles.distance}>
      <span className={ui.hidden}>
        {minutes} minutes, {dark} of them in Earth&apos;s shadow
      </span>
      <span ref={figure} aria-hidden="true">
        {minutes}
      </span>
      <span aria-hidden="true">
        minutes, <span ref={light}>in sunlight</span>
      </span>
    </p>
  );
}

/** Counts down from the hot side to the cold side. */
export function Thermometer({
  hot,
  cold,
  labels: [hotLabel, coldLabel],
}: {
  hot: number;
  cold: number;
  labels: [hot: string, cold: string];
}) {
  const label = useRef<HTMLSpanElement>(null);
  const text = (value: number) => `${value < 0 ? "−" : ""}${Math.abs(value)} °C`;
  const figure = useRef<HTMLSpanElement>(null);
  useProgress(figure, (share) => {
    const down = clamp((share - 0.38) / 0.46);
    figure.current!.textContent = text(Math.round(hot + (cold - hot) * down));
    label.current!.textContent = down < 0.02 ? hotLabel : down > 0.98 ? coldLabel : "";
    figure.current!.closest("section")!.style.setProperty("--down", down.toFixed(3));
  });
  return (
    <div className={styles.degrees}>
      <p className={ui.hidden}>
        About {text(hot)} {hotLabel}, about {text(cold)} {coldLabel}
      </p>
      <p className={styles.distance} aria-hidden="true">
        <span className={ui.hidden} />
        <span ref={figure}>{text(cold)}</span>
        <span ref={label}>{coldLabel}</span>
      </p>
      <p className={styles.scale} aria-hidden="true">
        <span>{text(hot)}</span>
        <span>{text(cold)}</span>
      </p>
    </div>
  );
}
