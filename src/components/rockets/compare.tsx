"use client";

import { useEffect, useRef, useState } from "react";
import { compareHeights } from "@/lib/compare-heights";
import { Term } from "../term";
import styles from "./compare.module.css";
import { RocketDrawing } from "./rocket-drawing";

export interface Rocket {
  id: string;
  name: string;
  height: number;
}

const PERSON = 1.7;

/** Two rockets next to each other, with a person for scale. */
export function Compare({ rockets }: { rockets: readonly Rocket[] }) {
  const [ids, setIds] = useState(["saturn-v", "falcon-9"]);
  const chosen = ids.map((id) => rockets.find((rocket) => rocket.id === id)!);
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const place = useRef<() => void>(undefined);
  const tallest = Math.max(...chosen.map(({ height }) => height));

  useEffect(() => {
    place.current?.();
  }, [ids]);

  // The rockets in 3D stand exactly where the flat drawings are. They load soon after the page,
  // so that nothing has to be built while somebody scrolls.
  useEffect(() => {
    const [room, element] = [stage.current, canvas.current];
    if (!room || !element || typeof WebGLRenderingContext === "undefined") return;
    let stop: (() => void) | undefined;
    let isOver = false;
    const size = new ResizeObserver(() => place.current?.());
    const near = setTimeout(() => {
      void import("./pair").then(({ makePair }) => {
        const pair = isOver ? undefined : makePair(element);
        if (!pair) return;
        stop = pair.stop;
        place.current = () => {
          const from = room.getBoundingClientRect();
          const standing = [...room.querySelectorAll<SVGElement>("[data-id] > svg")].map(
            (svg) => {
              const box = svg.getBoundingClientRect();
              const { id, height } = (svg.parentElement as HTMLElement).dataset;
              return {
                id: id!,
                x: box.left + box.width / 2 - from.left,
                ground: box.bottom - from.top,
                metre: box.height / Number(height),
              };
            },
          );
          const wish = window.matchMedia("(prefers-reduced-motion: no-preference)");
          pair.show(standing, wish.matches);
        };
        place.current();
        room.dataset.three = "";
        size.observe(room);
      });
    }, 900);
    return () => {
      isOver = true;
      clearTimeout(near);
      size.disconnect();
      place.current = undefined;
      delete room.dataset.three;
      stop?.();
    };
  }, []);

  return (
    <div className={styles.compare}>
      <div className={styles.choices}>
        {["First rocket", "Second rocket"].map((label, index) => (
          <label key={label}>
            {label}
            <select
              value={ids[index]}
              onChange={({ target }) =>
                setIds(ids.map((id, at) => (at === index ? target.value : id)))
              }
            >
              {rockets.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </label>
        ))}
        <p className={styles.result} role="status">
          {compareHeights(chosen[0], chosen[1])}
        </p>
      </div>
      <div
        ref={stage}
        className={styles.stage}
        style={{ "--tallest": tallest } as React.CSSProperties}
      >
        <canvas ref={canvas} aria-hidden="true" />
        {chosen.map((rocket, index) => (
          <figure key={index} data-id={rocket.id} data-height={rocket.height}>
            <span className={styles.height}>{rocket.height} m</span>
            <RocketDrawing id={rocket.id} height={rocket.height} />
            <figcaption>
              <Term id={rocket.id}>{rocket.name}</Term>
            </figcaption>
          </figure>
        ))}
        <figure>
          <span className={styles.height}>{PERSON} m</span>
          <svg
            className={styles.person}
            viewBox="0 0 6 17"
            style={{ height: `calc(var(--metre) * ${PERSON})` }}
            aria-hidden="true"
          >
            <circle cx="3" cy="1.5" r="1.5" />
            <path d="M1 4h4v6H4.5v7h-3v-7H1z" />
          </svg>
          <figcaption>A person</figcaption>
        </figure>
      </div>
    </div>
  );
}
