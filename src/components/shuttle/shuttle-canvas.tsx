"use client";

import { useEffect, useRef } from "react";
import styles from "./shuttle-canvas.module.css";

/**
 * The shuttle in 3D, behind the words of its story. Browsers without 3D keep the drawings.
 */
export function ShuttleCanvas() {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const element = canvas.current;
    const main = element?.closest("main");
    if (!element || !main) return;
    let stop: (() => void) | undefined;
    let isOver = false;
    const giveUp = () => {
      if (!isOver) main.dataset.three = "none";
    };
    if (typeof WebGLRenderingContext === "undefined") giveUp();
    else {
      import("./shuttle-stage").then(({ startShuttle }) => {
        if (isOver) return;
        stop = startShuttle(element, main);
        if (!stop) giveUp();
      }, giveUp);
    }
    return () => {
      isOver = true;
      stop?.();
      delete main.dataset.three;
    };
  }, []);

  return <canvas ref={canvas} className={styles.canvas} aria-hidden="true" />;
}
