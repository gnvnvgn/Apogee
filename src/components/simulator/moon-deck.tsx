"use client";

import { type ReactNode, type Ref, useEffect, useRef, useState } from "react";
import {
  CLEAR,
  isLocked,
  MOON_FUEL,
  moonDue,
  moonPlan,
  moonSpeed,
  type MoonState,
  nextMoon,
} from "@/lib/simulator/moon";
import ui from "../ui.module.css";
import { Command, Pilot, TopBar } from "./controls";
import { Achievements, Figures, Won } from "./end";
import end from "./end.module.css";
import { Achieved, FlightPlan } from "./flight-plan";
import styles from "./flight.module.css";
import { Dial, Gauge } from "./instruments";
import { Hold } from "./landing-deck";
import own from "./moon-deck.module.css";
import { coachMoon, moonEndWords, walkLines } from "./moon-words";
import shared from "./simulator.module.css";
import type { Moon } from "./use-moon";
import { clockText, heightText, oneText, speedText } from "./words";

const whole = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 0 });

/** Black, with a few words, between one place and the next. */
export function Between({ phase }: { phase: "leaving" | "arriving" | "moon" }) {
  return (
    <div className={own.black} data-phase={phase}>
      {phase === "arriving" && (
        <div role="status">
          <p>Three days later</p>
          <p>In orbit around the Moon</p>
        </div>
      )}
    </div>
  );
}

/** Flying the lander from orbit to the ground. */
export function MoonDeck({
  moon,
  big,
  onStop,
}: {
  moon: Moon;
  big: Ref<HTMLButtonElement>;
  onStop: () => void;
}) {
  const { state, moments } = moon.shown;
  const action = nextMoon(state);
  const { isDue, wait } = moonDue(state);
  const step = moonPlan.find(({ id }) => id === action);
  const isDown = state.ending === "landed";
  const help = isDown
    ? { text: "You are on the Moon! Open the hatch when you are ready." }
    : state.ending
      ? { text: "" }
      : coachMoon(state, moon.isAuto);
  const [high, unit] = heightText(state.height);
  const speed = moonSpeed(state);
  const fuel = state.fuel / MOON_FUEL;
  const isByHand = state.part === "hover" && !state.ending;
  const hint = isDown
    ? "Take the ladder"
    : !action
      ? "Hold on"
      : isDue
        ? moon.isAuto
          ? "Automatic"
          : "Press now"
        : `In about ${clockText(Math.ceil(wait)).slice(2)}`;

  return (
    <>
      {state.step === 2 && <div className={own.dip} aria-hidden="true" />}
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
          title="Moon landing"
          plan={moonPlan}
          moments={moments}
          time={state.time}
        />
        <Achieved moments={moments} time={state.time} pace={moon.pace} />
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
                share={speed / (state.part === "hover" ? 20 : 1_700)}
              />
              <Ground state={state} moon={moon} isByHand={isByHand} />
              <Dial
                name="Height"
                value={high}
                unit={unit}
                share={
                  state.height /
                  (state.step < 2 ? 125_000 : state.part === "hover" ? 150 : 16_000)
                }
              />
            </div>
            <div className={styles.strip}>
              <Pilot game={moon} />
              <Command
                ref={big}
                name={isDown ? "Step outside" : (step?.name ?? "Touchdown")}
                code={isDown ? undefined : step?.code}
                hint={hint}
                isDue={isDown || (isDue && Boolean(action))}
                isOff={!isDown && !action}
                share={isDown || isDue ? 1 : 1 - wait / 60}
                onPress={() => {
                  if (isDown) moon.stepOut();
                  else if (action && isDue) moon.do(action);
                }}
              />
              <Gauge
                name="Fuel"
                share={fuel}
                text={`${Math.round(fuel * 100)}%`}
                isGood={fuel > 0.1}
              />
            </div>
          </div>
        </div>
        <TopBar game={moon} ground="From the Moon" onStop={onStop} />
      </div>
    </>
  );
}

/** The ground below, with the boulders and the clear spot, and the stick in four buttons. */
function Ground({
  state,
  moon,
  isByHand,
}: {
  state: MoonState;
  moon: Moon;
  isByHand: boolean;
}) {
  const { hold, isAuto } = moon;
  const { distance, climb } = state;
  const locked = isLocked(state) || state.ending === "landed";
  // From 260 m before the clear spot to 80 m past it.
  const place = 14 + 212 * Math.min(1, Math.max(0, (distance + 260) / 340));
  const isNear = Math.abs(distance) < 260;
  const isLow = state.part === "approach" || state.part === "hover";
  return (
    <div className={styles.aim} data-good={locked ? "" : undefined}>
      <p>{isByHand || state.ending ? "Ground below you" : "Way down"}</p>
      <div aria-hidden="true" hidden={!isLow}>
        <svg viewBox="0 0 240 64">
          <path className={styles.sea} d="M0 50H240" />
          <path
            className={own.rocks}
            d="M22 50l5-7 7-1 5 8ZM48 50l4-5 6 1 3 4ZM68 50l7-11 9 2 4 9ZM96 50l5-6 6 1 3 5ZM114 50l6-9 8 3 2 6ZM206 50l5-6 7 1 3 5ZM224 50l4-5 5 1 2 4Z"
          />
          <path className={own.clear} d="M160 53H192" />
          <g style={{ translate: `${(isNear ? place : 14).toFixed(1)}px 0` }}>
            <path className={own.craft} d="M-6 24H6L8 32H-8ZM-8 32L-12 40M8 32L12 40" />
            <path className={styles.fall} d="M0 40V49" />
          </g>
        </svg>
      </div>
      <p>
        <strong>
          {state.part === "orbit"
            ? "In orbit"
            : !isNear
              ? `${whole.format(Math.abs(distance) / 1000)} km to go`
              : locked
                ? "Above clear ground"
                : `${whole.format(Math.max(0, Math.abs(distance) - CLEAR))} m to clear ground`}
        </strong>
        {isByHand && (
          <span className={own.sink}> sinking {oneText(Math.max(0, -climb))} m/s</span>
        )}
      </p>
      <div className={`${styles.sides} ${own.stick}`} hidden={!isLow}>
        <Hold
          steer={-1}
          isOff={!isByHand}
          isNeeded={!isAuto && !locked && distance > 0}
          onAim={(at) => hold(at, undefined)}
        >
          Back
        </Hold>
        <Hold
          steer={-1}
          isOff={!isByHand}
          isNeeded={!isAuto && isByHand && state.height < 30 && climb < -2.6}
          onAim={(at) => hold(undefined, at)}
        >
          Slower
        </Hold>
        <Hold
          steer={1}
          isOff={!isByHand}
          isNeeded={false}
          onAim={(at) => hold(undefined, at)}
        >
          Faster
        </Hold>
        <Hold
          steer={1}
          isOff={!isByHand}
          isNeeded={!isAuto && !locked && distance < 0}
          onAim={(at) => hold(at, undefined)}
        >
          Forward
        </Hold>
      </div>
    </div>
  );
}

/** The first steps. The words follow what you see. */
export function Walk({ moon, ref }: { moon: Moon; ref: Ref<HTMLHeadingElement> }) {
  const [line, setLine] = useState(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => {
    timers.current = walkLines.map(([at], i) => setTimeout(() => setLine(i), at * 1000));
    return () => timers.current.forEach(clearTimeout);
  }, []);
  return (
    <section className={`${end.show} ${own.walk}`} aria-labelledby="walk-title">
      <p>Outside</p>
      <h1 id="walk-title" ref={ref} tabIndex={-1}>
        Your first steps
      </h1>
      <p key={line} role="status">
        {walkLines[line][1]}
      </p>
      <div>
        <i aria-hidden="true" />
        <button type="button" className={shared.stop} onClick={moon.skip}>
          Skip
        </button>
      </div>
    </section>
  );
}

function Source({ href, children }: { href: string; children: ReactNode }) {
  return <a href={href}>{children}</a>;
}

export function MoonEnd({
  moon,
  ref,
  onFly,
  onBuild,
}: {
  moon: Moon;
  ref: Ref<HTMLHeadingElement>;
  onFly: () => void;
  onBuild: () => void;
}) {
  const { state, moments } = moon.shown;
  const { title, text } = moonEndWords(state);
  const isDown = state.ending === "landed";
  return (
    <section className={end.end} aria-labelledby="end-title">
      <h1 id="end-title" ref={ref} tabIndex={-1}>
        {title}
      </h1>
      <p>{text}</p>
      <Figures
        rows={[
          ["Speed at touchdown", oneText((state.impact ?? 0) * 3.6), "km/h"],
          ["Way down", clockText(state.time).slice(2)],
          ["Fuel left", Math.round((state.fuel / MOON_FUEL) * 100), "%"],
        ]}
      />
      <div className={own.real}>
        <h2>How it went in 1969</h2>
        <p>
          The computer of Apollo 11 also headed for a field of boulders. Neil Armstrong
          took over and flew on to smoother ground. Michael Collins stayed in the command
          module, in orbit. Only the lander went down, so the crew stepped out of that.
        </p>
        <p>
          Sources:{" "}
          <Source href="https://www.nasa.gov/history/apollo-11-mission-overview/">
            Apollo 11 mission overview
          </Source>
          ,{" "}
          <Source href="https://www.nasa.gov/wp-content/uploads/static/apollo50th/pdf/A11_MissionReport.pdf">
            Mission report
          </Source>
          , NASA. The figures of your own flight are ours.
        </p>
      </div>
      <Won won={moon.won} />
      <Achievements moments={moments} />
      <div className={end.again}>
        <button type="button" className={shared.go} onClick={moon.again}>
          {isDown ? "Land again" : "Try the landing again"}
        </button>
        <button type="button" className={ui.button} onClick={onFly}>
          New flight
        </button>
        <button type="button" className={ui.button} onClick={onBuild}>
          Change the rocket
        </button>
      </div>
    </section>
  );
}
