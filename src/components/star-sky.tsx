"use client";

import { useEffect, useRef } from "react";
import { SkyLife } from "./sky-life";
import { paintStars } from "./stars";
import ui from "./ui.module.css";

/**
 * Stars behind the whole page. They move a little slower than the page. Leave the pause button
 * out where another scene on the page already has one: one button pauses all motion.
 */
export function StarSky({ hasButton }: { hasButton?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    let frame = 0;
    const paint = () => {
      frame = 0;
      const [width, height] = [window.innerWidth, window.innerHeight];
      const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
      const [w, h] = [Math.round(width * ratio), Math.round(height * ratio)];
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        context.setTransform(ratio, 0, 0, ratio, 0, 0);
      }
      const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      paintStars(context, width, height, still ? 0 : window.scrollY / height);
    };
    const schedule = () => {
      frame ||= requestAnimationFrame(paint);
    };
    schedule();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, []);

  return (
    <>
      <canvas ref={ref} className={ui.backdrop} aria-hidden="true" />
      <SkyLife hasButton={hasButton} />
    </>
  );
}
