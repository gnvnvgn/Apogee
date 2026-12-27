import {
  BoxGeometry,
  type BufferGeometry,
  CylinderGeometry,
  Float32BufferAttribute,
  BufferGeometry as Geometry,
  Group,
  SphereGeometry,
} from "three";
import {
  add,
  bar,
  bell,
  groupIn,
  hoop,
  type Kit,
  lathe,
  lid,
  mix,
  pipe,
  type Point,
} from "./kit";

const rad = Math.PI / 180;
/** Top of a leg on the body, and the middle of its foot, seen from the middle of the lander. */
const HIP = { y: 2.95, r: 2.12 };
const FOOT = { y: 0.16, r: 4.3 };
const STRUT = Math.hypot(HIP.y - FOOT.y, FOOT.r - HIP.r);
/** How much a leg leans outwards. */
const LEAN = Math.atan2(FOOT.r - HIP.r, HIP.y - FOOT.y);

/** A closed body between two outlines with the same number of corners. Flat sides. */
export function prism(low: readonly Point[], high: readonly Point[]): BufferGeometry {
  const places: number[] = [];
  const face = (...points: Point[]) => {
    for (let i = 2; i < points.length; i++) {
      places.push(...points[0], ...points[i - 1], ...points[i]);
    }
  };
  low.forEach((a, i) => {
    const next = (i + 1) % low.length;
    face(a, low[next], high[next], high[i]);
  });
  face(...high);
  face(...[...low].reverse());
  const geometry = new Geometry();
  geometry.setAttribute("position", new Float32BufferAttribute(places, 3));
  const uv = places.flatMap((_, i) =>
    i % 3
      ? []
      : [(places[i] + places[i + 2]) * 0.4, places[i + 1] * 0.4 + places[i + 2] * 0.1],
  );
  geometry.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  geometry.computeVertexNormals();
  return geometry;
}

const ringAt = (corners: readonly (readonly [number, number])[], y: number, size = 1) =>
  corners.map(([x, z]) => [x * size, y, z * size] as Point);

/** Eight sides: four wide ones and four that are cut off. */
const octagon = [
  [-0.95, 2.1],
  [0.95, 2.1],
  [2.1, 0.95],
  [2.1, -0.95],
  [0.95, -2.1],
  [-0.95, -2.1],
  [-2.1, -0.95],
  [-2.1, 0.95],
] as const;

/**
 * The Apollo lander. The origin is on the ground between its feet, and the leg with the
 * ladder points to z.
 */
export class Lander {
  readonly group = new Group();
  readonly below = new Group();
  readonly above = new Group();
  private legs: Group[] = [];
  private lower = new Group();

  constructor(kit: Kit) {
    const { below, above, group } = this;
    group.add(below, above);
    const gold = kit.paint("#d9a02e", {
      metal: 0.95,
      rough: 0.3,
      dents: 1.5,
      plain: true,
    });
    const amber = kit.paint("#a8641c", {
      metal: 0.9,
      rough: 0.36,
      dents: 1.6,
      plain: true,
    });
    const black = kit.paint("#191a1d", {
      metal: 0.3,
      rough: 0.55,
      dents: 0.5,
      plain: true,
    });
    const silver = kit.paint("#c3c7ca", {
      metal: 0.8,
      rough: 0.36,
      dents: 0.5,
      plain: true,
    });
    const grey = kit.paint("#83878b", {
      metal: 0.45,
      rough: 0.5,
      dents: 0.3,
      plain: true,
    });
    const white = kit.paint("#e4e6e7", { rough: 0.55, plain: true });
    const glass = kit.paint("#0a0d12", {
      metal: 0.4,
      rough: 0.08,
      dents: 0,
      plain: true,
    });
    const metal = kit.paint("#7f858b", { metal: 0.9, rough: 0.34, plain: true });

    // Below: tanks behind panels of gold foil, with darker panels in between.
    octagon.forEach((corner, i) => {
      const next = octagon[(i + 1) % 8];
      const wide = i % 2 === 0;
      const out = (point: readonly [number, number], y: number, by = 1): Point => [
        point[0] * by,
        y,
        point[1] * by,
      ];
      const panel = (from: number, to: number, by = 1) =>
        prism(
          [
            out(corner, from, by),
            out(next, from, by),
            out(next, from, 0.2),
            out(corner, from, 0.2),
          ],
          [
            out(corner, to, by),
            out(next, to, by),
            out(next, to, 0.2),
            out(corner, to, 0.2),
          ],
        );
      add(below, wide ? gold : amber, panel(1.28, 2.2, 0.995));
      add(below, wide ? amber : gold, panel(2.22, 3.02, 1));
      add(below, black, panel(3.02, 3.12, 1.01));
      add(below, metal, bar(out(corner, 1.26), out(corner, 3.1), 0.035));
      if (!wide) {
        add(below, black, panel(1.5, 1.95, 1.008));
      }
      add(below, metal, bar(out(corner, 2.21), out(next, 2.21), 0.02));
    });
    add(below, black, lid(1.95, 1.27, 0.05));
    add(below, metal, bell(1.5, 0.95, 0.48, 0.32), hoop(0.75, 0.5, 0.02));

    // Four legs. Each hangs from its hip, so that it can fold.
    for (let i = 0; i < 4; i++) {
      const side = groupIn(below);
      side.rotation.y = (i * Math.PI) / 2;
      const leg = groupIn(side);
      leg.position.set(0, HIP.y, HIP.r);
      this.legs.push(leg);
      const down = (share: number, out = 0, x = 0): Point => [
        x,
        -STRUT * share * Math.cos(LEAN) + out * Math.sin(LEAN),
        STRUT * share * Math.sin(LEAN) + out * Math.cos(LEAN),
      ];
      add(leg, gold, bar(down(0), down(0.56), 0.115));
      add(leg, silver, bar(down(0.5), down(0.985), 0.082));
      for (const x of [-1, 1]) {
        add(
          leg,
          gold,
          bar([x * 0.95, -1.45, -0.02], down(0.56), 0.055),
          bar([x * 0.9, -0.1, 0], down(0.5), 0.045),
        );
      }
      add(
        leg,
        gold,
        lathe(
          [
            [0, -0.13],
            [0.26, -0.13],
            [0.47, 0.03],
            [0.45, 0.05],
            [0.25, -0.07],
            [0, -0.07],
          ],
          36,
        ).translate(0, FOOT.y - HIP.y, FOOT.r - HIP.r),
      );
      if (i > 0) continue;
      // The front leg: a small platform, and the ladder in two parts.
      const rail = 0.21;
      const steps = (into: Group, from: number, to: number, count: number) => {
        for (const x of [-rail, rail]) {
          add(into, silver, bar(down(from, 0.21, x), down(to, 0.21, x), 0.021, 0.021, 8));
        }
        for (let k = 0; k < count; k++) {
          const share = mix(from + 0.03, to - 0.02, k / (count - 1));
          add(
            into,
            silver,
            bar(down(share, 0.21, -rail), down(share, 0.21, rail), 0.019, 0.019, 8),
          );
        }
      };
      steps(leg, -0.02, 0.42, 5);
      steps(this.lower, 0.42, 0.79, 4);
      leg.add(this.lower);
      add(
        leg,
        silver,
        bar(down(0.05), down(0.05, 0.21), 0.02),
        bar(down(0.4), down(0.4, 0.21), 0.02),
      );
      add(
        side,
        silver,
        new BoxGeometry(0.82, 0.05, 0.95).translate(0, 3.1, 2.45),
        ...[-0.41, 0.41].map((x) =>
          pipe(
            [
              [x, 3.1, 2.1],
              [x, 3.5, 2.3],
              [x, 3.5, 2.8],
              [x, 3.1, 2.92],
            ],
            0.018,
          ),
        ),
      );
    }

    // Above: the cabin. A drum with a flat front, a cube behind it and round tanks beside it.
    add(
      above,
      grey,
      new CylinderGeometry(1.17, 1.17, 1.35, 48)
        .rotateX(Math.PI / 2)
        .translate(0, 4.6, 0.75),
    );
    const front = [
      [-1.05, 3.72],
      [-0.55, 3.45],
      [0.55, 3.45],
      [1.05, 3.72],
      [1.22, 4.5],
      [0.92, 5.35],
      [0.42, 5.72],
      [-0.42, 5.72],
      [-0.92, 5.35],
      [-1.22, 4.5],
    ] as const;
    add(
      above,
      silver,
      prism(
        front.map(([x, y]) => [x, y, 1.42] as Point),
        front.map(([x, y]) => [x * 0.8, 4.5 + (y - 4.5) * 0.86, 1.82] as Point),
      ),
    );
    // The two windows look down and out; the square hatch is below them.
    for (const side of [-1, 1]) {
      const corners: Point[] = [
        [side * 0.24, 5.08, 1.835],
        [side * 0.78, 4.98, 1.8],
        [side * 0.3, 4.52, 1.845],
      ];
      const [a, b, c] = side > 0 ? [corners[0], corners[2], corners[1]] : corners;
      const back = (point: Point): Point => [point[0], point[1], point[2] - 0.05];
      add(above, glass, prism([a, b, c], [a, b, c].map(back)));
      for (const [from, to] of [
        [a, b],
        [b, c],
        [c, a],
      ]) {
        add(above, black, bar(from, to, 0.026, 0.026, 6));
      }
    }
    add(above, black, new BoxGeometry(0.86, 0.84, 0.05).translate(0, 3.98, 1.82));
    add(above, silver, new BoxGeometry(0.76, 0.74, 0.06).translate(0, 3.98, 1.83));
    add(above, metal, bar([0.24, 3.98, 1.88], [0.32, 3.98, 1.88], 0.04));
    // The middle part and the box with electronics at the back.
    add(
      above,
      black,
      prism(
        ringAt(
          [
            [-1.15, 0.2],
            [1.15, 0.2],
            [1.15, -1.3],
            [-1.15, -1.3],
          ],
          3.14,
        ),
        ringAt(
          [
            [-0.92, 0.15],
            [0.92, 0.15],
            [0.92, -1.2],
            [-0.92, -1.2],
          ],
          5.95,
        ),
      ),
    );
    add(above, amber, new BoxGeometry(1.75, 2.05, 0.7).translate(0, 4.25, -1.6));
    add(above, silver, new BoxGeometry(1.4, 1.5, 0.12).translate(0, 4.3, -1.98));
    for (const side of [-1, 1]) {
      add(
        above,
        gold,
        new SphereGeometry(0.72, 32, 24)
          .scale(0.95, 1.05, 1)
          .translate(side * 1.36, 4.0, -0.42),
      );
      add(
        above,
        black,
        prism(
          ringAt(
            [
              [side * 0.85, 0.25],
              [side * 1.85, 0.05],
              [side * 1.85, -0.9],
              [side * 0.85, -1.1],
            ].map(([x, z]) => [x, z] as const),
            3.14,
          ),
          ringAt(
            [
              [side * 0.85, 0.2],
              [side * 1.7, 0.05],
              [side * 1.7, -0.85],
              [side * 0.85, -1.05],
            ].map(([x, z]) => [x, z] as const),
            3.52,
          ),
        ),
      );
    }
    // Groups of four small steering engines on arms.
    for (const [x, z] of [
      [-1.62, 1.12],
      [1.62, 1.12],
      [1.62, -1.62],
      [-1.62, -1.62],
    ]) {
      add(above, silver, bar([x * 0.62, 5.0, z * 0.7], [x, 5.0, z], 0.05));
      add(above, white, new BoxGeometry(0.26, 0.26, 0.26).translate(x, 5.0, z));
      const cone = (turn: (g: BufferGeometry) => BufferGeometry) =>
        turn(bell(0.2, 0.28, -0.42, 0.25)).translate(x, 5.0, z);
      add(
        above,
        metal,
        cone((g) => g),
        cone((g) => g.rotateX(Math.PI)),
        cone((g) => g.rotateZ(x > 0 ? Math.PI / 2 : -Math.PI / 2)),
        cone((g) => g.rotateX(z > 0 ? -Math.PI / 2 : Math.PI / 2)),
      );
    }
    // On top: the tunnel to the other spacecraft, the radar and the dishes.
    add(
      above,
      silver,
      new CylinderGeometry(0.42, 0.46, 0.55, 32).translate(0, 6.1, -0.35),
      hoop(0.44, 6.36, 0.035).translate(0, 0, -0.35),
    );
    add(above, black, lid(0.36, 6.39, 0.03).translate(0, 0, -0.35));
    add(
      above,
      white,
      lathe(
        [
          [0, 0],
          [0.16, 0.02],
          [0.32, 0.12],
        ],
        28,
      )
        .rotateX(65 * rad)
        .translate(0, 6.0, 1.05),
      lathe(
        [
          [0, 0],
          [0.17, 0.03],
          [0.33, 0.14],
        ],
        28,
      )
        .rotateZ(-50 * rad)
        .translate(1.25, 6.35, -0.6),
      bar([0.85, 5.6, -0.6], [1.25, 6.35, -0.6], 0.03),
      bar([0, 5.6, 0.9], [0, 6.0, 1.05], 0.06),
      bar([-0.75, 5.7, -1.1], [-0.95, 7.0, -1.2], 0.014, 0.006),
      bar([0.55, 5.7, -1.2], [0.6, 6.7, -1.3], 0.014, 0.006),
    );
  }

  /** `out` unfolds the legs, and `ladder` slides the lower part of the ladder down. */
  unfold(out: number, ladder: number) {
    this.legs.forEach((leg) => {
      leg.rotation.x = (1 - out) * LEAN * 1.02;
    });
    const by = STRUT * 0.37 * (1 - ladder);
    this.lower.position.set(0, by * Math.cos(LEAN), -by * Math.sin(LEAN) + 0.0);
  }

  /** A place on the ladder: 0 is the platform and 1 the foot of the leg. */
  static ladderAt(share: number): Point {
    return [
      0,
      HIP.y - STRUT * share * Math.cos(LEAN) + 0.21 * Math.sin(LEAN),
      HIP.r + STRUT * share * Math.sin(LEAN) + 0.21 * Math.cos(LEAN),
    ];
  }
}
export { FOOT, LEAN };
