import { Fire, FireLight, Ground, Label, Part } from "./drawing-parts";
import { Booster, Hubble, Orbiter, Side, Tank, TankShadows } from "./shuttle-art";
import styles from "./drawing.module.css";

const boosterX = 6.1;

/** What the drawing shows, as x, y, width and height in metres. Up is negative. */
const views = {
  parts: [-20, -57, 40, 58],
  "lift-off": [-24, -57, 48, 76],
  pressure: [-30, -58, 60, 76],
  boosters: [-30, -58, 60, 76],
  tank: [-20, -58, 46, 82],
  hubble: [-6, -35, 46, 38],
  entry: [-8, -28, 52, 46],
  heat: [-14, -34, 64, 56],
  glide: [-10, -26, 58, 44],
  landing: [-10, -26, 58, 34],
} as const;

type DrawingState = keyof typeof views;

const isDrawingState = (state: string): state is DrawingState => state in views;

/** Everything as it stood on the launch pad. */
const whole = (
  <>
    <Part about="tank">
      <Tank />
      <TankShadows />
    </Part>
    <Part about="boosters">
      <Booster x={-boosterX} />
      <Booster x={boosterX} />
    </Part>
    <Part about="orbiter">
      <Orbiter />
    </Part>
  </>
);

function scene(state: DrawingState) {
  switch (state) {
    case "parts":
      return whole;
    case "lift-off":
    case "pressure":
      return (
        <g className={state === "lift-off" ? styles.rise : styles.shuttleLean}>
          <g className={styles.shake}>
            {[-boosterX, boosterX].map((x) => (
              <Fire
                key={x}
                x={x}
                y={0}
                width={3.4}
                length={26}
                from={state === "lift-off" ? 0.22 : undefined}
              />
            ))}
            <Fire
              y={3}
              width={4}
              length={state === "lift-off" ? 10 : 7}
              fuel="hydrogen"
            />
            {whole}
            <FireLight
              width={17}
              height={14}
              from={state === "lift-off" ? 0.22 : undefined}
            />
          </g>
          {state === "pressure" && (
            <g className={styles.air}>
              <path d="M0 -57Q-6 -50 -10 -37Q-5 -41 0 -41Q5 -41 10 -37Q6 -50 0 -57Z" />
            </g>
          )}
        </g>
      );
    case "boosters":
      return (
        <>
          <Fire y={3} width={4} length={12} fuel="hydrogen" />
          <Part className={styles.leftOff}>
            <Booster x={-boosterX} />
          </Part>
          <Part className={styles.rightOff}>
            <Booster x={boosterX} />
          </Part>
          <Part body="tank">
            <Tank />
          </Part>
          <Part body="orbiter">
            <Orbiter />
          </Part>
        </>
      );
    case "tank":
      return (
        <>
          <Part body="tank" className={styles.tankOff}>
            <Tank />
          </Part>
          <Part body="orbiter">
            <Orbiter />
          </Part>
        </>
      );
    case "hubble":
      return (
        <>
          <g data-late>
            <g className={styles.release}>
              <Hubble />
            </g>
          </g>
          <Side />
          <g data-late>
            <path className={styles.arm} d="M26 -6.4L29.5 -14L17.4 -18.4" />
          </g>
          <Label from={[28.4, -11.6]} to={[31, -21]} size={1.9}>
            Robot arm
          </Label>
        </>
      );
    case "entry":
      return (
        <g className={styles.drift}>
          <g transform="rotate(-30 18 -4)">
            <Side />
          </g>
        </g>
      );
    case "heat":
      return (
        <g transform="rotate(-30 18 -4)">
          <g className={styles.heat}>
            <path d="M-5 1Q16 1 33 -1.5Q38.5 -4 38 -6Q45 -2 40.5 2.6Q34 8.5 16 8Q0 8 -9 5Z" />
          </g>
          <Side hot />
        </g>
      );
    case "glide":
      return (
        <g className={styles.pitch}>
          <Side />
        </g>
      );
    case "landing":
      return (
        <>
          <Ground x={18} y={2.1} width={62} shadow={42} />
          <g className={styles.settle}>
            <path stroke="#dfe6ec" strokeWidth={2} d="M9.6 -0.4V1.4M29 -0.4V1.4" />
            <circle cx={9.6} cy={1.4} r={0.9} fill="url(#dark)" />
            <circle cx={29} cy={1.4} r={0.9} fill="url(#dark)" />
            <Side />
          </g>
        </>
      );
  }
}

/** One moment of the flight. The text next to it says the same in words. */
export function ShuttleDrawing({ state }: { state: string }) {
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
