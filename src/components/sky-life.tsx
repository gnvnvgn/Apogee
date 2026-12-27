"use client";

import { useEffect, useRef } from "react";
import { useMotion } from "./motion";
import styles from "./sky-life.module.css";
import { startTwinkle } from "./twinkle";

const between = (low: number, high: number) => low + Math.random() * (high - low);
/** The colours of real stars: a little blue, white, or a little warm. */
const tints = ["176 205 255", "214 228 255", "255 241 224", "255 214 176"];

/** One star that slowly lights up, glows for a moment and fades again. */
function addGlow(sky: HTMLElement) {
  const star = document.createElement("i");
  star.className = styles.glow;
  const size = between(26, 62);
  star.style.setProperty("--tint", tints[Math.floor(Math.random() * tints.length)]);
  star.style.width = star.style.height = `${size}px`;
  star.style.left = `${between(2, 98)}%`;
  star.style.top = `${between(6, 88)}%`;
  sky.append(star);
  const most = between(0.55, 0.95);
  return star.animate(
    [
      { opacity: 0, transform: "scale(0.55)" },
      { opacity: most, transform: "scale(1)", offset: 0.4 },
      { opacity: most * 0.7, transform: "scale(0.9)", offset: 0.6 },
      { opacity: 0, transform: "scale(0.6)" },
    ],
    { duration: between(5000, 9000), easing: "ease-in-out" },
  );
}

/** One shooting star: a thin line of light that is gone within a second. */
function addMeteor(sky: HTMLElement) {
  const trail = document.createElement("i");
  trail.className = styles.meteor;
  const long = between(90, 240);
  const way = between(220, 520);
  const angle = Math.random() < 0.5 ? between(16, 48) : between(132, 164);
  trail.style.width = `${long}px`;
  trail.style.left = `${angle < 90 ? between(5, 70) : between(30, 95)}%`;
  trail.style.top = `${between(6, 48)}%`;
  sky.append(trail);
  const at = (share: number, stretch: number) =>
    `rotate(${angle}deg) translateX(${share * way}px) scaleX(${stretch})`;
  const most = between(0.5, 0.95);
  return trail.animate(
    [
      { opacity: 0, transform: at(0, 0.1) },
      { opacity: most, transform: at(0.4, 0.85), offset: 0.35 },
      { opacity: most * 0.75, transform: at(0.75, 1), offset: 0.7 },
      { opacity: 0, transform: at(1, 0.7) },
    ],
    { duration: between(620, 1050), easing: "cubic-bezier(0.3, 0.2, 0.6, 1)" },
  );
}

/**
 * Many stars twinkle in the sky behind the page. Now and then one glows up, and now and then
 * one falls. Only small elements move, so scrolling stays smooth. The button pauses it.
 */
export function SkyLife({ hasButton = true }: { hasButton?: boolean }) {
  const sky = useRef<HTMLDivElement>(null);
  const stars = useRef<HTMLCanvasElement>(null);
  const { moving, button } = useMotion();

  useEffect(() => {
    if (stars.current) return startTwinkle(stars.current, moving);
  }, [moving]);

  useEffect(() => {
    const element = sky.current;
    if (!moving || !element?.animate) return;
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const repeat = (
      add: (sky: HTMLElement) => Animation,
      [soonest, latest]: [number, number],
      first: number,
    ) => {
      const plan = (wait: number) => {
        const timer = setTimeout(() => {
          timers.delete(timer);
          if (!document.hidden) {
            const shown = add(element);
            const thing = element.lastElementChild;
            shown.onfinish = () => thing?.remove();
          }
          plan(between(soonest, latest));
        }, wait);
        timers.add(timer);
      };
      plan(first);
    };
    repeat(addGlow, [2600, 6000], 900);
    repeat(addMeteor, [8000, 19000], 3500);
    return () => {
      for (const timer of timers) clearTimeout(timer);
      element.replaceChildren();
    };
  }, [moving]);

  return (
    <>
      <canvas ref={stars} className={styles.stars} aria-hidden="true" />
      <div ref={sky} className={styles.sky} aria-hidden="true" />
      {hasButton && button}
    </>
  );
}
