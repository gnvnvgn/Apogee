"use client";

import { type PointerEvent, useRef } from "react";
import { EARTH, type FlightState, ORBIT } from "@/lib/simulator/flight";
import { cargos, type Design, type Rocket, shapeOf } from "@/lib/simulator/parts";
import type { Shown } from "./use-game";
import styles from "./flight.module.css";

const RADIANS = Math.PI / 180;
/** Where an angle from straight up lies on the dial. */
const spot = (angle: number, far: number) =>
  [100 + Math.sin(angle * RADIANS) * far, 112 - Math.cos(angle * RADIANS) * far] as const;
const at = (angle: number, far: number) =>
  spot(angle, far)
    .map((n) => n.toFixed(1))
    .join(" ");

/** The compass for the course: straight up on the left, sideways on the right. */
export function CourseDial({
  course,
  tilt,
  advice,
  isAuto,
  onSteer,
  onNudge,
}: {
  course: number;
  tilt: number;
  advice: number;
  isAuto: boolean;
  onSteer: (course: number) => void;
  onNudge: (by: number) => void;
}) {
  const dial = useRef<SVGSVGElement>(null);
  const follow = (event: PointerEvent) => {
    const box = dial.current?.getBoundingClientRect();
    if (!box) return;
    const x = ((event.clientX - box.left) / box.width) * 212 - 8 - 100;
    const y = 112 - ((event.clientY - box.top) / box.height) * 150;
    onSteer(Math.atan2(x, y) / RADIANS);
  };
  const best = Math.min(120, Math.max(0, advice));
  return (
    <div className={styles.course}>
      <svg
        ref={dial}
        viewBox="-8 0 212 150"
        aria-hidden="true"
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          follow(event);
        }}
        onPointerMove={(event) => {
          if (event.currentTarget.hasPointerCapture(event.pointerId)) follow(event);
        }}
      >
        <path className={styles.arc} d={`M${at(0, 92)}A92 92 0 0 1 ${at(120, 92)}`} />
        {[0, 15, 30, 45, 60, 75, 90, 105, 120].map((angle) => (
          <path
            key={angle}
            className={styles.tick}
            d={`M${at(angle, 92)}L${at(angle, angle % 45 ? 85 : 79)}`}
          />
        ))}
        <text x="92" y="42" textAnchor="end">
          Up
        </text>
        <text x="172" y="104" textAnchor="end">
          East
        </text>
        <path
          className={styles.best}
          d={`M${at(best - 4, 105)}L${at(best, 94)}L${at(best + 4, 105)}Z`}
        />
        <path className={styles.wish} d={`M${at(0, 0)}L${at(course, 92)}`} />
        <g transform={`translate(100 112) rotate(${tilt.toFixed(1)})`}>
          <path
            className={styles.dart}
            d="M0 -62C6 -52 7 -42 7 -30V16L13 26H-13L-7 16V-30C-7 -42 -6 -52 0 -62Z"
          />
        </g>
        <circle
          className={styles.knob}
          cx={spot(course, 92)[0]}
          cy={spot(course, 92)[1]}
          r="8"
        />
      </svg>
      <div className={styles.steer}>
        <button type="button" aria-label="Point more up" onClick={() => onNudge(-3)}>
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <path d="M12 4L6 10L12 16" />
          </svg>
        </button>
        <label>
          <span>
            Course <strong>{Math.round(course)}°</strong>
          </span>
          <input
            type="range"
            min={0}
            max={120}
            value={Math.round(course)}
            aria-valuetext={`${Math.round(course)} degrees from straight up. Advice: ${Math.round(best)}.${isAuto ? " The computer steers." : ""}`}
            onChange={(event) => onSteer(Number(event.target.value))}
          />
        </label>
        <button
          type="button"
          aria-label="Lean more to the east"
          onClick={() => onNudge(3)}
        >
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <path d="M8 4L14 10L8 16" />
          </svg>
        </button>
      </div>
    </div>
  );
}

/** A round gauge: a number in the middle and an arc that fills up. */
export function Dial({
  name,
  value,
  unit,
  share,
  mark,
  markName,
  note,
}: {
  name: string;
  value: string;
  unit: string;
  share: number;
  /** Where on the arc something happens, and what. */
  mark?: number;
  markName?: string;
  note?: string;
}) {
  // The arc runs over 270 degrees, from the lower left to the lower right.
  const long = 270;
  const part = Math.min(1, Math.max(0, share)) * long;
  const turn = 135 + (mark ?? 0) * long;
  return (
    <div className={styles.dial}>
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <circle cx="60" cy="60" r="52" pathLength="360" strokeDasharray={`${long} 360`} />
        <circle
          className={styles.filled}
          cx="60"
          cy="60"
          r="52"
          pathLength="360"
          strokeDasharray={`${part.toFixed(1)} 360`}
        />
        {mark !== undefined && (
          <path d="M106 60H118" transform={`rotate(${turn} 60 60)`} />
        )}
      </svg>
      <dl>
        <dt>{name}</dt>
        <dd>
          {value} <span>{unit}</span>
        </dd>
      </dl>
      {(note ?? markName) && <p>{note ?? markName}</p>}
    </div>
  );
}

/** The rocket itself, cut open: every tank runs empty before your eyes. */
export function Tanks({
  rocket,
  state,
  design,
}: {
  rocket: Rocket;
  state: FlightState;
  design: Design;
}) {
  const names = { main: "Main stage", upper: "Top stage", extra: "Third stage" };
  const shape = shapeOf(design);
  const { half } = shape;
  const parts: {
    name: string;
    share: number;
    isGone: boolean;
    isOn: boolean;
    path: string;
    y: number;
    tall: number;
  }[] = [];
  const box = (x: number, y: number, wide: number, tall: number) =>
    `M${x} ${-y}V${-y - tall}H${x + wide}V${-y}Z`;
  let y = 0;
  rocket.stages.forEach(({ name, fuel, tall }, i) => {
    const wide = (name === "extra" ? shape.third : half) * 2;
    const inside = tall - half * 0.5;
    parts.push({
      name: names[name],
      share: state.fuel[i] / fuel,
      isGone: i < state.stage,
      isOn: i === state.stage && state.isBurning && state.wait <= 0,
      path: box(-wide / 2, y, wide, inside),
      y,
      tall: inside,
    });
    y += tall;
  });
  if (rocket.boosters) {
    const { tall, wide } = shape.booster;
    parts.unshift({
      name: "Boosters",
      share: state.boosterFuel / rocket.boosters.fuel,
      isGone: !state.hasBoosters,
      isOn: state.isLit && state.time >= 0 && state.boosterFuel > 0,
      path: [-1, 1]
        .map((side) =>
          box(side * (half + wide / 2 + half * 0.12) - wide / 2, 0, wide, tall),
        )
        .join(""),
      y: 0,
      tall,
    });
  }
  const top = shape.cargoTall;
  const cargo = cargos[design.cargo];
  const wide = (cargo.hasNose ? shape.nose : cargo.wide / 2) * 2;
  const reach = Math.max(
    half + (rocket.boosters ? shape.booster.wide * 1.2 : 0),
    wide / 2,
  );
  const all = y + top;
  return (
    <div className={styles.tanks}>
      <svg
        viewBox={`${-reach - 0.3} ${-all - 0.3} ${reach * 2 + 0.6} ${all + 0.6}`}
        aria-hidden="true"
      >
        {parts.map(({ name, share, isGone, isOn, path, y: low, tall }) => {
          const id = `tank-${name.replace(" ", "-")}`;
          return (
            <g
              key={name}
              data-gone={isGone ? "" : undefined}
              data-on={isOn ? "" : undefined}
              data-low={share < 0.12 ? "" : undefined}
            >
              <clipPath id={id}>
                <path d={path} />
              </clipPath>
              <rect
                x={-reach}
                y={-low - tall * share}
                width={reach * 2}
                height={tall * share}
                clipPath={`url(#${id})`}
              />
              <path d={path} />
            </g>
          );
        })}
        <path
          data-gone={state.ending === "orbit" ? "" : undefined}
          d={`M${-wide / 2} ${-y}V${-y - top * 0.5}Q${-wide / 2} ${-y - top * 0.85} 0 ${-all}Q${wide / 2} ${-y - top * 0.85} ${wide / 2} ${-y - top * 0.5}V${-y}Z`}
        />
      </svg>
      <ul aria-label="Fuel left">
        {parts.toReversed().map(({ name, share, isGone, isOn }) => (
          <li
            key={name}
            data-gone={isGone ? "" : undefined}
            data-on={isOn ? "" : undefined}
            data-low={share < 0.12 ? "" : undefined}
          >
            <span>{name}</span>
            <strong>{isGone ? "Gone" : `${Math.round(share * 100)}%`}</strong>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Gauge({
  name,
  share,
  text,
  isGood,
}: {
  name: string;
  share: number;
  text: string;
  isGood?: boolean;
}) {
  return (
    <div
      className={styles.gauge}
      data-level={isGood ? "good" : share > 0.6 ? "bad" : share > 0.3 ? "high" : "good"}
    >
      <p>
        <span>{name}</span> <strong>{text}</strong>
      </p>
      <i aria-hidden="true">
        <b style={{ width: `${Math.min(1, share) * 100}%` }} />
      </i>
    </div>
  );
}

/** The path it follows from here when the engines stop, as distance and height in km. */
function coastFrom({ state, now }: Shown): [number, number][] {
  if (!state.hasLeft) return [];
  const { x, y, vx, vy } = state;
  const pull = 3.986_004e14;
  const swing = x * vy - y * vx;
  const far = Math.hypot(x, y);
  // The ellipse of the path, written with the direction of its lowest point.
  const ex = (vy * swing) / pull - x / far;
  const ey = (-vx * swing) / pull - y / far;
  const size = (swing * swing) / pull;
  const from = Math.atan2(x, y);
  const points: [number, number][] = [];
  for (let i = 0; i <= 90; i++) {
    const angle = from + (i / 90) * 0.5;
    const r = size / (1 + ex * Math.sin(angle) + ey * Math.cos(angle));
    const height = (r - EARTH) / 1000;
    if (r < 0 || height < 0 || height > 400) break;
    points.push([now.distance / 1000 + ((angle - from) * EARTH) / 1000, height]);
  }
  return points;
}

/** Seen from the side: the way so far, and where it would fall. */
export function PathMap({ shown }: { shown: Shown }) {
  const { now, trail } = shown;
  const ahead = coastFrom(shown);
  const wide = Math.max(
    200,
    (now.distance / 1000) * 1.35,
    (ahead.at(-1)?.[0] ?? 0) * 0.6,
  );
  const tall = 260;
  const x = (km: number) => (Math.max(-5, km) / wide) * 300;
  const y = (km: number) => 118 - (km / tall) * 112;
  const line = (points: [number, number][]) =>
    points.map(([a, b]) => `${x(a).toFixed(1)},${y(b).toFixed(1)}`).join(" ");
  const here: [number, number] = [now.distance / 1000, now.height / 1000];
  return (
    <figure className={styles.map}>
      <div>
        <svg viewBox="0 0 300 128" preserveAspectRatio="none" aria-hidden="true">
          <rect
            x="0"
            y={y(ORBIT / 1000 + 90)}
            width="300"
            height={y(ORBIT / 1000) - y(ORBIT / 1000 + 90)}
          />
          <path d={`M0 ${y(100)}H300`} className={styles.space} />
          <path d={`M0 ${y(0)}H300`} />
          <polyline points={line(ahead)} className={styles.ahead} />
          <polyline points={line([[0, 0], ...trail, here])} className={styles.trail} />
        </svg>
        <span
          style={{
            left: `${Math.min(97, x(here[0]) / 3)}%`,
            top: `${(y(Math.min(here[1], 250)) / 128) * 100}%`,
          }}
        />
        <p style={{ top: `${(y(100) / 128) * 100}%` }}>Space, 100 km</p>
        <p style={{ top: `${(y(212) / 128) * 100}%` }}>Orbit</p>
      </div>
      <figcaption>
        {Math.max(0, Math.round(now.distance / 1000)).toLocaleString("en-GB")} km from the
        pad
      </figcaption>
    </figure>
  );
}
