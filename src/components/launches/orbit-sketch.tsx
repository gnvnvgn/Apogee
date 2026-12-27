import styles from "./orbit-sketch.module.css";

interface Path {
  rx: number;
  ry: number;
  /** Where the middle of the path is, and how it leans in degrees. */
  x?: number;
  lean?: number;
  seconds: number;
  /** What the path ends at, for flights that leave Earth. */
  goal?: "Moon" | "L2";
}

/** How the common orbits lie around Earth. Only the order of the distances is right. */
const paths: Record<string, Path | undefined> = {
  "Low Earth Orbit": { rx: 66, ry: 20, lean: -24, seconds: 7 },
  "Sun-Synchronous Orbit": { rx: 70, ry: 20, lean: -80, seconds: 7 },
  "Polar Orbit": { rx: 70, ry: 20, lean: -88, seconds: 7 },
  "Medium Earth Orbit": { rx: 108, ry: 36, lean: -30, seconds: 14 },
  "Geostationary Transfer Orbit": { rx: 104, ry: 38, x: 48, lean: -8, seconds: 12 },
  "Geostationary Orbit": { rx: 150, ry: 40, lean: -4, seconds: 22 },
  "Geosynchronous Orbit": { rx: 150, ry: 40, lean: -10, seconds: 22 },
  "Lunar Orbit": { rx: 0, ry: 0, seconds: 12, goal: "Moon" },
  "Sun-Earth L2": { rx: 0, ry: 0, seconds: 14, goal: "L2" },
};

export const hasSketch = (orbit: string) => Boolean(paths[orbit]);

/** A simple drawing of the path the rocket is heading for. */
export function OrbitSketch({ orbit }: { orbit: string }) {
  const path = paths[orbit];
  if (!path) return null;
  const { rx, ry, x = 0, lean = 0, seconds, goal } = path;
  const ellipse = `M${x - rx} 0A${rx} ${ry} 0 1 1 ${x + rx} 0A${rx} ${ry} 0 1 1 ${x - rx} 0`;
  const way = goal ? "M-96 34C-60 74 40 40 118 -34" : ellipse;
  const half = `A${rx} ${ry} 0 0 `;
  return (
    <svg
      className={styles.sketch}
      viewBox="-170 -105 340 210"
      role="img"
      aria-label={`Sketch of the path: ${orbit}. Not to scale.`}
    >
      <defs>
        <radialGradient id="orbit-earth" cx="0.32" cy="0.3" r="0.85">
          <stop offset="0" stopColor="#7cc4f2" />
          <stop offset="0.45" stopColor="#1f63a8" />
          <stop offset="1" stopColor="#061328" />
        </radialGradient>
      </defs>
      {goal ? (
        <>
          <circle cx="-110" cy="10" r="32" fill="url(#orbit-earth)" />
          <path className={styles.path} d={way} />
          {goal === "Moon" ? (
            <circle cx="128" cy="-42" r="11" fill="#b9b8b3" />
          ) : (
            <path className={styles.mark} d="M118 -44v20M108 -34h20" />
          )}
          <text x="128" y={goal === "Moon" ? -64 : -56} textAnchor="middle">
            {goal}
          </text>
          <circle className={styles.dot} r="3.5" style={dotStyle(way, seconds, true)} />
        </>
      ) : (
        <g transform={`rotate(${lean})`}>
          <path className={styles.far} d={`M${x - rx} 0${half}1 ${x + rx} 0`} />
          <circle r="44" fill="url(#orbit-earth)" transform={`rotate(${-lean})`} />
          <path className={styles.path} d={`M${x - rx} 0${half}0 ${x + rx} 0`} />
          <circle className={styles.dot} r="3.5" style={dotStyle(way, seconds)} />
        </g>
      )}
    </svg>
  );
}

const dotStyle = (path: string, seconds: number, isOneWay = false) => ({
  offsetPath: `path("${path}")`,
  animationDuration: `${seconds}s`,
  animationTimingFunction: isOneWay ? "ease-in-out" : "linear",
});
