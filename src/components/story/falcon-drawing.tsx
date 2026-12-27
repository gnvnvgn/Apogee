import {
  Bell,
  Fire,
  FireLight,
  Flag,
  Ground,
  Label,
  Letters,
  Part,
  Seams,
  Shade,
} from "./drawing-parts";
import styles from "./drawing.module.css";
import type { CSSProperties } from "react";

/** What the drawing shows, as x, y, width and height in metres. Up is negative. */
const views = {
  parts: [-20, -71, 40, 72],
  "lift-off": [-24, -71, 48, 90],
  pressure: [-30, -73, 60, 92],
  separation: [-26, -72, 52, 104],
  turn: [-32, -52, 96, 60],
  top: [-32, -58, 78, 76],
  "re-entry": [-24, -52, 48, 76],
  landing: [-26, -54, 52, 58],
} as const;

type DrawingState = keyof typeof views;

const isDrawingState = (state: string): state is DrawingState => state in views;

/** One steering fin: a metal grid on a short arm, seen from the side. */
function Fin({ side }: { side: 1 | -1 }) {
  return (
    <g transform={`translate(${side * 1.85} -43) scale(${side} 1)`}>
      <path fill="url(#metal)" d="M0 -0.25H0.9V0.25H0Z" />
      <path fill="url(#silver)" d="M0.8 -0.75H3.6L3.9 -0.45V0.45L3.6 0.75H0.8Z" />
      <path
        className={styles.lattice}
        d="M0.8 -0.75L2.3 0.75L3.8 -0.6M0.8 0.75L2.3 -0.75L3.8 0.6M1.55 -0.75V0.75M2.3 -0.75V0.75M3.05 -0.75V0.75M0.8 0H3.9"
      />
    </g>
  );
}

/** "unfold" moves with the step; "out" is for later steps, where they already stand out. */
type FinState = "folded" | "unfold" | "out";

function Fins({ state }: { state: FinState }) {
  const out = state !== "folded";
  return (
    <>
      {out ? (
        <g className={state === "unfold" ? styles.fins : undefined}>
          <Fin side={-1} />
          <Fin side={1} />
        </g>
      ) : (
        <path
          fill="url(#silver)"
          d="M-1.85 -43.4H-2.25V-41.4H-1.85ZM1.85 -43.4H2.25V-41.4H1.85Z"
        />
      )}
      <path
        fill="url(#silver)"
        d={out ? "M-0.9 -43.5H0.9V-42.6H-0.9Z" : "M-0.7 -43.4H0.7V-41.4H-0.7Z"}
      />
      <path
        className={styles.lattice}
        d={
          out
            ? "M-0.9 -43.5L0 -42.6L0.9 -43.5M-0.9 -42.6L0 -43.5L0.9 -42.6M-0.45 -43.5V-42.6M0 -43.5V-42.6M0.45 -43.5V-42.6"
            : "M-0.7 -43.4L0.7 -42L0 -41.4L-0.7 -42L0.7 -43.4M-0.7 -42.7L0.6 -41.4M0.7 -42.7L-0.6 -41.4M0 -43.4V-41.4"
        }
      />
    </>
  );
}

/** The four legs, folded against the hull. */
function FoldedLegs() {
  return (
    <>
      <path d="M-1.85 -1.6H-2.5L-2.4 -9L-1.85 -10.8ZM1.85 -1.6H2.5L2.4 -9L1.85 -10.8Z" />
      <path d="M-0.95 -1.6L-0.6 -9.4L0 -10.8L0.6 -9.4L0.95 -1.6Z" />
      <path className={styles.seam} d="M-0.62 -2.2L0 -9.8L0.62 -2.2" />
    </>
  );
}

/** The four legs, standing. Without the script they are fully out. */
function StandingLegs() {
  const fold = (angle: number) => ({ "--fold": `${angle}deg` }) as CSSProperties;
  return (
    <>
      {([-1, 1] as const).map((side) => (
        <g key={side} transform={`scale(${side} 1)`}>
          <path
            className={styles.strut}
            fill="url(#dark)"
            d="M1.7 -10.4L8.1 1.6L8.5 1.3L2 -10.6Z"
          />
          <g transform="translate(1.8 -2)">
            <g className={styles.leg} style={fold(-125)}>
              <path fill="url(#dark)" d="M-0.1 -0.8L7.3 4L7.5 4.6L6.9 4.8L-0.3 1Z" />
              <path fill="url(#silver)" d="M6.2 4.5H8.2V5H6.2Z" />
            </g>
          </g>
        </g>
      ))}
      <path fill="url(#dark)" d="M-0.8 -2.4H0.8L0.35 3H-0.35Z" />
      <path className={styles.strut} fill="url(#silver)" d="M-0.9 2.6H0.9V3H-0.9Z" />
    </>
  );
}

type Legs = "folded" | "standing";

/** The first stage of this flight. After re-entry its lower part is black with soot. */
function FirstStage({
  flown = false,
  fins = "folded",
  legs = "folded",
}: {
  flown?: boolean;
  fins?: FinState;
  legs?: Legs;
}) {
  return (
    <>
      {[-1.35, 1.35, -0.7, 0.7, 0].map((x) => (
        <Bell key={x} x={x} y={1.3} width={0.95} length={1.3} />
      ))}
      <path d="M-1.85 -2.2V-41H1.85V-2.2Z" />
      <path fill="url(#dark)" d="M-1.85 -1.1H1.85V-2.4H-1.85Z" />
      <Seams at={[13, 16.5, 28.5, 33, 38]} width={3.7} />
      {/* A cover for cables and pipes runs along the whole stage. */}
      <path fill="url(#silver)" d="M-1.25 -11V-40.5H-0.95V-11Z" />
      <Letters text="SPACEX" x={0.45} y={30} size={2.1} colour="#1f4f94" />
      <Flag x={-0.35} y={39.4} width={1.7} />
      <path d="M-1.85 -41H1.85V-47.5H-1.85Z" />
      <Seams at={[41.2, 47.1]} width={3.7} />
      {/* Our own simplified version of the red falcon on the real rocket. */}
      <path
        fill="#c2252f"
        stroke="none"
        d="M-0.9 -46.9Q0.5 -46.4 1.2 -44.6Q0.5 -45.3 -0.1 -45.4Q0.3 -44.9 0.3 -44.2Q-0.2 -45.9 -0.9 -46.9Z"
      />
      {flown && (
        <>
          <path fill="url(#soot)" d="M-1.85 -26H1.85V-2.2H-1.85Z" />
          <path fill="url(#scorch)" d="M-1.85 -47.5H1.85V-38H-1.85Z" />
        </>
      )}
      <Shade y={47.5} width={3.7} height={0.9} />
      <Shade y={41} width={3.7} height={0.8} />
      <Shade y={fins === "folded" ? 41.3 : 42.4} width={2.2} height={1.6} />
      <Fins state={fins} />
      {legs === "folded" && <Shade y={10.8} width={3.7} height={5} />}
      {legs === "folded" ? <FoldedLegs /> : <StandingLegs />}
    </>
  );
}

function SecondStage({ apart = false }: { apart?: boolean }) {
  return (
    <>
      {apart && <Bell y={47.5} width={3} length={3.2} />}
      <path d="M-1.85 -47.5H1.85V-57H-1.85Z" />
      <path fill="url(#silver)" d="M-1.85 -47.5H1.85V-48.3H-1.85Z" />
      <Seams at={[51, 55.8]} width={3.7} />
      <path fill="url(#silver)" d="M-1.25 -48.3V-56.5H-0.95V-48.3Z" />
      <Shade y={56.7} width={3.7} height={2.4} />
    </>
  );
}

function NoseCone() {
  return (
    <>
      <path d="M-1.85 -56.6L-2.6 -58.4V-64Q-2.5 -67.8 -0.7 -69.7Q0 -70.3 0.7 -69.7Q2.5 -67.8 2.6 -64V-58.4L1.85 -56.6Z" />
      <Seams at={[58.4, 64]} width={5.2} />
      <path className={styles.seam} d="M-1.3 -58.4V-65Q-1.1 -68.4 0 -70" />
    </>
  );
}

const upper = (apart = false) => (
  <>
    <Part about="second">
      <SecondStage apart={apart} />
    </Part>
    <Part about="nose">
      <NoseCone />
    </Part>
  </>
);

const whole = (
  <>
    <Part about="first">
      <FirstStage />
    </Part>
    {upper()}
  </>
);

function scene(state: DrawingState) {
  switch (state) {
    case "parts":
      return whole;
    case "lift-off":
      return (
        <g className={styles.rise}>
          <g className={styles.shake}>
            <Fire y={0.2} width={3.4} length={24} from={0.12} />
            {whole}
            <FireLight y={1.1} width={4.6} height={11} from={0.12} />
          </g>
        </g>
      );
    case "pressure":
      return (
        <g className={styles.lean}>
          <g className={styles.shake}>
            <Fire y={0.2} width={3.4} length={24} />
            {whole}
            <FireLight y={1.1} width={4.6} height={11} />
          </g>
          <g className={styles.air}>
            <path d="M0 -71.5Q-5 -66 -8.5 -54Q-4 -57.5 0 -57.5Q4 -57.5 8.5 -54Q5 -66 0 -71.5Z" />
          </g>
        </g>
      );
    case "separation":
      return (
        <>
          <Fire y={44.6} width={3.4} length={14} from={0.5} />
          {upper(true)}
          <Part body="first" className={styles.firstOff}>
            <FirstStage />
          </Part>
          <Label from={[2.6, -63]} to={[8, -66]} size={2.7}>
            Goes to orbit
          </Label>
        </>
      );
    case "turn":
      return (
        <g className={styles.turn}>
          <Fire y={0} width={3.2} length={15} from={0.5} />
          <Part body="first">
            <FirstStage />
          </Part>
        </g>
      );
    case "top":
      return (
        <>
          <g data-scenery>
            <path className={styles.path} d="M30 16Q0 -66 -30 16" />
          </g>
          <g transform="translate(0 -3) rotate(-20 0 -22)">
            <g className={styles.drift}>
              <Part body="first">
                <FirstStage fins="unfold" />
              </Part>
            </g>
          </g>
        </>
      );
    case "re-entry":
      return (
        <>
          <g className={styles.heat}>
            <path d="M-3.4 -17Q-9.5 3 -5.6 12Q0 20 5.6 12Q9.5 3 3.4 -17Q4 0 0 1Q-4 0 -3.4 -17Z" />
          </g>
          <g className={styles.shake}>
            <Fire y={0} width={3.4} length={15} from={0.25} />
            <Part body="first">
              <FirstStage fins="out" flown />
            </Part>
            <FireLight y={1.1} width={4.6} height={16} from={0.25} />
          </g>
          <Label from={[5.4, -43]} to={[9.5, -46]} size={2.3}>
            Grid fins
          </Label>
        </>
      );
    case "landing":
      return (
        <>
          <Ground width={68} shadow={24} />
          <g className={styles.touchdown}>
            <g transform="translate(0 -3)">
              <g className={styles.throttle}>
                <Fire y={0.2} width={1.7} length={15} from={0.04} />
              </g>
              <Part body="first">
                <FirstStage fins="out" flown legs="standing" />
              </Part>
            </g>
          </g>
          <Label from={[6.4, -5.5]} to={[10, -10]} size={1.8}>
            Landing legs
          </Label>
          <Label from={[2, -19]} to={[7, -21]} size={1.8}>
            Soot
          </Label>
        </>
      );
  }
}

/** One moment of the flight. The text next to it says the same in words. */
export function FalconDrawing({ state }: { state: string }) {
  if (!isDrawingState(state)) return null;
  return (
    <svg
      className={styles.drawing}
      viewBox={views[state].join(" ")}
      data-state={state}
      aria-hidden="true"
    >
      {scene(state)}
    </svg>
  );
}
