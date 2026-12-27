"use client";

import { type ReactNode, type RefObject, useEffect, useRef } from "react";
import ui from "./ui.module.css";

const clamp = (value: number) => Math.min(Math.max(value, 0), 1);

/**
 * Tells how far the page has scrolled through a tall element, from 0 to 1. The value glides
 * after the scrolling. With less motion, or where the scene does not stand still on the
 * screen, it is 1: the end result.
 */
export function useSceneProgress(
  ref: RefObject<HTMLElement | null>,
  onChange: (progress: number) => void,
) {
  const latest = useRef(onChange);
  useEffect(() => {
    latest.current = onChange;
  });

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    let frame = 0;
    let shown = -1;
    let before = 0;

    function target() {
      const pinned = element!.firstElementChild;
      if (!pinned || getComputedStyle(pinned).position !== "sticky") return 1;
      const { top, height } = element!.getBoundingClientRect();
      const room = height - window.innerHeight;
      return room > 0 ? clamp(-top / room) : 1;
    }

    function step(now: number) {
      frame = 0;
      const to = target();
      const frames = Math.min(Math.max((now - before) / 16.7, 0), 3);
      before = now;
      const from = shown;
      shown = shown < 0 ? to : shown + (to - shown) * (1 - 0.86 ** frames);
      if (Math.abs(to - shown) < 0.0005) shown = to;
      if (shown !== from) latest.current(shown);
      if (shown !== to) schedule();
    }
    const schedule = () => {
      frame ||= requestAnimationFrame(step);
    };
    schedule();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [ref]);
}

interface ScrollSceneProps {
  /** How many steps the scene has. The current one is in `data-step`, counted from 0. */
  steps?: number;
  /** A name by which scripts find this scene, in `data-stage`. */
  stage?: string;
  className?: string;
  /** The heading that names this part of the page. */
  labelledBy: string;
  children: ReactNode;
}

/**
 * A part of the page that stands still while the reader scrolls through it. Styles use
 * `--p`, from 0 to 1, and `data-step`. Both are absent without scripts, so styles must
 * show the end result by default.
 */
export function ScrollScene({
  steps = 1,
  stage,
  className = "",
  labelledBy,
  children,
}: ScrollSceneProps) {
  const ref = useRef<HTMLElement>(null);
  useSceneProgress(ref, (progress) => {
    ref.current?.style.setProperty("--p", progress.toFixed(4));
    ref.current?.setAttribute(
      "data-step",
      String(Math.min(steps - 1, Math.floor(progress * steps))),
    );
  });
  return (
    <section
      ref={ref}
      className={`${ui.scene} ${className}`}
      data-stage={stage}
      aria-labelledby={labelledBy}
    >
      <div className={ui.pinned}>{children}</div>
    </section>
  );
}
