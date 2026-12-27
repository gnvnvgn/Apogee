"use client";

import Link from "next/link";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Arrow } from "../arrow";
import ui from "../ui.module.css";
import styles from "./overview.module.css";

export interface OverviewItem {
  id: "hubble" | "webb" | "roman";
  name: string;
  hook: string;
  since: string;
  pictures: string;
  drawing: ReactNode;
}

/**
 * Three telescopes side by side at one scale. The one you point at lights up, turns towards
 * you and gets more room.
 */
export function Overview({ items }: { items: readonly OverviewItem[] }) {
  const list = useRef<HTMLUListElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const show = useRef<(active: number) => void>(undefined);
  const [active, setActive] = useState(0);

  useEffect(() => {
    show.current?.(active);
  }, [active]);

  useEffect(() => {
    const panels = [...(list.current?.children ?? [])];
    if (typeof IntersectionObserver === "undefined") return;
    // On a phone they stand below each other: the one in the middle of the screen lights up.
    const observer = new IntersectionObserver(
      (entries) => {
        if (window.matchMedia("(width >= 60rem)").matches) return;
        const seen = entries.find(({ isIntersecting }) => isIntersecting);
        if (seen) setActive(panels.indexOf(seen.target));
      },
      { rootMargin: "-49% 0px -49% 0px" },
    );
    for (const panel of panels) observer.observe(panel);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const [element, panels] = [canvas.current, list.current];
    if (!element || !panels) return;
    const giveUp = () => {
      panels.dataset.flat = "";
    };
    if (typeof WebGLRenderingContext === "undefined") return giveUp();
    let isOver = false;
    let stop: (() => void) | undefined;
    void import("./overview-scene").then(({ startOverview }) => {
      if (isOver) return;
      const made = startOverview(element, panels);
      if (!made) return giveUp();
      panels.dataset.three = "";
      show.current = made.show;
      stop = made.stop;
      made.show([...panels.children].findIndex((one) => one.hasAttribute("data-active")));
      // The pages about each telescope need this, so they open without waiting.
      void import("./flight");
    }, giveUp);
    return () => {
      isOver = true;
      show.current = undefined;
      delete panels.dataset.three;
      stop?.();
    };
  }, []);

  return (
    <div className={styles.row}>
      <ul ref={list} className={styles.panels}>
        {items.map(({ id, name, hook, since, pictures, drawing }, index) => (
          <li
            key={id}
            data-telescope={id}
            data-active={index === active ? "" : undefined}
            onPointerEnter={({ pointerType }) => {
              if (pointerType === "mouse") setActive(index);
            }}
            onFocus={() => setActive(index)}
          >
            <div className={styles.drawing}>{drawing}</div>
            <div className={styles.words}>
              <h2>{name}</h2>
              <p>
                {hook}, since {since}
              </p>
              <div className={styles.links}>
                <Link className={ui.button} href={`/telescopes/${id}`}>
                  Explore <span className={ui.hidden}>{name}</span>
                  <Arrow />
                </Link>
                <a className={styles.pictures} href={pictures}>
                  Latest pictures <span className={ui.hidden}>from {name}</span> at NASA
                </a>
              </div>
            </div>
          </li>
        ))}
      </ul>
      <canvas ref={canvas} className={styles.canvas} aria-hidden="true" />
    </div>
  );
}
