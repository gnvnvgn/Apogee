import { Fire, FireLight, Ground, Label } from "./drawing-parts";
import { Group, Lander, type Piece } from "./saturn-art";
import styles from "./drawing.module.css";

/** What the drawing shows, as x, y, width and height in metres. Up is negative. */
const views = {
  parts: [-20, -113, 40, 114],
  "lift-off": [-30, -113, 60, 139],
  sound: [-34, -113, 68, 139],
  pressure: [-40, -113, 80, 139],
  "first-stage": [-24, -114, 48, 144],
  "second-stage": [-20, -105, 40, 98],
  orbit: [66, -14, 42, 28],
  "to-the-moon": [54, -14, 54, 28],
  lander: [68, -14, 40, 28],
  moon: [-6, -7.6, 12, 9],
  step: [-6, -7.6, 12, 9],
} as const;

type DrawingState = keyof typeof views;

const isDrawingState = (state: string): state is DrawingState => state in views;

const rocket: Piece[] = ["first", "second", "third", "cover", "craft", "tower"];
const upper: Piece[] = ["third", "cover", "craft"];

/** The lowest of these has just let go of the part below it, when `apart`. */
const groups = (names: Piece[], apart = false) =>
  names.map((name, index) => (
    <Group key={name} name={name} apart={apart && index === 0} />
  ));

function scene(state: DrawingState) {
  switch (state) {
    case "parts":
      return groups(rocket);
    case "lift-off":
      return (
        <g className={styles.rise}>
          <g className={styles.shake}>
            <Fire y={0.4} width={9} length={34} from={0.12} />
            {groups(rocket)}
            <FireLight y={0} width={13} height={20} from={0.12} />
          </g>
        </g>
      );
    case "sound":
      return (
        <g className={styles.lean}>
          <g className={styles.shake}>
            <Fire y={0.4} width={9} length={34} />
            {groups(rocket)}
            <FireLight y={0} width={13} height={20} />
          </g>
        </g>
      );
    case "pressure":
      return (
        <g className={styles.leanMore}>
          <g className={styles.shake}>
            <Fire y={0.4} width={9} length={34} />
            {groups(rocket)}
            <FireLight y={0} width={13} height={20} />
          </g>
          <g className={styles.air}>
            <path d="M0 -104Q-5 -98 -11 -80Q-5 -86 0 -86Q5 -86 11 -80Q5 -98 0 -104Z" />
          </g>
        </g>
      );
    case "first-stage":
      return (
        <>
          <Fire y={38.8} width={7.4} length={18} from={0.45} fuel="hydrogen" />
          {groups(["second", "third", "cover", "craft"], true)}
          <Group name="tower" className={styles.towerOff} />
          <Group name="first" className={styles.firstOff} />
          <Label from={[10, -103]} to={[5, -110]} size={3.4}>
            Escape tower
          </Label>
        </>
      );
    case "second-stage":
      return (
        <>
          <Fire y={69.3} width={2.2} length={11} from={0.5} fuel="hydrogen" />
          {groups(upper, true)}
          <Group name="second" className={styles.secondOff} />
        </>
      );
    case "orbit":
      return (
        <g className={styles.drift}>
          <g transform="rotate(90)">{groups(upper, true)}</g>
        </g>
      );
    case "to-the-moon":
      return (
        <g transform="rotate(90)">
          <Fire y={69.3} width={2.6} length={14} from={0.25} fuel="hydrogen" />
          {groups(upper, true)}
        </g>
      );
    case "lander":
      return (
        <g transform="rotate(90)">
          {groups(["third"], true)}
          <Lander y={85.6} />
          {/* The spacecraft flies ahead, turns around and comes back to the lander. */}
          <g className={styles.dock}>{groups(["craft"], true)}</g>
        </g>
      );
    case "moon":
    case "step":
      return (
        <>
          <Ground y={-0.12} width={13} shadow={9} moon />
          <g className={styles.lander}>
            <Lander legs />
          </g>
          <Label from={[1.6, -2.2]} to={[3.1, -3.2]} size={0.36}>
            Landing stage
          </Label>
          <Label from={[1.6, -5]} to={[3.1, -5.8]} size={0.36}>
            Cabin
          </Label>
        </>
      );
  }
}

/** One moment of the flight. The text next to it says the same in words. */
export function SaturnDrawing({ state }: { state: string }) {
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
