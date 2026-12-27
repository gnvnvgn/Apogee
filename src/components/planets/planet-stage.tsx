"use client";

import { useEffect, useRef } from "react";
import { useMotion } from "../motion";
import ui from "../ui.module.css";
import type { FlightPlan } from "./flight";
import styles from "./planet.module.css";

/** The planet behind the whole page. Without 3D, flat pictures show instead. */
export function PlanetStage({ plan }: { plan: FlightPlan }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const flight = useRef<{ move: (moving: boolean) => void; stop: () => void }>(undefined);
  const { moving, button } = useMotion();
  const wish = useRef(moving);

  useEffect(() => {
    wish.current = moving;
    flight.current?.move(moving);
  }, [moving]);

  useEffect(() => {
    const element = canvas.current;
    const main = element?.closest("main");
    if (!element || !main) return;
    const giveUp = () => main.setAttribute("data-flat", "");
    if (typeof WebGLRenderingContext === "undefined") return giveUp();
    let isOver = false;
    void import("./flight").then(({ startFlight }) => {
      if (isOver) return;
      flight.current = startFlight(element, main, plan);
      if (!flight.current) return giveUp();
      flight.current.move(wish.current);
    }, giveUp);
    return () => {
      isOver = true;
      flight.current?.stop();
      flight.current = undefined;
    };
  }, [plan]);

  return (
    <>
      <canvas
        ref={canvas}
        className={`${ui.backdrop} ${styles.stage}`}
        aria-hidden="true"
      />
      {button}
    </>
  );
}
