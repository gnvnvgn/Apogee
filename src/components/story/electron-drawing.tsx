import { Helicopter, Parachute, Sea } from "./recovery-art";
import {
  Bell,
  Fire,
  FireLight,
  Label,
  Letters,
  Part,
  Seams,
  Shade,
} from "./drawing-parts";
import styles from "./drawing.module.css";

/**
 * What the drawing shows, as x, y, width and height. Four units are one metre: that makes
 * this small rocket as large as the others, so movement and glow look the same.
 */
const views = {
  parts: [-20, -72.5, 40, 73],
  "lift-off": [-24, -73, 48, 92],
  separation: [-26, -74, 52, 106],
  top: [-32, -60, 78, 78],
  fall: [-24, -54, 48, 78],
  drogue: [-30, -92, 60, 96],
  parachute: [-38, -125, 76, 127],
  catch: [-54, -140, 108, 144],
  sea: [-44, -100, 88, 116],
} as const;

type DrawingState = keyof typeof views;

const isDrawingState = (state: string): state is DrawingState => state in views;

/** The first stage of this flight: silver, with a red band and a black engine section. */
function FirstStage({ flown = false }: { flown?: boolean }) {
  return (
    <>
      {[-1.8, 1.8, -0.95, 0.95, 0].map((x) => (
        <Bell key={x} x={x} y={1.6} width={1.15} length={1.6} />
      ))}
      <path fill="url(#silver)" d="M-2.4 -6V-43H2.4V-6Z" />
      <path fill="url(#dark)" d="M-2.4 -1.4L-2.2 -1H2.2L2.4 -1.4V-6.4H-2.4Z" />
      <Seams at={[6.4, 15, 26, 36]} width={4.8} />
      {/* A cover for cables and pipes runs along the whole stage. */}
      <path fill="url(#dark)" d="M-1.75 -6.4V-43H-1.35V-6.4Z" />
      <Letters text="ELECTRON" x={0.7} y={34} size={2.2} colour="#3b424c" />
      <path fill="url(#red)" d="M-2.4 -43H2.4V-48.4H-2.4Z" />
      <Shade y={43} width={4.8} height={1.2} />
      {flown && <path fill="url(#soot)" d="M-2.4 -21H2.4V-1.4H-2.4Z" />}
      {flown && <path fill="url(#scorch)" d="M-2.4 -48.4H2.4V-36H-2.4Z" />}
    </>
  );
}

function SecondStage({ apart = false }: { apart?: boolean }) {
  return (
    <>
      {apart && <Bell y={50} width={3.2} length={3.6} />}
      <path d="M-2.4 -48.4V-62H2.4V-48.4Z" />
      <path fill="url(#dark)" d="M-2.4 -50.8V-55H2.4V-50.8Z" />
      <Seams at={[49.8, 58.5]} width={4.8} />
      <path fill="url(#dark)" d="M-1.75 -55V-61.6H-1.35V-55Z" />
      <Shade y={62} width={4.8} height={1.4} />
    </>
  );
}

function NoseCone() {
  return (
    <>
      <path fill="url(#dark)" d="M-2.4 -62V-65Q-2.1 -69.4 0 -72Q2.1 -69.4 2.4 -65V-62Z" />
      <path className={styles.edge} d="M-1.4 -62.4V-65.4Q-1.2 -69 0 -71.4" />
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
            <Fire y={0.2} width={4} length={24} from={0.12} />
            {whole}
            <FireLight y={1} width={5} height={11} from={0.12} />
          </g>
        </g>
      );
    case "separation":
      return (
        <>
          <Fire y={46.6} width={3.6} length={14} from={0.5} />
          {upper(true)}
          <Part body="first" className={styles.firstOff}>
            <FirstStage />
          </Part>
          <Label from={[2.4, -66]} to={[7, -69]} size={2.7}>
            Goes to orbit
          </Label>
        </>
      );
    case "top":
      return (
        <>
          <g data-scenery>
            <path className={styles.path} d="M30 16Q0 -66 -30 16" />
          </g>
          <g transform="translate(0 -2)">
            <g className={styles.flip}>
              <g className={styles.air}>
                <path d="M2.4 -45.4Q8 -48.6 12 -45.4Q8 -42.2 2.4 -45.4ZM-2.4 -4.6Q-8 -7.8 -12 -4.6Q-8 -1.4 -2.4 -4.6Z" />
              </g>
              <Part body="first">
                <FirstStage />
              </Part>
            </g>
          </g>
        </>
      );
    case "fall":
      return (
        <>
          <g className={styles.heat}>
            <path d="M-3.8 -17Q-10 3 -6 11Q0 18 6 11Q10 3 3.8 -17Q4.4 0 0 1Q-4.4 0 -3.8 -17Z" />
          </g>
          <g className={styles.shake}>
            <Part body="first">
              <FirstStage flown />
            </Part>
            <FireLight y={1} width={5} height={20} from={0.25} />
          </g>
          <Label from={[2.2, -4]} to={[10, -11]} size={2.3}>
            Heat shield
          </Label>
        </>
      );
    case "drogue":
      return (
        <g className={styles.drift}>
          <Parachute x={0} y={-68} width={13} height={8} to={[0, -48.4]} />
          <Part body="first">
            <FirstStage flown />
          </Part>
        </g>
      );
    case "parachute":
      return (
        <g className={styles.drift}>
          <Parachute x={0} y={-87.5} width={56} height={34} to={[0, -48.4]} />
          <Part body="first">
            <FirstStage flown />
          </Part>
        </g>
      );
    case "catch":
      return (
        <>
          <g className={styles.drift}>
            <Parachute x={0} y={-56} width={36} height={22} to={[0, -31]} open />
            <g transform="scale(0.64)">
              <Part body="first">
                <FirstStage flown />
              </Part>
            </g>
            <path className={styles.rope} d="M0 -78V-88" />
          </g>
          <g className={styles.approach}>
            <path className={styles.rope} d="M6 -110Q3 -98 0.4 -89.4" />
            <path className={styles.hook} d="M0.4 -89.4V-88Q0.2 -86 -1.2 -86.8" />
            <g transform="translate(6 -110)">
              <Helicopter />
            </g>
          </g>
          <Label from={[0.6, -88]} to={[13, -90]} size={3.6}>
            Hook
          </Label>
        </>
      );
    case "sea":
      return (
        <>
          <g data-scenery>
            <Sea width={92} />
          </g>
          <g className={styles.touchdown}>
            <g transform="translate(0 4)">
              <Parachute x={0} y={-65.6} width={42} height={25.8} to={[0, -36.3]} open />
              <g transform="scale(0.75)">
                <Part body="first">
                  <FirstStage flown />
                </Part>
              </g>
            </g>
          </g>
          <g data-scenery>
            <Sea width={92} front />
          </g>
        </>
      );
  }
}

/** One moment of the flight. The text next to it says the same in words. */
export function ElectronDrawing({ state }: { state: string }) {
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
