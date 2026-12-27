import { HubbleModel } from "./hubble-model";
import { makeEnd, makeStart } from "./journey";
import type { Script } from "./pose";

const TURN = Math.PI * 2;
export const makeModel = () => new HubbleModel();

const views: Script["views"] = {
  mirror: { fy: 0.4, size: 1.05, yaw: -0.45, tilt: 0.34, lean: 0.12, open: 1 },
  door: { fy: 6.6, size: 1.9, yaw: 0.8, tilt: 0.42, lean: 0.06 },
  panels: { fy: 0.6, size: 1.15, yaw: 0.35, tilt: 0.1, lean: 0.05 },
  camera: { fy: -4, fz: 1.6, size: 2, yaw: -0.4, tilt: 0.16, lean: 0 },
  gyros: { fy: -3.3, size: 2.3, yaw: 0.5, tilt: 0.4, lean: 0, open: 1 },
  antennas: { fx: 1.4, fy: -0.8, fz: 2.4, size: 1.9, yaw: -0.2, tilt: 0.1, lean: 0 },
};

export const script: Script = {
  start: {
    fy: 0.7,
    size: 0.86,
    yaw: -0.5,
    tilt: 0.16,
    lean: 0.28,
    door: 1,
    panels: 1,
    dishes: 1,
  },
  views,
  stills: { visits: { yaw: 0.5, tilt: 0.2 } },
  keys: (page) => {
    const { height, wide, find, topOf, first } = page;
    // Once around Earth. The Sun goes along the sky, down behind Earth and up again.
    const orbit = find("orbit");
    const o = topOf(orbit);
    const long = orbit.offsetHeight - height;
    const above = {
      ...first,
      x: wide ? 0.78 : 0.62,
      y: wide ? 0.4 : 0.66,
      size: wide ? 0.46 : 0.3,
      yaw: 0.4,
      tilt: 0.16,
      lean: 1.05,
      ex: 0.5,
      ey: wide ? 2.32 : 1.82,
      er: wide ? 1.62 : 0.95,
      turn: 0,
      sun: 0,
    };
    const around = {
      ...above,
      x: wide ? 0.8 : 0.6,
      yaw: 0.4 + TURN * 0.6,
      lean: 0.75,
      turn: TURN * 0.32,
      sun: TURN,
    };
    const visits = find("visits");
    const v = topOf(visits);
    const during = (share: number) => v + (visits.offsetHeight - height) * share;
    const base = {
      ...first,
      x: wide ? 0.27 : 0.5,
      y: wide ? 0.52 : 0.33,
      yaw: around.yaw,
      sun: TURN,
      turn: around.turn,
      ex: wide ? 0.1 : 0.84,
      ey: wide ? 1.7 : 0.17,
      er: wide ? 1 : 0.07,
    };
    /** How the camera looks at what the astronauts did on one visit. */
    const at = (view: Script["views"][string], yaw: number, more = {}) => ({
      ...base,
      ...view,
      yaw: yaw + TURN,
      size: (view.size ?? 1) * (wide ? 0.62 : 0.42),
      ...more,
    });
    const steps = [
      at(views.camera, -0.5),
      at({ fy: -4.6, size: 1.6, tilt: 0.2, lean: 0.1 }, 0.9),
      at(views.gyros, 1.7),
      at(views.panels, 5.95, { size: wide ? 0.8 : 0.44 }),
      at({ size: 1, tilt: 0.2, lean: 0.2 }, 7),
    ];
    const glasses = find("glasses");
    const g = topOf(glasses);
    return {
      keys: [
        ...makeStart(page),
        // On narrow screens it leaves with the opening and comes back from the side.
        ...(wide
          ? []
          : [
              { at: height * 0.95, pose: { ...first, y: first.y - 0.95 } },
              { at: o - height * 0.5, pose: { ...above, x: 1.6, ey: 2.6 } },
            ]),
        { at: o - height * 0.1, pose: above, even: true },
        { at: o + long * 0.98, pose: around },
        {
          at: g - height * 0.15,
          pose: { ...around, x: 1.3, y: 0.1, ey: wide ? 3 : 2.4, yaw: around.yaw + 0.8 },
        },
        { at: v - height * 0.8, pose: { ...steps[0], x: -0.4, yaw: 4.4 } },
        ...steps.flatMap((pose, i) => [
          { at: during(i * 0.2 + (i ? 0.03 : 0)), pose },
          { at: during(i * 0.2 + 0.13), pose: { ...pose, yaw: pose.yaw + 0.16 } },
        ]),
        { at: during(1) + height * 0.8, pose: { ...steps[4], x: -0.4, y: 0.2, ey: 3 } },
        ...makeEnd(page, {
          size: first.size * (wide ? 0.88 : 0.75),
          yaw: 0.55 + 3 * TURN,
          tilt: 0.3,
          lean: 0.42,
          sun: TURN,
          turn: around.turn + 0.3,
          x: wide ? 0.84 : 0.6,
          ex: wide ? 0.75 : 0.6,
          ey: 1.75,
          er: 0.85,
        }),
      ],
    };
  },
};
