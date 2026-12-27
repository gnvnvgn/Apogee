"use client";

import { type ReactNode, useEffect, useRef } from "react";
import styles from "./telescope.module.css";

const paint = (target: HTMLCanvasElement, from: HTMLCanvasElement) => {
  target.width = from.width;
  target.height = from.height;
  target.getContext("2d")!.drawImage(from, 0, 0);
};

/**
 * Two pictures of the same patch of sky on top of each other, with a slider. When it comes
 * into view the second one slides in from the right by itself.
 */
export function Reveal({
  picture,
  labels: [before, after],
  control,
  labelledBy,
  children,
}: {
  picture: "dust" | "galaxy";
  labels: [before: string, after: string];
  control: string;
  labelledBy: string;
  children: ReactNode;
}) {
  const section = useRef<HTMLElement>(null);
  const slider = useRef<HTMLInputElement>(null);
  const [one, two] = [useRef<HTMLCanvasElement>(null), useRef<HTMLCanvasElement>(null)];

  const show = (value: number) =>
    section.current?.style.setProperty("--shown", String(value));

  useEffect(() => {
    let isOver = false;
    // Soon after the page, so that nothing has to be painted while somebody scrolls.
    const soon = setTimeout(async () => {
      if (typeof ImageData === "undefined") return;
      const { paintDust, paintGalaxy } = await import("./pictures");
      const pair = await (picture === "dust" ? paintDust : paintGalaxy)(() => isOver);
      if (!pair || isOver) return;
      paint(one.current!, pair.before);
      paint(two.current!, pair.after);
      section.current!.dataset.ready = "";
    }, 1200);
    return () => {
      isOver = true;
      clearTimeout(soon);
    };
  }, [picture, one, two]);

  useEffect(() => {
    const element = section.current;
    if (!element || typeof IntersectionObserver === "undefined") return;
    if (!window.matchMedia?.("(prefers-reduced-motion: no-preference)").matches) return;
    let frame = 0;
    const move = (value: number) => {
      slider.current!.value = String(value);
      show(value);
    };
    const observer = new IntersectionObserver(
      ([{ isIntersecting }]) => {
        if (!isIntersecting) return;
        observer.disconnect();
        const start = performance.now();
        const tick = (now: number) => {
          const share = Math.min(1, Math.max(0, (now - start - 250) / 2400));
          move(97 - 47 * share * share * (3 - 2 * share));
          if (share < 1) frame = requestAnimationFrame(tick);
        };
        frame = requestAnimationFrame(tick);
      },
      { threshold: 0.45 },
    );
    move(97);
    observer.observe(element);
    const stop = () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
    const input = slider.current;
    input?.addEventListener("pointerdown", stop);
    input?.addEventListener("keydown", stop);
    return () => {
      stop();
      input?.removeEventListener("pointerdown", stop);
      input?.removeEventListener("keydown", stop);
    };
  }, []);

  return (
    <section
      ref={section}
      className={styles.reveal}
      data-stage={picture === "galaxy" ? "glasses" : "dust"}
      aria-labelledby={labelledBy}
    >
      <div className={styles.pictures} aria-hidden="true">
        <canvas ref={one} />
        <canvas ref={two} className={styles.after} />
        <span className={styles.divider} />
      </div>
      <div className={styles.words}>{children}</div>
      <div className={styles.slider}>
        <span aria-hidden="true">{before}</span>
        <input
          ref={slider}
          type="range"
          min="0"
          max="100"
          defaultValue="50"
          aria-label={control}
          onChange={({ target }) => show(Number(target.value))}
        />
        <span aria-hidden="true">{after}</span>
      </div>
    </section>
  );
}
