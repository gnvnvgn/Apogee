import { Bell, Flag, Seams, Shade } from "./drawing-parts";
import styles from "./drawing.module.css";

/** The parts of the shuttle in metres, up is negative. Our own simplified drawings. */

/** The big tank. Its orange-brown colour is the foam that kept the fuel cold. */
export function Tank() {
  return (
    <>
      <path
        fill="url(#foam)"
        d="M-4.2 -9Q-4 -6.6 0 -6.2Q4 -6.6 4.2 -9V-43Q4 -51 0.4 -55.4L0 -56L-0.4 -55.4Q-4 -51 -4.2 -43Z"
      />
      <Seams at={[9.5, 35, 40, 44]} width={8.4} />
      <path
        className={styles.seam}
        d="M-3.4 -35V-40M-2.6 -35V-40M-1.7 -35V-40M-0.8 -35V-40M0.8 -35V-40M1.7 -35V-40M2.6 -35V-40M3.4 -35V-40"
      />
      <path fill="url(#silver)" d="M2.5 -10H2.8V-46H2.5Z" />
    </>
  );
}

/** Shadows of the boosters and the orbiter on the tank, while they are attached. */
export function TankShadows() {
  return (
    <>
      <path fill="url(#cast-back)" stroke="none" d="M-4.2 -9V-42H-2.6V-8Z" />
      <path fill="url(#cast)" stroke="none" d="M4.2 -9V-42H1.4V-8Z" />
      <path fill="url(#cast-back)" stroke="none" d="M0 -10V-42Q2.6 -40 4 -36V-10Z" />
    </>
  );
}

/** One booster rocket, standing at `x`. */
export function Booster({ x }: { x: number }) {
  return (
    <g transform={`translate(${x} 0)`}>
      <Bell y={2.2} width={3.2} length={2.2} />
      <path d="M-1.85 -4.6L-2.5 -1.6H2.5L1.85 -4.6Z" />
      <path d="M-1.85 -4.6H1.85V-41Q1.4 -44.4 0 -45.5Q-1.4 -44.4 -1.85 -41Z" />
      <Seams at={[4.6, 13, 22, 31, 38.6, 41]} width={3.7} />
      <path fill="url(#dark)" d="M-1.85 -38.6H1.85V-39.3H-1.85Z" />
      <path fill="url(#silver)" d="M-0.3 -5V-38H0.1V-5Z" />
      <Shade y={38.6} width={3.7} height={1.4} />
    </g>
  );
}

/** The orbiter seen from above, nose up. */
export function Orbiter() {
  return (
    <>
      {[-1.5, 1.5, 0].map((x) => (
        <Bell key={x} x={x} y={5.6} width={2.2} length={2.6} />
      ))}
      <path d="M-2.6 -27L-4.6 -21.5L-11.9 -11V-7.4L-2.6 -5.6ZM2.6 -27L4.6 -21.5L11.9 -11V-7.4L2.6 -5.6Z" />
      <path
        fill="url(#dark)"
        d="M-2.6 -27L-4.6 -21.5L-11.9 -11V-9.6L-4.3 -20.2L-2.6 -24.4ZM2.6 -27L4.6 -21.5L11.9 -11V-9.6L4.3 -20.2L2.6 -24.4Z"
      />
      <path
        className={styles.seam}
        d="M-11.9 -8.8L-2.6 -7.4M11.9 -8.8L2.6 -7.4M-7 -6.6V-8M7 -6.6V-8"
      />
      {/* The body throws a shadow on the right wing. */}
      <path fill="url(#cast-back)" stroke="none" d="M2.6 -24L6 -17V-6.4L2.6 -5.8Z" />
      <path d="M-2.6 -5H2.6V-35Q2.3 -39 0 -41Q-2.3 -39 -2.6 -35Z" />
      <path
        fill="url(#dark)"
        d="M-1.7 -38.4Q-0.9 -40.3 0 -41Q0.9 -40.3 1.7 -38.4Q0 -39.3 -1.7 -38.4Z"
      />
      <path
        fill="url(#dark)"
        d="M-1.5 -35.6L-1.2 -36.9L-0.15 -37.3V-36ZM1.5 -35.6L1.2 -36.9L0.15 -37.3V-36Z"
      />
      {/* The doors of the cargo bay. */}
      <path
        className={styles.seam}
        d="M0 -13V-33M-2.6 -33H2.6M-2.6 -13H2.6M-2.6 -18H2.6M-2.6 -23H2.6M-2.6 -28H2.6"
      />
      <path d="M-2.9 -5Q-3.1 -11 -1.7 -12.6Q-0.6 -11 -0.6 -5ZM2.9 -5Q3.1 -11 1.7 -12.6Q0.6 -11 0.6 -5Z" />
      <path fill="url(#silver)" d="M-0.35 -4.2H0.35V-12Q0 -13.6 -0.35 -12Z" />
      <text className={styles.letters} x={-7} y={-10.2} fontSize={1.9} fill="#20242b">
        USA
      </text>
      <Flag x={5.6} y={12} width={2.3} />
    </>
  );
}

/** The orbiter from the side, 37 metres long, nose to the right. */
export function Side({ hot = false }: { hot?: boolean }) {
  return (
    <>
      {/* The same axes as the view from above, so the one can turn into the other. */}
      <g
        data-body="orbiter"
        data-view="side"
        data-middle="-20"
        transform="translate(-4 -3.4) rotate(90)"
      />
      <g transform="translate(-0.7 -3.4) rotate(90)">
        <Bell x={-1.6} y={0} width={2} length={2.1} />
        <Bell x={1.1} y={0} width={2} length={2.1} />
      </g>
      <path d="M6.4 -6.2L0.6 -14.2H-3.2L-0.7 -6.2Z" />
      <path fill="url(#dark)" d="M6.4 -6.2L0.6 -14.2H-0.3L5 -6.2Z" />
      <path className={styles.seam} d="M1.6 -6.6L-1.6 -13.6" />
      <path
        fill="url(#body)"
        d="M0 -0.8H32.5Q36.6 -0.9 37 -1.9Q36.4 -3.2 33.4 -3.9L31 -6Q30.2 -6.6 28.6 -6.4H0Z"
      />
      {/* Dark tiles protect the belly and the nose. */}
      <path
        fill={hot ? "url(#ember)" : "url(#dark)"}
        d="M-0.4 -1.2Q14 -1.5 26 -2.1Q31 -2.5 33.6 -3.8Q36.4 -3.2 37 -1.9Q36.8 0 32.5 0H0Q-0.4 -0.4 -0.4 -1.2Z"
      />
      <path
        fill="url(#body)"
        d="M0.4 -6.2Q-1.8 -6 -1.7 -4.6Q-1.4 -3.4 1 -3.4Q5.4 -3.6 7.4 -5.4Q5 -7 0.4 -6.2Z"
      />
      <path
        fill={hot ? "url(#ember)" : "url(#dark)"}
        d="M0.4 -0.5L21.5 -1.7L11 -2.5H1Z"
      />
      <path
        className={styles.seam}
        d="M8.5 -4.4H27V-6.4M8.5 -4.4V-6.4M13 -4.4V-6.4M17.6 -4.4V-6.4M22.2 -4.4V-6.4"
      />
      <path
        fill="url(#dark)"
        d="M31.2 -5L32.8 -3.9L31.9 -3.8L30.5 -4.8ZM29.4 -5.4H30.2V-4.8H29.4Z"
      />
      <circle cx={34.4} cy={-2.6} r={0.3} fill="#20242b" />
      <Flag x={9.2} y={4} width={1.7} />
      <text className={styles.letters} x={16.2} y={-2.75} fontSize={1.35} fill="#20242b">
        United States
      </text>
      <text className={styles.letters} x={27.6} y={-3.3} fontSize={0.85} fill="#20242b">
        Discovery
      </text>
    </>
  );
}

export function Hubble() {
  return (
    <>
      <path fill="url(#cells)" d="M8.5 -29H11V-17.5H8.5ZM19 -29H21.5V-17.5H19Z" />
      <path
        className={styles.seam}
        d="M9.75 -29V-17.5M20.25 -29V-17.5M8.5 -26.1H11M8.5 -20.4H11M19 -26.1H21.5M19 -20.4H21.5"
      />
      <path stroke="#f4f8fa" d="M8.2 -23.3H12.8M17.2 -23.3H21.8" />
      <path fill="url(#silver)" d="M12.8 -16.5H17.2V-22H16.8V-29.6H13.2V-22H12.8Z" />
      <path className={styles.seam} d="M12.8 -19.2H17.2M12.8 -22H17.2M13.2 -25.8H16.8" />
      <path fill="url(#silver)" d="M13.2 -29.6L10.5 -32.6L10.9 -32.9L13.7 -29.6Z" />
      <path stroke="#f4f8fa" d="M17.2 -20L18.4 -18.4" />
      <circle cx={18.6} cy={-18} r={0.55} fill="url(#silver)" />
    </>
  );
}
