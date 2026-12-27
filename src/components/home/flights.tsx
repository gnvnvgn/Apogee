"use client";

import { DrawingColours } from "@/components/story/drawing-parts";
import { ElectronDrawing } from "@/components/story/electron-drawing";
import { FalconDrawing } from "@/components/story/falcon-drawing";
import { SaturnDrawing } from "@/components/story/saturn-drawing";
import { ShuttleDrawing } from "@/components/story/shuttle-drawing";
import { skies } from "@/components/story/sky";
import Link from "next/link";
import { type CSSProperties, useEffect, useRef, useState } from "react";
import styles from "./home.module.css";
import { Arrow } from "../arrow";
import ui from "../ui.module.css";

const flights = [
  {
    id: "saturn-v",
    name: "Saturn V",
    hook: "To the Moon",
    year: 1969,
    Drawing: SaturnDrawing,
  },
  {
    id: "space-shuttle",
    name: "Space Shuttle",
    hook: "To orbit and back",
    year: 1990,
    Drawing: ShuttleDrawing,
  },
  {
    id: "falcon-9",
    name: "Falcon 9",
    hook: "Up, and landing again",
    year: 2015,
    Drawing: FalconDrawing,
    night: true,
  },
  {
    id: "electron",
    name: "Electron",
    hook: "Caught by a helicopter",
    year: 2022,
    Drawing: ElectronDrawing,
  },
];

/** Four rockets side by side. The one you point at lights its engines and gets more room. */
export function Flights() {
  const list = useRef<HTMLUListElement>(null);
  const [active, setActive] = useState(0);

  useEffect(() => {
    const items = [...(list.current?.children ?? [])];
    if (typeof IntersectionObserver === "undefined") return;
    // On a phone they stand below each other: the one in the middle of the screen flies.
    const observer = new IntersectionObserver(
      (entries) => {
        if (window.matchMedia("(width >= 48rem)").matches) return;
        const seen = entries.find(({ isIntersecting }) => isIntersecting);
        if (seen) setActive(items.indexOf(seen.target));
      },
      { rootMargin: "-49% 0px -49% 0px" },
    );
    for (const item of items) observer.observe(item);
    return () => observer.disconnect();
  }, []);

  return (
    <>
      <DrawingColours />
      <ul ref={list} className={styles.flights}>
        {flights.map(({ id, name, hook, year, Drawing, night }, index) => {
          const [top, middle, bottom] = (night ? skies.night : skies.day).pad;
          return (
            <li
              key={id}
              data-active={index === active ? "" : undefined}
              style={
                {
                  "--top": top,
                  "--middle": middle,
                  "--bottom": bottom,
                  "--order": index,
                } as CSSProperties
              }
              onPointerEnter={({ pointerType }) => {
                if (pointerType === "mouse") setActive(index);
              }}
              onFocus={() => setActive(index)}
            >
              <div className={styles.rocket}>
                <Drawing state="lift-off" />
              </div>
              <div className={styles.flight}>
                <h3>{name}</h3>
                <p>
                  {hook}, {year}
                </p>
                <Link className={ui.button} href={`/rockets/${id}`}>
                  Start flight <span className={ui.hidden}>with {name}</span>
                  <Arrow />
                </Link>
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}
