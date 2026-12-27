import { Euler, type Group, Quaternion, Vector3 } from "three";
import { clamp } from "./kit";

const rad = Math.PI / 180;

/** Turned around its long side, then leaned to the right on the screen, then to us. */
export const pose = (yaw: number, lean: number, nod = 0) =>
  new Quaternion().setFromEuler(new Euler(nod * rad, yaw * rad, -lean * rad, "ZXY"));

/** The way of an upper stage: how far from its old place, and how much more it leans. */
export interface Way {
  turn: Quaternion;
  upX: number;
  upY: number;
  upZ: number;
  upLean: number;
}

/**
 * Puts the upper part on the lower one, or on its own way once it has let go. Then it does
 * not follow the turns of the stage below any more. `middle` is
 * the height that stands still while the rocket turns.
 */
export function placeUpper(
  upper: Group,
  lower: Group,
  { turn, upX, upY, upZ, upLean }: Way,
  middle: number,
  yaw = 26,
  lean = 12,
) {
  if (upY <= 0.01) {
    upper.quaternion.copy(lower.quaternion);
    upper.position
      .set(0, -middle, 0)
      .applyQuaternion(lower.quaternion)
      .add(lower.position);
    return;
  }
  const own = pose(yaw, lean + upLean);
  upper.quaternion.slerpQuaternions(turn, own, clamp(upLean / 8));
  const along = new Vector3(0, 1, 0).applyQuaternion(upper.quaternion);
  upper.position
    .copy(along)
    .multiplyScalar(-middle + upY)
    .add(new Vector3(upX, 0, upZ))
    .add(lower.position);
}
