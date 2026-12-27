"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Arrow } from "../arrow";
import { useMotion } from "../motion";
import type { OverviewPlanet, startOverview } from "./overview-scene";
import styles from "./overview.module.css";
import { PlanetPicture } from "./planet-picture";

type Item = OverviewPlanet & { name: string; hook: string };

/** Eight planets to choose from, in order from the Sun. */
export function Overview({ items }: { items: readonly Item[] }) {
  const list = useRef<HTMLOListElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<ReturnType<typeof startOverview>>(undefined);
  // Earth first: that is the one everybody knows.
  const [active, setActive] = useState(2);
  const { moving, button } = useMotion();
  const wish = useRef({ active, moving });

  useEffect(() => {
    wish.current = { active, moving };
    scene.current?.show(active);
    scene.current?.move(moving);
  }, [active, moving]);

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
    void import("./overview-scene").then((code) => {
      if (isOver) return;
      scene.current = code.startOverview(element, panels, items);
      if (!scene.current) return giveUp();
      panels.dataset.three = "";
      scene.current.show(wish.current.active);
      scene.current.move(wish.current.moving);
    }, giveUp);
    return () => {
      isOver = true;
      delete panels.dataset.three;
      scene.current?.stop();
      scene.current = undefined;
    };
  }, [items]);

  return (
    <div className={styles.row}>
      <ol ref={list} className={styles.panels}>
        {items.map(({ id, name, hook }, index) => (
          <li
            key={id}
            data-active={index === active ? "" : undefined}
            onPointerEnter={({ pointerType }) => {
              if (pointerType === "mouse") setActive(index);
            }}
            onFocus={() => setActive(index)}
          >
            <Link href={`/planets/${id}`}>
              <span className={styles.slot} data-slot>
                <PlanetPicture id={id} />
              </span>
              <span className={styles.words}>
                <strong>{name}</strong>
                <span className={styles.hook}>{hook}</span>
                <span className={styles.go}>
                  Explore <Arrow />
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ol>
      <canvas ref={canvas} className={styles.canvas} aria-hidden="true" />
      {button}
    </div>
  );
}
