"use client";

import { useEffect, useRef } from "react";
import ui from "../ui.module.css";
import styles from "./telescope.module.css";

const scripts = {
  hubble: () => import("./hubble-script"),
  webb: () => import("./webb-script"),
  roman: () => import("./roman-script"),
};

/**
 * The telescope behind the whole page. The 3D code loads after the page itself; until then,
 * and in browsers without 3D, the flat drawings show.
 */
export function TelescopeStage({ id }: { id: keyof typeof scripts }) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const element = canvas.current;
    const main = element?.closest("main");
    if (!element || !main) return;
    const giveUp = () => main.setAttribute("data-flat", "");
    if (typeof WebGLRenderingContext === "undefined") return giveUp();
    let stop: (() => void) | undefined;
    let isOver = false;
    void Promise.all([import("./flight"), scripts[id]()]).then(
      ([{ startFlight }, { makeModel, script }]) => {
        if (isOver) return;
        stop = startFlight(element, main, makeModel, script);
        if (!stop) giveUp();
      },
      giveUp,
    );
    return () => {
      isOver = true;
      stop?.();
    };
  }, [id]);

  return (
    <canvas
      ref={canvas}
      className={`${ui.backdrop} ${styles.stage}`}
      aria-hidden="true"
    />
  );
}
