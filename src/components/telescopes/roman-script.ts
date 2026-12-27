import { makeEnd, makeStart, makeTrip } from "./journey";
import { RomanModel } from "./roman-model";
import type { Script } from "./pose";

const TURN = Math.PI * 2;
export const makeModel = () => new RomanModel();

export const script: Script = {
  start: { fy: 0.25, yaw: -0.62, tilt: 0.14, lean: 0.2, panels: 1, antenna: 1, visor: 1 },
  views: {
    mirror: { fy: 0.2, size: 1.25, yaw: -0.5, tilt: 0.42, lean: 0.12, open: 1 },
    barrel: { fy: 0.9, size: 1.35, yaw: 0.5, tilt: 0.1, lean: 0.1 },
    visor: { fy: 3.6, size: 2, yaw: 0.75, tilt: 0.5, lean: 0.08 },
    panels: { fy: 0.3, fz: -1, size: 1.12, yaw: 2.55, tilt: 0.12, lean: 0.06 },
    camera: { fx: 0.72, fy: -2, fz: 0.6, size: 2, yaw: -0.42, tilt: 0.16, lean: 0 },
    coronagraph: {
      fx: -0.68,
      fy: -2.05,
      fz: 0.6,
      size: 2.1,
      yaw: 0.45,
      tilt: 0.16,
      lean: 0,
    },
    antenna: { fx: -1, fy: -4, fz: 0.3, size: 2.5, yaw: 0.35, tilt: -0.05, lean: 0 },
  },
  stills: { unfolding: { yaw: 0.7, tilt: 0.35 } },
  keys: (page) => {
    const { height, wide, find, topOf, first } = page;
    const unfolding = find("unfolding");
    const u = topOf(unfolding);
    const during = (share: number) => u + (unfolding.offsetHeight - height) * share;
    const left = {
      ...first,
      x: wide ? 0.27 : 0.5,
      y: wide ? 0.52 : 0.36,
      size: wide ? 0.78 : 0.46,
      panels: 0,
      antenna: 0,
      visor: 0,
      yaw: 1.7,
      tilt: 0.2,
      lean: -0.16,
      ex: wide ? 0.16 : 0.84,
      ey: wide ? 1.62 : 0.17,
      er: wide ? 0.95 : 0.09,
    };
    const panelsOut = {
      ...left,
      panels: 1,
      yaw: 2.55,
      tilt: 0.12,
      lean: -0.08,
      ey: wide ? 1.55 : 0.17,
      er: wide ? 0.75 : 0.07,
    };
    const dishOut = {
      ...panelsOut,
      antenna: 1,
      yaw: 4.9,
      tilt: -0.22,
      lean: 0.12,
      ey: wide ? 1.45 : 0.16,
      er: wide ? 0.42 : 0.055,
    };
    const coverUp = {
      ...dishOut,
      visor: 1,
      yaw: 6.7,
      tilt: 0.42,
      lean: -0.1,
      ey: wide ? 1.1 : 0.15,
      er: wide ? 0.16 : 0.04,
    };
    const { trek, keys, gone } = makeTrip(page, { yaw: -0.5, turns: 1, size: 1 });
    return {
      trek,
      keys: [
        ...makeStart(page),
        {
          at: u - height * 0.45,
          pose: { ...left, x: wide ? 0.45 : 0.5, y: wide ? 0.5 : 0.7, yaw: 0.6 },
        },
        { at: during(0.03), pose: left },
        { at: during(0.25), pose: panelsOut },
        { at: during(0.37), pose: { ...panelsOut, yaw: 3.1 } },
        { at: during(0.58), pose: dishOut },
        { at: during(0.7), pose: { ...dishOut, yaw: 5.3 } },
        { at: during(0.92), pose: coverUp },
        { at: during(1), pose: { ...coverUp, yaw: 6.9 } },
        ...keys,
        { at: topOf(find("view")) - height * 0.2, pose: gone },
        ...makeEnd(page, { yaw: 0.55 + 2 * TURN, tilt: 0.3, lean: 0.42 }),
      ],
    };
  },
};
