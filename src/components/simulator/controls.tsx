import type { ReactNode, Ref } from "react";
import styles from "./flight.module.css";
import shared from "./simulator.module.css";
import type { Pace } from "./use-game";
import type { View } from "./stage";

/** A few choices of which one is on. */
export function Pills<Value extends string | number | boolean>({
  name,
  options,
  value,
  onChange,
}: {
  name: string;
  options: readonly (readonly [Value, ReactNode])[];
  value: Value;
  onChange: (value: Value) => void;
}) {
  return (
    <div className={shared.pills} role="group" aria-label={name}>
      {options.map(([id, label]) => (
        <button
          key={String(id)}
          type="button"
          aria-pressed={id === value}
          onClick={() => onChange(id)}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

/** Closer and further away, for those without a wheel. */
export function Zoom({ onZoom }: { onZoom: (by: number) => void }) {
  return (
    <div className={shared.pills} role="group" aria-label="Zoom">
      <button type="button" aria-label="Zoom out" onClick={() => onZoom(1.3)}>
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <path d="M3 8H13" />
        </svg>
      </button>
      <button type="button" aria-label="Zoom in" onClick={() => onZoom(1 / 1.3)}>
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <path d="M3 8H13M8 3V13" />
        </svg>
      </button>
    </div>
  );
}

const paces: [Pace, string][] = [
  [0, "Pause"],
  [1, "1×"],
  [4, "4×"],
  [10, "10×"],
];

/** What the bar needs to know, of the flight or of the landing on the Moon. */
interface Helm {
  shown: { isSlowed: boolean };
  pace: Pace;
  setPace: (pace: Pace) => void;
  view: View;
  setView: (view: View) => void;
  zoom: (by: number) => void;
}

/** Time, camera and the way out, at the top of the screen. */
export function TopBar({
  game,
  ground,
  onStop,
}: {
  game: Helm;
  /** What the camera on the ground is called here. */
  ground: string;
  onStop: () => void;
}) {
  const views: [View, string][] = [
    ["follow", "Beside it"],
    ["ground", ground],
    ["board", "On board"],
  ];
  return (
    <div className={styles.bar}>
      {game.shown.isSlowed && game.pace > 1 && (
        <p className={styles.slowed}>1× for this step</p>
      )}
      <Pills
        name="Speed of time"
        options={paces}
        value={game.pace}
        onChange={game.setPace}
      />
      <Pills name="Camera" options={views} value={game.view} onChange={game.setView} />
      <Zoom onZoom={game.zoom} />
      <button type="button" className={shared.stop} onClick={onStop}>
        Stop
      </button>
    </div>
  );
}

/** Who flies: you or the computer. */
export function Pilot({
  game,
}: {
  game: { isAuto: boolean; setAuto: (isAuto: boolean) => void };
}) {
  return (
    <div className={styles.pilot} role="group" aria-label="Who flies">
      <button
        type="button"
        aria-pressed={!game.isAuto}
        onClick={() => game.setAuto(false)}
      >
        <svg viewBox="0 0 20 20" aria-hidden="true">
          <circle cx="10" cy="6.4" r="3.2" />
          <path d="M3.8 17.2C4.2 13.4 6.6 11.8 10 11.8S15.8 13.4 16.2 17.2" />
        </svg>
        You fly
      </button>
      <button type="button" aria-pressed={game.isAuto} onClick={() => game.setAuto(true)}>
        <svg viewBox="0 0 20 20" aria-hidden="true">
          <rect x="4.5" y="4.5" width="11" height="11" rx="2.5" />
          <path d="M8 1.800V4.500M12 1.800V4.500M8 15.500V18.200M12 15.500V18.200M1.8 8H4.500M1.8 12H4.500M15.5 8H18.200M15.5 12H18.2" />
        </svg>
        Computer
      </button>
    </div>
  );
}

/** The one large button: the next step by its real name, and how soon it is needed. */
export function Command({
  ref,
  code,
  name,
  hint,
  isDue,
  isOff,
  share,
  onPress,
}: {
  ref?: Ref<HTMLButtonElement>;
  code?: string;
  name: string;
  hint: string;
  isDue: boolean;
  isOff?: boolean;
  /** How far along it is, from 0 to 1. */
  share: number;
  onPress: () => void;
}) {
  return (
    <button
      ref={ref}
      type="button"
      className={styles.command}
      data-now={isDue ? "" : undefined}
      aria-disabled={isOff}
      onClick={onPress}
    >
      <i aria-hidden="true" style={{ scale: `${Math.min(1, Math.max(0, share))} 1` }} />
      <strong>
        {name}
        {code && <b>{code}</b>}
      </strong>
      <span>{hint}</span>
    </button>
  );
}
