/** Where the telescope is and how it stands. All of it can be mixed. */
export interface Stance {
  /** Its place on the screen, from 0 to 1, and its length as a share of the height. */
  x: number;
  y: number;
  size: number;
  /** The turn round its own axis, the tilt towards the reader and the lean, in radians. */
  yaw: number;
  tilt: number;
  lean: number;
  /** The point of the model that lies at that place. */
  fx: number;
  fy: number;
  fz: number;
  /** How see-through the tube is. */
  open: number;
  /** Earth: its place, its radius as a share of the height, and how far it has turned. */
  ex: number;
  ey: number;
  er: number;
  turn: number;
  /** Where the Sun is: how far it has moved round Earth, in radians. */
  sun: number;
}

/** Everything that can fold out or change has a name of its own, from 0 to 1. */
export type Pose = Stance & Record<string, number>;

export interface Key {
  /** The scroll position in pixels. */
  at: number;
  pose: Pose;
  /** True when it moves on evenly from here, without slowing down. */
  even?: boolean;
}

/** The size of the window and the places of things on the page. */
export interface Page {
  width: number;
  height: number;
  /** Text and telescope stand side by side. */
  wide: boolean;
  /** The part of the page with this `data-stage`. */
  find: (stage: string) => HTMLElement;
  /** How far down an element starts, in pixels. */
  topOf: (element: Element) => number;
  /** The last scroll position of the page. */
  end: number;
  /** How the telescope stands at the top of the page. */
  first: Pose;
}

/** What one telescope does on its page. */
export interface Script {
  /** The model, unfolded, and its angle at the top. */
  start: Partial<Stance> & Record<string, number>;
  /** How to look at each part: a point, a size and an angle. */
  views: Record<string, Partial<Stance> & Record<string, number>>;
  /** Pictures for people who ask for less motion, by the name in `data-place`. */
  stills: Record<string, Partial<Stance> & Record<string, number>>;
  keys: (page: Page) => { keys: Key[]; trek?: { from: number; to: number } };
}

export const noEarth = { ex: 0.1, ey: 1.6, er: 0.2, turn: 0, sun: 0 };
export const whole = { fx: 0, fy: 0, fz: 0, open: 0 };
