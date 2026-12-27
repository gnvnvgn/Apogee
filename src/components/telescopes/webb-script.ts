import { makeEnd, makeStart, makeTrip } from "./journey";
import type { Script } from "./pose";
import { WebbModel } from "./webb-model";

const TURN = Math.PI * 2;
export const makeModel = () => new WebbModel();

export const script: Script = {
  start: {
    fy: 3,
    size: 1.12,
    yaw: -0.72,
    tilt: 0.24,
    lean: 0.06,
    panel: 1,
    pallets: 1,
    booms: 1,
    tight: 1,
    helper: 1,
    wings: 1,
    heat: 0,
    gap: 0,
  },
  views: {
    mirror: { fy: 5.5, size: 2.1, yaw: -0.42, tilt: 0.06, lean: 0 },
    helper: { fy: 5.5, fz: 6.4, size: 3.2, yaw: 2.45, tilt: 0.12, lean: 0 },
    shield: { fy: 0.6, size: 1.12, yaw: -0.85, tilt: 0.75, lean: 0.05 },
    instruments: { fy: 4.8, fz: -2, size: 2.2, yaw: 2.6, tilt: 0.22, lean: 0 },
    panels: { fy: -2.2, fz: -3, size: 2, yaw: -0.75, tilt: -0.4, lean: 0 },
    antenna: { fx: 0.7, fy: -2, fz: 0.7, size: 3.6, yaw: -0.5, tilt: -0.3, lean: 0 },
  },
  stills: {
    unfolding: { yaw: 0.7, tilt: 0.35 },
    cold: { fy: 0.6, yaw: -1.35, tilt: 0.05, heat: 1, gap: 1 },
  },
  keys: (page) => {
    const { height, wide, find, topOf, first } = page;
    const unfolding = find("unfolding");
    const u = topOf(unfolding);
    const during = (share: number) => u + (unfolding.offsetHeight - height) * share;
    const packed = {
      ...first,
      x: wide ? 0.26 : 0.5,
      y: wide ? 0.52 : 0.35,
      size: wide ? 1.25 : 0.62,
      fy: 3.6,
      pallets: 0,
      booms: 0,
      tight: 0,
      helper: 0,
      wings: 0,
      yaw: -0.9,
      tilt: 0.16,
      lean: -0.08,
      ex: wide ? 0.16 : 0.84,
      ey: wide ? 1.62 : 0.17,
      er: wide ? 0.95 : 0.09,
    };
    const lowered = {
      ...packed,
      pallets: 1,
      size: wide ? 0.8 : 0.46,
      fy: 2.8,
      yaw: -1.3,
      tilt: 0.3,
      ey: wide ? 1.55 : 0.17,
      er: wide ? 0.75 : 0.07,
    };
    const spread = {
      ...lowered,
      booms: 1,
      yaw: -0.55,
      tilt: 0.62,
      er: wide ? 0.6 : 0.065,
    };
    const pulled = {
      ...spread,
      tight: 1,
      yaw: -0.95,
      tilt: 0.2,
      ey: wide ? 1.4 : 0.16,
      er: wide ? 0.42 : 0.055,
    };
    const reached = { ...pulled, helper: 1, yaw: -1.25, tilt: 0.22, fy: 3.4 };
    const complete = {
      ...reached,
      wings: 1,
      yaw: -0.3,
      tilt: 0.14,
      ey: wide ? 1.1 : 0.15,
      er: wide ? 0.16 : 0.04,
    };
    const { trek, keys, gone } = makeTrip(page, { yaw: -0.5, turns: 0, size: 1.15 });
    const cold = find("cold");
    const c = topOf(cold);
    const through = (share: number) => c + (cold.offsetHeight - height) * share;
    const edge = {
      ...first,
      x: wide ? 0.7 : 0.5,
      y: wide ? 0.55 : 0.3,
      size: wide ? 1.15 : 0.56,
      fy: 1.6,
      yaw: -1.15 - TURN / 2,
      tilt: 0.34,
      lean: 0,
      ex: 1.3,
      ey: 1.6,
      er: 0.2,
    };
    const apart = {
      ...edge,
      x: wide ? 0.79 : 0.5,
      size: wide ? 1.75 : 0.95,
      fx: 0,
      fy: 1.5,
      yaw: -0.98 - TURN / 2,
      tilt: 0.05,
      heat: 1,
      gap: 1,
    };
    return {
      trek,
      keys: [
        ...makeStart(page),
        {
          at: u - height * 0.45,
          pose: { ...packed, x: wide ? 0.3 : 0.5, y: wide ? 0.5 : 0.7, yaw: -1.6 },
        },
        { at: during(0.02), pose: packed },
        { at: during(0.17), pose: lowered },
        { at: during(0.23), pose: { ...lowered, yaw: -1.2 } },
        { at: during(0.37), pose: spread },
        { at: during(0.43), pose: { ...spread, yaw: -0.65 } },
        { at: during(0.57), pose: pulled },
        { at: during(0.63), pose: { ...pulled, yaw: -1.05 } },
        { at: during(0.77), pose: reached },
        { at: during(0.83), pose: { ...reached, yaw: -1.15 } },
        { at: during(0.96), pose: complete },
        ...keys,
        { at: c - height * 0.75, pose: { ...gone, yaw: edge.yaw + 1 } },
        { at: c, pose: edge },
        { at: through(0.35), pose: apart },
        { at: through(0.9), pose: { ...apart, yaw: apart.yaw - 0.35, tilt: 0.12 } },
        {
          at: through(1) + height * 0.8,
          pose: { ...edge, x: 1.5, y: 0.2, yaw: edge.yaw - 1 },
        },
        ...makeEnd(page, {
          x: wide ? 0.76 : 0.6,
          size: first.size * (wide ? 0.8 : 0.6),
          yaw: 0.6 - TURN,
          tilt: 0.3,
          lean: 0.16,
        }),
      ],
    };
  },
};
