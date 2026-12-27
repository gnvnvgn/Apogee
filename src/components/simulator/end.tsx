"use client";

import { type ReactNode, type Ref, useEffect, useState } from "react";
import type { Moment } from "@/lib/simulator/events";
import { speedOf } from "@/lib/simulator/landing";
import { missions } from "@/lib/simulator/missions";
import { Arrow } from "../arrow";
import ui from "../ui.module.css";
import styles from "./end.module.css";
import { Tick } from "./icons";
import shared from "./simulator.module.css";
import type { Game } from "./use-game";
import { useLog } from "./use-log";
import {
  clockText,
  endWords,
  heightText,
  landingWords,
  oneText,
  shows,
  speedText,
} from "./words";

/** The cargo unfolds. The words follow what you see. */
export function Show({ game, ref }: { game: Game; ref: Ref<HTMLHeadingElement> }) {
  const { name, lines } = shows[game.design.cargo];
  const [line, setLine] = useState(0);
  useEffect(() => {
    const timers = lines.map(([at], i) => setTimeout(() => setLine(i), at * 1000));
    return () => timers.forEach(clearTimeout);
  }, [lines]);
  return (
    <section className={styles.show} aria-labelledby="show-title">
      <p>Payload deployment</p>
      <h1 id="show-title" ref={ref} tabIndex={-1}>
        {name}
      </h1>
      <p key={line} role="status">
        {lines[line][1]}
      </p>
      <div>
        <i aria-hidden="true" />
        <button type="button" className={shared.stop} onClick={game.skip}>
          Skip
        </button>
      </div>
    </section>
  );
}

export function Figures({
  rows,
}: {
  rows: [name: string, value: ReactNode, unit?: string][];
}) {
  return (
    <dl className={`${shared.figures} ${styles.figures}`}>
      {rows.map(([name, value, unit]) => (
        <div key={name}>
          <dt>{name}</dt>
          <dd>
            {value} {unit && <span>{unit}</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** What went well on this flight, in the order it happened. */
export function Achievements({ moments }: { moments: readonly Moment[] }) {
  if (!moments.length) return null;
  return (
    <section className={styles.log} aria-labelledby="log-title">
      <h2 id="log-title">
        What you did{" "}
        <span>
          {moments.length} step{moments.length > 1 ? "s" : ""}
        </span>
      </h2>
      <ol>
        {moments.map(({ id, name, time }) => (
          <li key={id}>
            <time>{clockText(time)}</time> {name}
          </li>
        ))}
      </ol>
    </section>
  );
}

export function End({ game, ref }: { game: Game; ref: Ref<HTMLHeadingElement> }) {
  const { state, now, rocket, moments } = game.shown;
  const { title, text } = endWords(state);
  const isUp = state.ending === "orbit";
  const canReturn = Boolean(rocket.reserve && state.dropped);
  const left = state.fuel[state.stage] / rocket.stages[state.stage].fuel;
  const [top, unit] = heightText(state.top);
  return (
    <section className={styles.end} aria-labelledby="end-title">
      <h1 id="end-title" ref={ref} tabIndex={-1}>
        {title}
      </h1>
      <p>{text}</p>
      <Figures
        rows={[
          ["Highest point", top, unit],
          [
            isUp ? "Speed in orbit" : "Speed at the end",
            speedText(isUp ? now.orbitSpeed : now.speed),
            "km/h",
          ],
          ["Flight time", clockText(state.time).slice(2)],
          isUp
            ? ["Fuel left", Math.round(left * 100), "%"]
            : ["Most force", oneText(state.strongest), "g"],
        ]}
      />
      {canReturn && (
        <div className={styles.next}>
          <h2>The booster is still falling</h2>
          <p>Go back to stage separation, and bring the main stage home.</p>
          <button type="button" className={shared.go} onClick={game.comeBack}>
            Land the booster <Arrow />
          </button>
        </div>
      )}
      <Won won={game.won} />
      <Achievements moments={moments} />
      <div className={styles.again}>
        <button
          type="button"
          className={canReturn ? ui.button : shared.go}
          onClick={game.launch}
        >
          Fly again
        </button>
        <button type="button" className={ui.button} onClick={game.back}>
          Change the rocket
        </button>
      </div>
    </section>
  );
}

export function LandingEnd({ game, ref }: { game: Game; ref: Ref<HTMLHeadingElement> }) {
  const { back, rocket } = game.shown;
  if (!back) return null;
  const { state, moments } = back;
  const { title, text } = landingWords(state);
  const isDown = state.ending === "landed";
  return (
    <section className={styles.end} aria-labelledby="end-title">
      <h1 id="end-title" ref={ref} tabIndex={-1}>
        {title}
      </h1>
      <p>{text}</p>
      <Figures
        rows={[
          [
            isDown ? "Speed at touchdown" : "Speed at the end",
            speedText(state.impact ?? speedOf(state)),
            "km/h",
          ],
          [
            "From the middle",
            Math.abs(Math.round(state.distance - state.ship)).toLocaleString("en-GB"),
            "m",
          ],
          ["Time since lift-off", clockText(state.time).slice(2)],
          [
            "Fuel left",
            Math.round((state.fuel / rocket.stages[0].fuel) * 1000) / 10,
            "%",
          ],
        ]}
      />
      <Won won={game.won} />
      <Achievements moments={moments} />
      <div className={styles.again}>
        <button type="button" className={shared.go} onClick={game.comeBack}>
          {isDown ? "Land it again" : "Try the landing again"}
        </button>
        <button type="button" className={ui.button} onClick={game.launch}>
          New flight
        </button>
        <button type="button" className={ui.button} onClick={game.back}>
          Change the rocket
        </button>
      </div>
    </section>
  );
}

/** The challenges this flight completed, and the one to try next. */
export function Won({ won }: { won: Game["won"] }) {
  const { done } = useLog();
  const next = missions.find(({ id }) => !done.includes(id));
  return (
    <div className={styles.won}>
      {won.map(({ id, name, goal }) => (
        <p key={id} data-done="">
          <Tick />
          <span>
            <strong>Challenge done: {name}.</strong> {goal}
          </span>
        </p>
      ))}
      {next && (
        <p>
          <Tick />
          <span>
            <strong>Next: {next.name}.</strong> {next.goal}
          </span>
        </p>
      )}
    </div>
  );
}
