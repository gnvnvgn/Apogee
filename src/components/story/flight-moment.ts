/**
 * What a flight tells the 3D model with each picture, as the detail of a "flight" event on
 * the page. The detail is null while the drawings scroll along with the page.
 */
export interface FlightMoment {
  /** -1 at the opening, 0 at the first step, 1 at the second, and so on. */
  position: number;
  /** Where the box of each drawing is on the screen. The first one is the opening. */
  places: readonly { x: number; y: number }[];
  /** How far the scenes have moved up or down with the page, in pixels. */
  shift: number;
  /** The time for movement that goes on by itself. It stands still when paused. */
  now: number;
}
