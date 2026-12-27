"use client";

import { useRef, useState } from "react";
import styles from "./planet.module.css";

/** Turning the planet with buttons, and taking its clouds or daylight away. */
export function LookAround({ id, name }: { id: string; name: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [look, setLook] = useState("whole");
  const main = () => box.current?.closest("main");
  const turn = (degrees: number) =>
    main()?.dispatchEvent(new CustomEvent("planet:turn", { detail: degrees }));

  const looks =
    id === "earth"
      ? [
          { id: "whole", name: "With clouds" },
          { id: "bare", name: "No clouds" },
          { id: "night", name: "Night side" },
        ]
      : id === "venus"
        ? [
            { id: "whole", name: "Its clouds" },
            { id: "bare", name: "Under the clouds" },
          ]
        : [];

  function choose(next: string) {
    setLook(next);
    const element = main();
    if (!element) return;
    element.dataset.clouds = next === "bare" ? "off" : "on";
    element.dataset.night = next === "night" ? "on" : "off";
  }

  return (
    <div ref={box} className={styles.around}>
      <div className={styles.turn} role="group" aria-label={`Turn ${name}`}>
        <button type="button" aria-label="Turn left" onClick={() => turn(-40)}>
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <path d="M12 4L6 10L12 16" />
          </svg>
        </button>
        <span>Drag to turn</span>
        <button type="button" aria-label="Turn right" onClick={() => turn(40)}>
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <path d="M8 4L14 10L8 16" />
          </svg>
        </button>
      </div>
      {looks.length > 0 && (
        <div className={styles.looks} role="group" aria-label={`What you see of ${name}`}>
          {looks.map((one) => (
            <button
              key={one.id}
              type="button"
              aria-pressed={look === one.id}
              onClick={() => choose(one.id)}
            >
              {one.name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
