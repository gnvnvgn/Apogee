"use client";

import { type ReactNode, type Ref, useEffect, useRef } from "react";
import { landingPlan } from "@/lib/simulator/events";
import { DECK, landingDue, LOCK, nextLanding, speedOf } from "@/lib/simulator/landing";
import { Command, Pilot, TopBar } from "./controls";
import { Achieved, FlightPlan } from "./flight-plan";
import styles from "./flight.module.css";
import { Dial, Gauge } from "./instruments";
import type { Game } from "./use-game";
import { clockText, coachBack, heightText, speedText } from "./words";

const whole = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 0 });

/** Steering the main stage back to a ship at sea. */
export function LandingDeck({ game, big }: { game: Game; big: Ref<HTMLButtonElement> }) {
  const { back, rocket } = game.shown;
  if (!back) return null;
  const { state, off, moments } = back;
  const action = nextLanding(state);
  const { isDue, wait } = landingDue(rocket, state);
  const step = landingPlan.find(({ id }) => id === action);
  const help = state.ending ? { text: "" } : coachBack(state, off, game.isAuto);
  const [high, unit] = heightText(state.height);
  const speed = speedOf(state);
  const fuel = state.fuel / (rocket.stages[0].fuel * rocket.reserve);
  const hint = !action
    ? "Hold it above the deck"
    : isDue
      ? game.isAuto
        ? "Automatic"
        : "Press now"
      : `In about ${clockText(Math.ceil(wait)).slice(2)}`;

  return (
    <>
      <div className={styles.deck}>
        <dl className={styles.top}>
          <div>
            <dt>Time</dt>
            <dd>{clockText(state.time)}</dd>
          </div>
          <div>
            <dt>Height</dt>
            <dd>
              {high} <span>{unit}</span>
            </dd>
          </div>
          <div>
            <dt>Speed</dt>
            <dd>
              {speedText(speed)} <span>km/h</span>
            </dd>
          </div>
        </dl>
        <FlightPlan
          title="Way back"
          plan={landingPlan}
          moments={moments}
          time={state.time}
        />
        <Achieved moments={moments} time={state.time} pace={game.pace} />
        <div className={styles.controls}>
          {help.text && (
            <p
              className={styles.coach}
              role="status"
              data-urgent={"isUrgent" in help && help.isUrgent ? "" : undefined}
            >
              {help.text}
            </p>
          )}
          <div className={styles.console}>
            <div className={styles.dials}>
              <Dial
                name="Speed"
                value={speedText(speed)}
                unit="km/h"
                share={speed / 2_700}
              />
              <Aim
                off={off}
                hasFins={state.fins > 0.9}
                onAim={game.aim}
                isAuto={game.isAuto}
              />
              <Dial
                name="Height"
                value={high}
                unit={unit}
                share={state.height / 125_000}
              />
            </div>
            <div className={styles.strip}>
              <Pilot game={game} />
              <Command
                ref={big}
                name={step?.name ?? "Touchdown"}
                hint={hint}
                isDue={isDue && Boolean(action)}
                isOff={!action}
                share={isDue ? 1 : 1 - wait / 60}
                onPress={() => action && game.doLanding(action)}
              />
              <Gauge
                name="Fuel"
                share={fuel}
                text={`${Math.min(100, Math.round(fuel * 100))}%`}
                isGood={fuel > 0.12}
              />
            </div>
          </div>
        </div>
        <TopBar game={game} ground="From the ship" onStop={game.back} />
      </div>
    </>
  );
}

/** Where it will come down, seen against the ship. Both ends lie far away. */
function Aim({
  off,
  hasFins,
  onAim,
  isAuto,
}: {
  off: number;
  hasFins: boolean;
  onAim: (steer: number) => void;
  isAuto: boolean;
}) {
  // Holding an arrow key works anywhere on the page, except where the key has its own job.
  const latest = useRef(onAim);
  useEffect(() => {
    latest.current = onAim;
  });
  useEffect(() => {
    if (!hasFins) return;
    const keys: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1 };
    const aim = (event: KeyboardEvent) => {
      const steer = keys[event.key];
      const { target } = event;
      if (!steer || (target instanceof HTMLElement && target.closest("input"))) return;
      event.preventDefault();
      if (!event.repeat) latest.current(event.type === "keydown" ? steer : 0);
    };
    window.addEventListener("keydown", aim);
    window.addEventListener("keyup", aim);
    return () => {
      window.removeEventListener("keydown", aim);
      window.removeEventListener("keyup", aim);
    };
  }, [hasFins]);
  const isLocked = hasFins && Math.abs(off) < LOCK;
  // Small misses near the ship show up large, and large ones still fit.
  const place = Math.sign(off) * Math.min(1, Math.log1p(Math.abs(off) / 25) / 4.2);
  const isGood = Math.abs(off) < DECK * 0.8;
  const side = off < 0 ? "short of the ship" : "past the ship";
  return (
    <div className={styles.aim} data-good={isGood ? "" : undefined}>
      <p>Expected landing point</p>
      <div aria-hidden="true">
        <svg viewBox="0 0 240 64">
          <path className={styles.sea} d="M0 46H240" />
          <path className={styles.vessel} d="M96 42H144L139 51H101Z" />
          <g style={{ translate: `${(place * 108).toFixed(1)}px 0` }}>
            <path className={styles.fall} d="M120 6V40" />
            <path className={styles.point} d="M120 42L113 30H127Z" />
          </g>
        </svg>
      </div>
      <p>
        <strong>
          {isLocked
            ? isGood
              ? "Locked on the ship"
              : "Locking on"
            : `${whole.format(Math.abs(off))} m ${side}`}
        </strong>
      </p>
      <div className={styles.sides}>
        <Hold
          steer={-1}
          isOff={!hasFins}
          isNeeded={!isAuto && !isLocked && off > 0}
          onAim={onAim}
        >
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <path d="M12 4L6 10L12 16" />
          </svg>
          Back
        </Hold>
        <Hold
          steer={1}
          isOff={!hasFins}
          isNeeded={!isAuto && !isLocked && off < 0}
          onAim={onAim}
        >
          Further
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <path d="M8 4L14 10L8 16" />
          </svg>
        </Hold>
      </div>
    </div>
  );
}

/** Steers as long as you hold it. A press without a pointer steers for a moment. */
export function Hold({
  steer,
  isOff,
  isNeeded,
  onAim,
  children,
}: {
  steer: number;
  isOff: boolean;
  /** This is the way to the ship. */
  isNeeded: boolean;
  onAim: (steer: number) => void;
  children: ReactNode;
}) {
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const release = () => onAim(0);
  return (
    <button
      type="button"
      disabled={isOff}
      data-needed={isNeeded && !isOff ? "" : undefined}
      onPointerDown={() => {
        clearTimeout(timer.current);
        onAim(steer);
      }}
      onPointerUp={release}
      onPointerLeave={release}
      onPointerCancel={release}
      onClick={({ detail }) => {
        if (detail) return;
        clearTimeout(timer.current);
        onAim(steer);
        timer.current = setTimeout(release, 900);
      }}
    >
      {children}
    </button>
  );
}
