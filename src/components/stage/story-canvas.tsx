"use client";

import { useEffect, useRef } from "react";
import type { startStory } from "./story-stage";
import shared from "../shuttle/shuttle-canvas.module.css";
import styles from "./story-canvas.module.css";

type MakeShow = Parameters<typeof startStory>[2];

/** Each story has its own models, and only loads those. */
const shows: Record<string, () => Promise<MakeShow>> = {
  electron: () => import("./electron-show").then((show) => show.makeElectronShow),
  "saturn-v": () => import("./saturn-show").then((show) => show.makeSaturnShow),
  "falcon-9": () => import("./falcon-show").then((show) => show.makeFalconShow),
};

/** A story in 3D, behind its words. Browsers without 3D keep the drawings. */
export function StoryCanvas({ id }: { id: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const tags = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = canvas.current;
    const main = element?.closest("main");
    if (!element || !main) return;
    main.dataset.scene = "own";
    let stop: (() => void) | undefined;
    let isOver = false;
    const giveUp = () => {
      if (isOver) return;
      main.dataset.three = "none";
      delete main.dataset.scene;
    };
    if (typeof WebGLRenderingContext === "undefined") giveUp();
    else {
      Promise.all([import("./story-stage"), shows[id]()]).then(([stage, makeShow]) => {
        if (isOver) return;
        stop = stage.startStory(element, main, makeShow, tags.current);
        if (!stop) giveUp();
      }, giveUp);
    }
    return () => {
      isOver = true;
      stop?.();
      delete main.dataset.three;
      delete main.dataset.scene;
    };
  }, [id]);

  return (
    <>
      <canvas
        ref={canvas}
        className={`${shared.canvas} ${styles.own}`}
        aria-hidden="true"
      />
      <div ref={tags} className={styles.tags} aria-hidden="true" />
    </>
  );
}
