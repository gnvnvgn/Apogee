import styles from "./drawing.module.css";

const gores = 9;

/**
 * A round parachute, orange and white like the real one. `x` and `y` are the middle of its
 * lower edge, and its lines come together at `to`. It unfolds during the step, unless it is
 * open already.
 */
export function Parachute({
  x,
  y,
  width,
  height,
  to,
  open = false,
}: {
  x: number;
  y: number;
  width: number;
  height: number;
  to: readonly [number, number];
  open?: boolean;
}) {
  // Seen from the side, the panels near the edges look narrower.
  const edges = Array.from({ length: gores + 1 }, (_, index) => {
    const across = (-Math.cos((Math.PI * index) / gores) * width) / 2;
    return Number(across.toFixed(2));
  });
  const side = (edge: number, up: boolean) =>
    up
      ? `C${edge} ${-height * 0.55} ${edge * 0.72} ${-height} 0 ${-height}`
      : `C${edge * 0.72} ${-height} ${edge} ${-height * 0.55} ${edge} 0`;
  const outline = `M0 ${-height}${side(edges[0], false)}Q0 ${height * 0.16} ${edges[gores]} 0${side(edges[gores], true)}Z`;
  return (
    <g className={open ? undefined : styles.unfold}>
      <g transform={`translate(${x} ${y})`}>
        {edges.map((edge) => (
          <path
            key={edge}
            className={styles.line}
            d={`M${edge} 0L${to[0] - x} ${to[1] - y}`}
          />
        ))}
        {/* The dark inside, seen below the edge. */}
        <path
          fill="#5b4636"
          stroke="none"
          d={`M${edges[0]} 0Q0 ${height * 0.16} ${edges[gores]} 0Q0 ${-height * 0.12} ${edges[0]} 0Z`}
        />
        {edges.slice(0, -1).map((edge, index) => {
          const next = edges[index + 1];
          const middle = (edge + next) / 2;
          return (
            <path
              key={edge}
              fill={index % 2 ? "#e9e5dc" : "#d98a4e"}
              d={`M0 ${-height}${side(edge, false)}Q${middle} ${-height * 0.07} ${next} 0${side(next, true)}Z`}
            />
          );
        })}
        <path fill="url(#canopy)" stroke="none" d={outline} />
        <path
          className={styles.seam}
          d={`M${edges[0] * 0.93} ${-height * 0.42}Q0 ${-height * 0.3} ${edges[gores] * 0.93} ${-height * 0.42}M${edges[0] * 0.62} ${-height * 0.82}Q0 ${-height * 0.74} ${edges[gores] * 0.62} ${-height * 0.82}`}
        />
      </g>
    </g>
  );
}

/** A large helicopter seen from the side. The line for the hook starts at 0, 0. */
export function Helicopter() {
  return (
    <>
      {/* Tail */}
      <path d="M-14 -16L-44 -13L-50 -24H-54.5L-51 -9.5L-18 -3Z" fill="url(#body)" />
      <path fill="url(#body)" d="M-52 -14H-61V-15.4L-52 -16.6Z" />
      <ellipse className={styles.rotor} cx={-52.5} cy={-23} rx={6.4} ry={6.4} />
      <path fill="url(#dark)" d="M-53.2 -29.2L-52 -23L-53.2 -16.8L-52.8 -23Z" />
      {/* Engines and the shaft of the rotor */}
      <path fill="url(#body)" d="M-16 -16Q-13 -21.6 -5 -22H9Q14 -21.4 18 -16Z" />
      <path fill="url(#dark)" d="M12.6 -20.4Q15.4 -19.2 16.6 -17.4L13 -17.2Z" />
      <path fill="url(#metal)" d="M-1.2 -21.8L-0.7 -26H0.7L1.2 -21.8Z" />
      {/* Body */}
      <path
        fill="url(#body)"
        d="M31 -7Q30.4 -11 24 -14.4Q20 -16.6 14 -17H-12Q-17 -16.6 -20 -14L-22 -5Q-14 0 -6 0H20Q30 -0.6 31 -7Z"
      />
      <path fill="url(#dark)" d="M20.6 -14.4L24 -13.2Q28.4 -10.8 29.4 -8.2L20.6 -7.6Z" />
      <path className={styles.edge} d="M25 -12.6V-7.9" />
      <path
        fill="url(#dark)"
        d="M-10.5 -12.6H-7V-9H-10.5ZM-4.5 -12.6H-1V-9H-4.5ZM1.5 -12.6H5V-9H1.5ZM15.4 -13H18.6V-8.4H15.4Z"
      />
      <path className={styles.seam} d="M7.4 -14.6H13.6V-2H7.4ZM-20.6 -6.4H30.4" />
      {/* The bulge with the wheels */}
      <path
        fill="url(#body)"
        d="M-14 -3.4Q-8 -5.4 4 -4L8 -1.4Q2 1.6 -8 1.2Q-13 0.4 -14 -3.4Z"
      />
      <circle cx={-5} cy={1.8} r={1.8} fill="#15181d" />
      <circle cx={23} cy={1.2} r={1.5} fill="#15181d" />
      {/* The turning rotor is a blur with the blades just visible. */}
      <ellipse className={styles.rotor} cx={0} cy={-26.4} rx={42} ry={2} />
      <path
        fill="url(#dark)"
        d="M-41 -26.1L0 -27L41 -27.1L0 -26ZM-24 -27.7L0 -26.9L25 -25.2L0 -26.1Z"
      />
    </>
  );
}

/** The sea around the stage. The front part lies over what is under water. */
export function Sea({ width, front = false }: { width: number; front?: boolean }) {
  const depth = width * 0.075;
  if (front) {
    return (
      <>
        <path
          className={styles.water}
          fill="url(#water)"
          stroke="none"
          d={`M${-width * 0.09} 0Q0 ${depth * 0.3} ${width * 0.09} 0Q${width * 0.08} ${depth * 0.9} 0 ${depth * 0.95}Q${-width * 0.08} ${depth * 0.9} ${-width * 0.09} 0Z`}
        />
        <g className={styles.ripples}>
          {[4.6, 8, 12.5].map((radius) => (
            <ellipse key={radius} cx={0} cy={1} rx={radius} ry={radius * 0.17} />
          ))}
        </g>
      </>
    );
  }
  return (
    <ellipse cx={0} cy={depth * 0.4} rx={width / 2} ry={depth} fill="url(#sea-surface)" />
  );
}
