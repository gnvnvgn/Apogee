"use client";

import { type ReactNode, useEffect, useRef } from "react";
import { useSceneProgress } from "../scroll-scene";
import ui from "../ui.module.css";
import styles from "./telescope.module.css";
import type { SkyField } from "./sky-field";

const clamp = (value: number) => Math.min(Math.max(value, 0), 1);

/** Zooms out from one Hubble picture to one Roman picture while the page scrolls. */
export function FieldOfView({
  labelledBy,
  children,
}: {
  labelledBy: string;
  children: ReactNode;
}) {
  const section = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const figure = useRef<HTMLSpanElement>(null);
  const paint = useRef<(progress: number) => void>(undefined);
  const progress = useRef(1);

  useEffect(() => {
    const element = canvas.current;
    const context = element?.getContext("2d");
    if (!element || !context) return;
    let field: SkyField | undefined;
    let isOver = false;
    paint.current = (value) => {
      const [width, height] = [element.clientWidth, element.clientHeight];
      const ratio = Math.min(window.devicePixelRatio || 1, 2, 2560 / width);
      const [w, h] = [Math.round(width * ratio), Math.round(height * ratio)];
      if (element.width !== w || element.height !== h) {
        element.width = w;
        element.height = h;
      }
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      const font = `600 15px ${getComputedStyle(element).fontFamily}`;
      const zoom = clamp((value - 0.12) / 0.7);
      field?.paint(width, height, zoom, { font });
      if (figure.current) {
        figure.current.textContent = String(Math.max(1, Math.round(100 ** zoom)));
      }
    };
    const again = () => paint.current?.(progress.current);
    // Soon after the page, so that nothing has to be built while somebody scrolls.
    const soon = setTimeout(() => {
      void import("./sky-field").then(({ SkyField }) => {
        if (isOver) return;
        field = new SkyField(context);
        again();
      });
    }, 900);
    window.addEventListener("resize", again);
    return () => {
      isOver = true;
      clearTimeout(soon);
      window.removeEventListener("resize", again);
    };
  }, []);

  useSceneProgress(section, (value) => {
    progress.current = value;
    section.current?.style.setProperty("--p", value.toFixed(4));
    paint.current?.(value);
  });

  return (
    <section
      ref={section}
      className={`${ui.scene} ${styles.view}`}
      data-stage="view"
      aria-labelledby={labelledBy}
    >
      <div className={ui.pinned}>
        <canvas ref={canvas} className={styles.field} aria-hidden="true" />
        <div className={styles.words}>
          <p className={styles.times} aria-hidden="true">
            <span ref={figure}>100</span>×
          </p>
          {children}
        </div>
      </div>
    </section>
  );
}
