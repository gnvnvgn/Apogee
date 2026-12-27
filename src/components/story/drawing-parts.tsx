import type { CSSProperties, ReactNode } from "react";
import styles from "./drawing.module.css";

/** `about` links the drawing to the text about this part, so choosing one shows the other. */
export function Part({
  about,
  body = about,
  className,
  children,
}: {
  about?: string;
  /** The same part in another step has the same name, so one can move on as the other. */
  body?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <g
      className={className}
      data-part={about}
      data-body={body}
      data-loose={className && ""}
    >
      {children}
    </g>
  );
}

/** Lines across the hull, where its sections join. */
export function Seams({ at, width }: { at: readonly number[]; width: number }) {
  return (
    <path
      className={styles.seam}
      d={at.map((y) => `M${-width / 2} ${-y}H${width / 2}`).join("")}
    />
  );
}

/** Letters painted on the hull, one below the other, starting at height `y`. */
export function Letters({
  text,
  x = 0,
  y,
  size,
  colour,
}: {
  text: string;
  x?: number;
  y: number;
  size: number;
  colour: string;
}) {
  return (
    <text className={styles.letters} fontSize={size} fill={colour}>
      {[...text].map((letter, index) => (
        <tspan key={index} x={x} y={-y + (index + 0.75) * size * 0.98}>
          {letter}
        </tspan>
      ))}
    </text>
  );
}

/** The flag of the United States, simplified, with its top left corner at `x` and `y`. */
export function Flag({ x, y, width }: { x: number; y: number; width: number }) {
  const height = width * 0.6;
  const stripe = height / 7;
  return (
    <g transform={`translate(${x} ${-y})`}>
      <path d={`M0 0H${width}V${height}H0Z`} fill="#f4f4f2" stroke="none" />
      {[0, 2, 4, 6].map((row) => (
        <path
          key={row}
          d={`M0 ${row * stripe}H${width}V${(row + 1) * stripe}H0Z`}
          fill="#b3262e"
          stroke="none"
        />
      ))}
      <path d={`M0 0H${width * 0.42}V${stripe * 4}H0Z`} fill="#27407c" stroke="none" />
    </g>
  );
}

/** The bell of an engine, hanging down from height `y`. */
export function Bell({
  x = 0,
  y,
  width,
  length,
}: {
  x?: number;
  y: number;
  width: number;
  length: number;
}) {
  const half = width / 2;
  return (
    <g transform={`translate(${x} ${-y})`}>
      <path
        fill="url(#metal)"
        d={`M${-half * 0.4} 0Q${-half * 0.9} ${length * 0.45} ${-half} ${length}H${half}Q${half * 0.9} ${length * 0.45} ${half * 0.4} 0Z`}
      />
      <path
        className={styles.seam}
        d={`M${-half * 0.84} ${length * 0.55}H${half * 0.84}`}
      />
    </g>
  );
}

/** Points at a detail of the drawing. It appears during the step. */
export function Label({
  from,
  to,
  size,
  children,
}: {
  from: readonly [number, number];
  to: readonly [number, number];
  size: number;
  children: string;
}) {
  const left = to[0] < from[0];
  return (
    <g className={styles.label}>
      <path d={`M${from.join(" ")}L${to.join(" ")}`} />
      <circle cx={from[0]} cy={from[1]} r={size * 0.16} />
      <text
        x={to[0] + size * (left ? -0.35 : 0.35)}
        y={to[1] + size * 0.35}
        fontSize={size}
        textAnchor={left ? "end" : "start"}
      >
        {children}
      </text>
    </g>
  );
}

const flame = (width: number, length: number) => {
  const half = width / 2;
  return `M${-half} 0C${-half * 1.25} ${length * 0.3} ${-half * 0.5} ${length * 0.7} 0 ${length}C${half * 0.5} ${length * 0.7} ${half * 1.25} ${length * 0.3} ${half} 0Z`;
};

/**
 * Fire below an engine, pointing down from `y`. It lights when the reader is `from` of the
 * way through the step, or burns all along without it. Kerosene burns bright orange;
 * hydrogen gives a pale blue flame that you can hardly see.
 */
export function Fire({
  x = 0,
  y,
  width,
  length,
  from = -1,
  fuel = "kerosene",
}: {
  x?: number;
  y: number;
  width: number;
  length: number;
  from?: number;
  fuel?: "kerosene" | "hydrogen";
}) {
  const blue = fuel === "hydrogen";
  return (
    <g transform={`translate(${x} ${-y})`}>
      {/* The smoke and the light around it start here, see SkyPainter. */}
      <g
        className={styles.fire}
        data-fire={length}
        data-fuel={fuel}
        style={{ "--from": from } as CSSProperties}
      >
        <path
          className={styles.plume}
          fill={blue ? "url(#blue-plume)" : "url(#plume)"}
          d={flame(width * 1.9, length * 1.25)}
        />
        <path
          className={styles.flame}
          fill={blue ? "url(#blue-flame)" : "url(#flame)"}
          d={flame(width, length)}
        />
        <path
          className={styles.core}
          fill={blue ? "url(#blue-core)" : "url(#core)"}
          d={flame(width * 0.55, length * 0.6)}
        />
      </g>
    </g>
  );
}

/** Light of the fire on the lowest metres of the hull. Comes after the hull it falls on. */
export function FireLight({
  y = 0,
  width,
  height,
  from = -1,
}: {
  y?: number;
  width: number;
  height: number;
  from?: number;
}) {
  return (
    <path
      className={styles.firelight}
      style={{ "--from": from } as CSSProperties}
      fill="url(#firelight)"
      d={`M${-width / 2} ${-y}V${-y - height}H${width / 2}V${-y}Z`}
    />
  );
}

/** Shadow that a wider part above throws on the hull below it. */
export function Shade({
  y,
  width,
  height,
}: {
  y: number;
  width: number;
  height: number;
}) {
  return (
    <path
      fill="url(#shade)"
      stroke="none"
      d={`M${-width / 2} ${-y}H${width / 2}V${-y + height}H${-width / 2}Z`}
    />
  );
}

/** The ground at `y` below zero, with the shadow of what stands on it. */
export function Ground({
  x = 0,
  y = 0,
  width,
  shadow,
  moon = false,
}: {
  x?: number;
  y?: number;
  width: number;
  shadow: number;
  moon?: boolean;
}) {
  const depth = width * 0.045;
  return (
    <g data-scenery>
      <g transform={`translate(${x} ${y})`} data-ground>
        <ellipse
          rx={width / 2}
          ry={depth}
          cy={depth * 0.55}
          fill={moon ? "url(#moon-ground)" : "url(#concrete)"}
        />
        <ellipse
          className={styles.shadow}
          rx={shadow / 2}
          ry={depth * 0.5}
          cy={depth * 0.35}
          fill="url(#contact)"
        />
      </g>
    </g>
  );
}

/** The colours that all drawings on the page share. */
export function DrawingColours() {
  return (
    <svg className={styles.colours} aria-hidden="true">
      <defs>
        <linearGradient id="hull">
          <stop offset="0" stopColor="#8894a3" />
          <stop offset="0.07" stopColor="#c4ccd4" />
          <stop offset="0.22" stopColor="#fbfcfd" />
          <stop offset="0.34" stopColor="#ffffff" />
          <stop offset="0.52" stopColor="#d5dbe1" />
          <stop offset="0.72" stopColor="#8d99a7" />
          <stop offset="0.9" stopColor="#48566a" />
          <stop offset="1" stopColor="#71859b" />
        </linearGradient>
        <linearGradient id="dark">
          <stop offset="0" stopColor="#15181d" />
          <stop offset="0.2" stopColor="#3f454e" />
          <stop offset="0.3" stopColor="#4d545e" />
          <stop offset="0.55" stopColor="#1e2228" />
          <stop offset="0.9" stopColor="#090a0d" />
          <stop offset="1" stopColor="#262e39" />
        </linearGradient>
        <linearGradient id="metal">
          <stop offset="0" stopColor="#2b2f35" />
          <stop offset="0.22" stopColor="#a5a9ad" />
          <stop offset="0.32" stopColor="#d6d8da" />
          <stop offset="0.55" stopColor="#4f545b" />
          <stop offset="0.88" stopColor="#15181c" />
          <stop offset="1" stopColor="#4a5563" />
        </linearGradient>
        <linearGradient id="silver">
          <stop offset="0" stopColor="#5d6772" />
          <stop offset="0.2" stopColor="#d6dbe0" />
          <stop offset="0.32" stopColor="#f5f7f8" />
          <stop offset="0.55" stopColor="#8e98a3" />
          <stop offset="0.88" stopColor="#39434f" />
          <stop offset="1" stopColor="#66788b" />
        </linearGradient>
        <linearGradient id="foam">
          <stop offset="0" stopColor="#6e3415" />
          <stop offset="0.2" stopColor="#c06a33" />
          <stop offset="0.32" stopColor="#d4804a" />
          <stop offset="0.55" stopColor="#9a4c20" />
          <stop offset="0.88" stopColor="#421d0c" />
          <stop offset="1" stopColor="#6b4a3c" />
        </linearGradient>
        <linearGradient id="gold">
          <stop offset="0" stopColor="#6b4a14" />
          <stop offset="0.18" stopColor="#c89a3c" />
          <stop offset="0.3" stopColor="#f0d48c" />
          <stop offset="0.45" stopColor="#a87a26" />
          <stop offset="0.6" stopColor="#cfa04a" />
          <stop offset="0.88" stopColor="#46300c" />
          <stop offset="1" stopColor="#7a6136" />
        </linearGradient>
        <linearGradient id="cells" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#c79a45" />
          <stop offset="0.5" stopColor="#a97a2c" />
          <stop offset="1" stopColor="#6d4c18" />
        </linearGradient>
        <linearGradient id="soot" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1c1a19" stopOpacity="0.35" />
          <stop offset="0.12" stopColor="#1a1817" stopOpacity="0.62" />
          <stop offset="0.6" stopColor="#121110" stopOpacity="0.78" />
          <stop offset="1" stopColor="#0a0909" stopOpacity="0.92" />
        </linearGradient>
        <linearGradient id="scorch" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2a2625" stopOpacity="0" />
          <stop offset="1" stopColor="#1c1918" stopOpacity="0.45" />
        </linearGradient>
        <linearGradient id="body" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.35" stopColor="#eef1f4" />
          <stop offset="0.7" stopColor="#b4bec9" />
          <stop offset="1" stopColor="#5c6a7b" />
        </linearGradient>
        <linearGradient id="ember" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1d1210" />
          <stop offset="0.55" stopColor="#7d2c12" />
          <stop offset="0.85" stopColor="#e2722f" />
          <stop offset="1" stopColor="#ffd9a8" />
        </linearGradient>
        <linearGradient id="shade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#04080f" stopOpacity="0.55" />
          <stop offset="1" stopColor="#04080f" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="cast">
          <stop offset="0" stopColor="#04080f" stopOpacity="0" />
          <stop offset="1" stopColor="#04080f" stopOpacity="0.5" />
        </linearGradient>
        <linearGradient id="cast-back">
          <stop offset="0" stopColor="#04080f" stopOpacity="0.5" />
          <stop offset="1" stopColor="#04080f" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="firelight" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#ff9a4a" stopOpacity="0.75" />
          <stop offset="0.35" stopColor="#ff7a2c" stopOpacity="0.28" />
          <stop offset="1" stopColor="#ff6a1f" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="core" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.5" stopColor="#fff4d6" stopOpacity="0.95" />
          <stop offset="1" stopColor="#ffd08a" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="flame" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff3d2" stopOpacity="0.95" />
          <stop offset="0.25" stopColor="#ffd08a" stopOpacity="0.9" />
          <stop offset="0.6" stopColor="#f58a3c" stopOpacity="0.6" />
          <stop offset="1" stopColor="#d9541e" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="plume" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffb877" stopOpacity="0.4" />
          <stop offset="0.5" stopColor="#ef7a35" stopOpacity="0.18" />
          <stop offset="1" stopColor="#c7502a" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="blue-core" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.9" />
          <stop offset="0.5" stopColor="#dcebff" stopOpacity="0.6" />
          <stop offset="1" stopColor="#a9ccff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="blue-flame" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#e6f1ff" stopOpacity="0.7" />
          <stop offset="0.4" stopColor="#a9c9ff" stopOpacity="0.4" />
          <stop offset="1" stopColor="#7fa6f0" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="blue-plume" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#a9c9ff" stopOpacity="0.25" />
          <stop offset="1" stopColor="#7fa6f0" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="vapour" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.75" />
          <stop offset="0.4" stopColor="#e8f1f8" stopOpacity="0.35" />
          <stop offset="1" stopColor="#dbe8f2" stopOpacity="0" />
        </linearGradient>
        <radialGradient id="plasma">
          <stop offset="0" stopColor="#fff0d6" stopOpacity="0.9" />
          <stop offset="0.3" stopColor="#ffb574" stopOpacity="0.65" />
          <stop offset="0.65" stopColor="#e8662c" stopOpacity="0.28" />
          <stop offset="1" stopColor="#b8401a" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="concrete">
          <stop offset="0" stopColor="#5d6570" />
          <stop offset="0.45" stopColor="#3f4853" />
          <stop offset="0.8" stopColor="#29323d" stopOpacity="0.7" />
          <stop offset="1" stopColor="#1d2732" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="moon-ground">
          <stop offset="0" stopColor="#a5a5a3" />
          <stop offset="0.5" stopColor="#767675" />
          <stop offset="0.82" stopColor="#484849" stopOpacity="0.75" />
          <stop offset="1" stopColor="#2a2a2c" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="red">
          <stop offset="0" stopColor="#5a1114" />
          <stop offset="0.2" stopColor="#c2333a" />
          <stop offset="0.32" stopColor="#d9484d" />
          <stop offset="0.55" stopColor="#98232a" />
          <stop offset="0.9" stopColor="#3d0b0e" />
          <stop offset="1" stopColor="#6b4148" />
        </linearGradient>
        <radialGradient id="canopy" cx="0.34" cy="0.22" r="0.85">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.4" />
          <stop offset="0.35" stopColor="#ffffff" stopOpacity="0" />
          <stop offset="0.6" stopColor="#0a1424" stopOpacity="0.12" />
          <stop offset="1" stopColor="#0a1424" stopOpacity="0.62" />
        </radialGradient>
        <radialGradient id="sea-surface">
          <stop offset="0" stopColor="#5f8ba0" />
          <stop offset="0.4" stopColor="#2f6079" stopOpacity="0.95" />
          <stop offset="0.75" stopColor="#1d4760" stopOpacity="0.7" />
          <stop offset="1" stopColor="#173c55" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="water" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#4d7a90" stopOpacity="0.75" />
          <stop offset="1" stopColor="#39687f" stopOpacity="0.95" />
        </linearGradient>
        <radialGradient id="contact">
          <stop offset="0" stopColor="#000000" stopOpacity="0.55" />
          <stop offset="0.5" stopColor="#000000" stopOpacity="0.5" />
          <stop offset="1" stopColor="#000000" stopOpacity="0" />
        </radialGradient>
      </defs>
    </svg>
  );
}
