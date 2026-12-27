"use client";

import { type PointerEvent, type ReactNode, useEffect, useRef } from "react";
import { presets } from "@/lib/simulator/parts";
import { nextLanding } from "@/lib/simulator/landing";
import { useMotion } from "../motion";
import ui from "../ui.module.css";
import { Builder, type Real } from "./builder";
import { Pills, Zoom } from "./controls";
import { End, LandingEnd, Show } from "./end";
import { FlightDeck, useCommand } from "./flight-deck";
import { LandingDeck } from "./landing-deck";
import styles from "./simulator.module.css";
import type { Hour } from "./sky";
import { Between, MoonDeck, MoonEnd, Walk } from "./moon-deck";
import { type Phase, useGame } from "./use-game";
import { isAtMoon, useMoon } from "./use-moon";

const hours: [Hour, string][] = [
  ["day", "Day"],
  ["evening", "Sunset"],
  ["night", "Night"],
];

/** The part of the screen that panels leave free, so the rocket stands in the middle of it. */
function room(phase: Phase) {
  const wide = window.innerWidth >= 1024;
  switch (phase) {
    case "build":
      return wide ? { x: -0.02, y: 0.09, room: 0.62 } : { x: 0, y: -0.02, room: 0.7 };
    case "show":
      return { x: wide ? 0.08 : 0, y: 0.07, room: wide ? 0.86 : 0.75 };
    case "over":
    case "landed":
      return wide ? { x: 0.17, y: 0, room: 0.8 } : { x: 0, y: 0.24, room: 0.4 };
    case "moon":
      return wide ? { x: 0, y: 0.13, room: 0.5 } : { x: 0, y: 0.12, room: 0.3 };
    case "leaving":
      return { x: 0, y: 0, room: 0.6 };
    case "walk":
      return { x: 0.1, y: 0.05, room: 0.8 };
    case "home":
      return wide ? { x: 0.38, y: 0, room: 0.8 } : { x: 0, y: 0.5, room: 0.5 };
    case "landing":
      return wide ? { x: 0, y: 0.16, room: 0.44 } : { x: 0, y: 0.17, room: 0.34 };
    default:
      return wide ? { x: 0, y: 0.13, room: 0.5 } : { x: 0, y: 0.15, room: 0.38 };
  }
}

/** Parts of the trip to the Moon that look like a part of the flight at Earth. */
const looks: Partial<Record<Phase, Phase>> = {
  leaving: "flight",
  arriving: "landing",
  moon: "landing",
  walk: "show",
  home: "landed",
};

export function Simulator({
  children,
  real,
}: {
  children: ReactNode;
  real: readonly Real[];
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const { allowed, moving, button } = useMotion();
  const game = useGame(presets.allround, canvas, room, !moving);
  const { phase, shown } = game;
  const moonCanvas = useRef<HTMLCanvasElement>(null);
  const moon = useMoon({
    phase,
    toPhase: game.toPhase,
    design: game.design,
    canvas: moonCanvas,
    room,
    isStill: !moving,
  });
  const isMoon = isAtMoon(phase);
  /** What the mouse and the keys work on. */
  const eye = isMoon ? moon : game;
  const { pace } = eye;
  const { state, back } = shown;
  const { press, asked, action } = useCommand(game);
  const heading = useRef<HTMLHeadingElement>(null);
  const big = useRef<HTMLButtonElement>(null);

  // Move the focus along when the screen changes, but not when the page opens.
  const before = useRef(phase);
  useEffect(() => {
    if (before.current === phase) return;
    before.current = phase;
    if (phase === "arriving") moon.start();
    if (phase === "flight" || phase === "landing" || phase === "moon")
      big.current?.focus({ preventScroll: true });
    else heading.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [phase, moon]);

  // Keys for those who fly with the keyboard.
  const keys = useRef<(key: string, isUp?: boolean) => boolean>(() => false);
  useEffect(() => {
    keys.current = (key, isUp) => {
      if (phase === "landing" && ["a", "d", "ArrowLeft", "ArrowRight"].includes(key)) {
        game.aim(isUp ? 0 : key === "a" || key === "ArrowLeft" ? -1 : 1);
        return true;
      }
      if (phase === "moon") {
        const stick: Record<string, [number | undefined, number | undefined]> = {
          a: [-1, undefined],
          ArrowLeft: [-1, undefined],
          d: [1, undefined],
          ArrowRight: [1, undefined],
          w: [undefined, -1],
          ArrowUp: [undefined, -1],
          s: [undefined, 1],
          ArrowDown: [undefined, 1],
        };
        const way = stick[key];
        if (way) {
          moon.hold(way[0] && (isUp ? 0 : way[0]), way[1] && (isUp ? 0 : way[1]));
          return true;
        }
      }
      if (isUp) return false;
      if (key === "+" || key === "=") return (eye.zoom(0.8), true);
      if (key === "-") return (eye.zoom(1.25), true);
      if (key === "p" && ["flight", "landing", "moon"].includes(phase)) {
        eye.setPace(pace ? 0 : 1);
        return true;
      }
      if (phase === "landing" && key === " " && back) {
        const next = nextLanding(back.state);
        if (next) game.doLanding(next);
        return true;
      }
      if (phase === "moon" && key === " ") {
        big.current?.click();
        return true;
      }
      if (phase !== "flight") return false;
      if (key === "a" || key === "ArrowLeft") game.nudge(-2);
      else if (key === "d" || key === "ArrowRight") game.nudge(2);
      else if (key === " " && action) press();
      else if (key === "w" || key === "ArrowUp")
        game.push(Math.min(1, state.throttle + 0.05));
      else if (key === "s" || key === "ArrowDown")
        game.push(Math.max(0, state.throttle - 0.05));
      else return false;
      return true;
    };
  });
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target as HTMLElement;
      const isField = target.closest("input, textarea, select, [role=dialog], [popover]");
      // A button already answers to the space bar.
      const isButton = event.key === " " && target.closest("button, a");
      if (isField || isButton) return;
      if (keys.current(event.key.length === 1 ? event.key.toLowerCase() : event.key)) {
        event.preventDefault();
      }
    };
    const onUp = ({ key }: KeyboardEvent) =>
      keys.current(key.length === 1 ? key.toLowerCase() : key, true);
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onUp);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onUp);
    };
  }, []);

  // One finger or the mouse turns the view, two fingers zoom, and a click chooses a part.
  const held = useRef(new Map<number, { x: number; y: number }>());
  const moved = useRef(0);
  const onDown = (event: PointerEvent<HTMLDivElement>) => {
    if (!held.current.size) moved.current = 0;
    held.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const onMove = (event: PointerEvent) => {
    const before = held.current.get(event.pointerId);
    if (!before) return;
    const here = { x: event.clientX, y: event.clientY };
    const [dx, dy] = [here.x - before.x, here.y - before.y];
    held.current.set(event.pointerId, here);
    const [other] = [...held.current].filter(([id]) => id !== event.pointerId);
    if (other) {
      const far = (point: { x: number; y: number }) =>
        Math.max(20, Math.hypot(point.x - other[1].x, point.y - other[1].y));
      moved.current += 99;
      return eye.zoom(far(before) / far(here));
    }
    moved.current += Math.abs(dx) + Math.abs(dy);
    eye.turn(dx * 0.006, event.pointerType === "mouse" ? dy * 0.004 : 0);
  };
  const onUp = (event: PointerEvent<HTMLDivElement>) => {
    const wasHeld = held.current.delete(event.pointerId);
    eye.letGo();
    if (!wasHeld || event.type !== "pointerup" || moved.current > 6) return;
    if (phase !== "build") return;
    const box = event.currentTarget.getBoundingClientRect();
    game.choosePart(
      game.pick(
        (event.clientX - box.left) / box.width,
        (event.clientY - box.top) / box.height,
      ),
    );
  };
  // React listens to the wheel without a way to stop the page, so this one is added by hand.
  const grab = useRef<HTMLDivElement>(null);
  const zoom = useRef(eye.zoom);
  useEffect(() => {
    zoom.current = eye.zoom;
  });
  useEffect(() => {
    const element = grab.current;
    if (!element) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const step = event.deltaMode === 1 ? event.deltaY * 30 : event.deltaY;
      zoom.current(Math.exp(Math.max(-240, Math.min(240, step)) * 0.0014));
    };
    element.addEventListener("wheel", onWheel, { passive: false });
    return () => element.removeEventListener("wheel", onWheel);
  }, []);

  return (
    <main
      className={styles.main}
      data-zone="deep"
      data-phase={looks[phase] ?? phase}
      data-hour={isMoon ? "day" : game.hour}
      data-flat={game.has3d === false ? "" : undefined}
    >
      <div className={styles.view}>
        <canvas
          ref={canvas}
          className={styles.canvas}
          data-ready={game.has3d ? "" : undefined}
          hidden={isMoon}
          aria-hidden="true"
        />
        {isMoon && (
          <canvas
            ref={moonCanvas}
            className={styles.canvas}
            data-ready={moon.has3d ? "" : undefined}
            aria-hidden="true"
          />
        )}
        <div
          ref={grab}
          className={styles.grab}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
        />
        {game.has3d === false && (
          <p className={styles.flat}>
            Your browser cannot show 3D here. The instruments still work, so you can fly.
          </p>
        )}
      </div>

      {phase === "build" && (
        <>
          <header className={styles.title}>
            <h1 ref={heading} tabIndex={-1}>
              Build your rocket
            </h1>
            {children}
          </header>
          <Builder game={game} real={real} />
          <div className={styles.tools}>
            <Zoom onZoom={game.zoom} />
            <button
              type="button"
              className={styles.stop}
              aria-pressed={game.isApart}
              onClick={game.toggleApart}
            >
              Take it apart
            </button>
            <Pills
              name="Time of day"
              options={hours}
              value={game.hour}
              onChange={game.setHour}
            />
          </div>
        </>
      )}

      {phase === "flight" && (
        <>
          <h1 className={ui.hidden}>Your flight</h1>
          <FlightDeck game={game} big={big} press={press} asked={asked} />
        </>
      )}
      {phase === "landing" && (
        <>
          <h1 className={ui.hidden}>Landing the booster</h1>
          <LandingDeck game={game} big={big} />
        </>
      )}
      {(phase === "leaving" || phase === "arriving" || phase === "moon") && (
        <Between key={phase} phase={phase} />
      )}
      {phase === "leaving" && <h1 className={ui.hidden}>Leaving Earth’s orbit</h1>}
      {phase === "moon" && (
        <>
          <h1 className={ui.hidden}>Landing on the Moon</h1>
          <MoonDeck moon={moon} big={big} onStop={game.back} />
        </>
      )}
      {phase === "walk" && <Walk moon={moon} ref={heading} />}
      {phase === "home" && (
        <MoonEnd moon={moon} ref={heading} onFly={game.launch} onBuild={game.back} />
      )}
      {phase === "show" && <Show game={game} ref={heading} />}
      {phase === "over" && <End game={game} ref={heading} />}
      {phase === "landed" && <LandingEnd game={game} ref={heading} />}
      {phase === "build" && allowed && button}
    </main>
  );
}
