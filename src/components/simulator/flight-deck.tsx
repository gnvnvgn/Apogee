"use client";

import { type Ref, useEffect, useMemo, useState } from "react";
import { nameOf, planOf } from "@/lib/simulator/events";
import { type Action, dueIn, isDue, nextAction, ORBIT } from "@/lib/simulator/flight";
import { Command, Pilot, TopBar } from "./controls";
import { Achieved, FlightPlan } from "./flight-plan";
import styles from "./flight.module.css";
import { CourseDial, Dial, Gauge, PathMap, Tanks } from "./instruments";
import type { Game } from "./use-game";
import { clockText, coach, heightText, oneText, speedText } from "./words";

export function FlightDeck({
  game,
  big,
  press,
  asked,
}: {
  game: Game;
  big: Ref<HTMLButtonElement>;
  press: () => void;
  asked?: Action;
}) {
  const { shown, isAuto, design } = game;
  const { rocket, state, now, advice, moments } = shown;
  const plan = useMemo(() => planOf(rocket, design.cargo), [rocket, design.cargo]);
  const action = nextAction(rocket, state);
  const isReady = isDue(rocket, state);
  const soon = dueIn(rocket, state);
  const help = coach(rocket, state, now, advice, isAuto, design.cargo);
  const [high, unit] = heightText(now.height);
  const toOrbit = Math.max(0, Math.min(1, (now.orbitSpeed - 409) / (7_800 - 409)));
  const step = action && nameOf(action, state, design.cargo);
  const isLast = state.stage === rocket.stages.length - 1;

  let hint = "Nothing to do yet";
  if (action && asked === action) hint = "Too early! Press again?";
  else if (isReady) hint = isAuto ? "Automatic" : "Press now";
  else if (soon !== undefined) hint = `In ${clockText(Math.ceil(soon)).slice(2)}`;
  else if (action === "cut" && isLast) hint = `${Math.round(toOrbit * 100)}% of orbit`;
  const share = isReady
    ? 1
    : soon !== undefined
      ? 1 - soon / 60
      : action === "cut"
        ? toOrbit
        : 0;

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
              {speedText(now.speed)} <span>km/h</span>
            </dd>
          </div>
          <div>
            <dt>Fuel</dt>
            <dd>
              {Math.round(
                (state.fuel[state.stage] / rocket.stages[state.stage].fuel) * 100,
              )}
              <span>%</span>
            </dd>
          </div>
        </dl>
        <FlightPlan title="Flight plan" plan={plan} moments={moments} time={state.time} />
        <Achieved moments={moments} time={state.time} pace={game.pace} />

        <div className={styles.controls}>
          <p
            className={styles.coach}
            role="status"
            data-urgent={help.isUrgent ? "" : undefined}
          >
            {help.text}
          </p>
          <div className={styles.console}>
            <div className={styles.dials}>
              <Dial
                name="Speed"
                value={speedText(now.speed)}
                unit="km/h"
                share={now.speed / 8_400}
                mark={7_400 / 8_400}
                note="Orbit at the mark"
              />
              <CourseDial
                course={state.course}
                tilt={state.tilt}
                advice={advice}
                isAuto={isAuto}
                onSteer={game.steer}
                onNudge={(by) => game.nudge(by)}
              />
              <Dial
                name="Height"
                value={high}
                unit={unit}
                share={now.height / 250_000}
                mark={0.4}
                note="Space at the mark"
              />
            </div>
            <div className={styles.strip}>
              <Pilot game={game} />
              <Command
                ref={big}
                name={
                  step?.name ?? (state.time < 0 ? "Counting down" : "Keep the engine on")
                }
                code={step?.code}
                hint={state.time < 0 && state.isLit ? clockText(state.time) : hint}
                isDue={isReady}
                isOff={!action}
                share={share}
                onPress={press}
              />
              <label className={styles.throttle}>
                <span>
                  Power <strong>{Math.round(state.throttle * 100)}%</strong>
                </span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={Math.round(state.throttle * 100)}
                  onChange={(event) => game.push(Number(event.target.value) / 100)}
                />
              </label>
            </div>
          </div>
        </div>

        <TopBar game={game} ground="Ground" onStop={game.back} />
      </div>
      <div className={styles.left}>
        <PathMap shown={shown} />
        <Gauge
          name="On the way to orbit"
          share={toOrbit}
          text={
            now.low > 0
              ? `Lowest point ${Math.round(now.low / 1000)} of ${ORBIT / 1000} km`
              : `${Math.round((now.orbitSpeed / 7_800) * 100)}% of the speed`
          }
          isGood
        />
      </div>

      <div className={styles.right}>
        <Tanks rocket={rocket} state={state} design={design} />
        <Gauge
          name="Wind on the hull"
          share={now.load}
          text={now.load > 0.6 ? "Danger" : now.load > 0.3 ? "High" : "Safe"}
        />
        <Gauge
          name="Force on you"
          share={(state.hasLeft ? now.force : 1) / 8}
          text={`${oneText(state.hasLeft ? now.force : 1)} g`}
        />
      </div>
    </>
  );
}

/** Asks twice before it lets go of something too early. */
export function useCommand(game: Game) {
  const { rocket, state } = game.shown;
  const action = game.phase === "flight" ? nextAction(rocket, state) : undefined;
  const isReady = isDue(rocket, state);
  const [asked, setAsked] = useState<Action>();
  useEffect(() => {
    if (!asked) return;
    const timer = setTimeout(() => setAsked(undefined), 3_000);
    return () => clearTimeout(timer);
  }, [asked]);
  const press = () => {
    if (!action) return;
    if (!isReady && asked !== action) return setAsked(action);
    setAsked(undefined);
    game.do(action);
  };
  return { press, asked: asked === action ? asked : undefined, action };
}
