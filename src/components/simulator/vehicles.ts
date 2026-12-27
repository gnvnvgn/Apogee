import {
  BoxGeometry,
  BufferGeometry,
  CylinderGeometry,
  Float32BufferAttribute,
  SphereGeometry,
  TorusGeometry,
} from "three";
import { bar, lathe, merge, type Point } from "../stage/kit";

export type VehicleId = "saloon" | "suv" | "pickup" | "van";

/** The materials of a vehicle. Each is drawn in one go for all vehicles of a kind. */
export type Coat = "paint" | "glass" | "black" | "metal" | "light" | "tail";
export type Shapes = Record<Coat, BufferGeometry>;

type Line = readonly (readonly [x: number, y: number])[];

interface Model {
  /** Half the length and half the width, in metres. */
  long: number;
  wide: number;
  /** The top of the body, from the back to the front. */
  top: Line;
  /** The roof line of the cabin, and how far its sides lean in. */
  cabin: Line;
  lean: number;
  /** Where the posts between the windows stand: at the belt and at the roof. */
  posts: readonly (readonly [number, number])[];
  /** Where the doors open. */
  doors: readonly number[];
  axles: readonly [number, number];
  wheel: number;
  /** A closed cargo space begins here and has no windows further back. */
  closed?: number;
  /** An open bed for cargo, from the back to here. */
  bed?: number;
}

const models: Record<VehicleId, Model> = {
  saloon: {
    long: 2.32,
    wide: 0.91,
    top: [
      [-2.32, 0.86],
      [-2.2, 1.0],
      [-1.5, 1.04],
      [0.95, 0.98],
      [1.7, 0.88],
      [2.15, 0.76],
      [2.32, 0.6],
    ],
    cabin: [
      [-1.78, 1.02],
      [-1.05, 1.36],
      [-0.5, 1.45],
      [0.1, 1.45],
      [0.45, 1.38],
      [1.2, 0.97],
    ],
    lean: 0.2,
    posts: [
      [-1.62, -0.95],
      [-0.28, -0.24],
      [1.12, 0.36],
    ],
    doors: [-1.12, -0.24, 0.86],
    axles: [-1.4, 1.42],
    wheel: 0.335,
  },
  suv: {
    long: 2.3,
    wide: 0.95,
    top: [
      [-2.3, 0.98],
      [-2.2, 1.14],
      [-1.5, 1.18],
      [0.95, 1.14],
      [1.75, 1.06],
      [2.18, 0.94],
      [2.3, 0.74],
    ],
    cabin: [
      [-2.16, 1.15],
      [-1.9, 1.64],
      [-1.3, 1.73],
      [0, 1.74],
      [0.4, 1.66],
      [1.14, 1.13],
    ],
    lean: 0.17,
    posts: [
      [-2.08, -1.84],
      [-1.26, -1.2],
      [-0.2, -0.16],
      [1.06, 0.3],
    ],
    doors: [-1.2, -0.17, 0.88],
    axles: [-1.38, 1.42],
    wheel: 0.385,
  },
  pickup: {
    long: 2.85,
    wide: 1.0,
    top: [
      [-2.85, 1.16],
      [-2.8, 1.22],
      [-0.75, 1.22],
      [1.2, 1.22],
      [2.2, 1.16],
      [2.72, 1.04],
      [2.85, 0.82],
    ],
    cabin: [
      [-0.82, 1.2],
      [-0.7, 1.82],
      [-0.3, 1.9],
      [0.7, 1.9],
      [1, 1.8],
      [1.62, 1.2],
    ],
    lean: 0.16,
    posts: [
      [-0.76, -0.66],
      [0.32, 0.34],
      [1.55, 0.94],
    ],
    doors: [-0.62, 0.33, 1.4],
    axles: [-1.75, 1.82],
    wheel: 0.42,
    bed: -0.92,
  },
  van: {
    long: 2.75,
    wide: 0.99,
    top: [
      [-2.75, 1.1],
      [-2.7, 1.2],
      [-1, 1.2],
      [1.4, 1.2],
      [2.05, 1.14],
      [2.55, 0.98],
      [2.75, 0.74],
    ],
    cabin: [
      [-2.72, 1.18],
      [-2.64, 2.2],
      [-2.4, 2.3],
      [0.6, 2.3],
      [1.1, 2.16],
      [2.1, 1.12],
    ],
    lean: 0.07,
    posts: [
      [0.36, 0.36],
      [1.98, 1.06],
    ],
    doors: [-0.95, 0.36, 1.5],
    axles: [-1.72, 1.8],
    wheel: 0.37,
    closed: 0.3,
  },
};

/** A smooth line through the points. */
function on(line: Line, x: number) {
  const last = line.length - 1;
  if (x <= line[0][0]) return line[0][1];
  if (x >= line[last][0]) return line[last][1];
  let i = 0;
  while (line[i + 1][0] < x) i++;
  const [a, b] = [line[i], line[i + 1]];
  const slope = (n: number) => {
    const [from, to] = [line[Math.max(0, n - 1)], line[Math.min(last, n + 1)]];
    return (to[1] - from[1]) / (to[0] - from[0]);
  };
  const w = b[0] - a[0];
  const t = (x - a[0]) / w;
  const s = t * t * (3 - 2 * t);
  const straight = a[1] + (b[1] - a[1]) * t;
  const curved =
    a[1] * (1 - s) +
    b[1] * s +
    w * (t * (1 - t) ** 2 * slope(i) - t * t * (1 - t) * slope(i + 1));
  return straight * 0.45 + curved * 0.55;
}

/** A skin over slices that stand one behind the other, closed at both ends. */
function skin(slices: Point[][], isClosed = true) {
  const places: number[] = [];
  const index: number[] = [];
  const count = slices[0].length;
  for (const slice of slices) for (const point of slice) places.push(...point);
  for (let i = 0; i + 1 < slices.length; i++) {
    for (let k = 0; k + 1 < count; k++) {
      const [a, b] = [i * count + k, (i + 1) * count + k];
      index.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  if (isClosed) {
    for (const [at, isFront] of [
      [0, false],
      [slices.length - 1, true],
    ] as const) {
      // Points of its own, so that the end gets a sharp edge.
      const from = places.length / 3;
      for (const point of slices[at]) places.push(...point);
      for (let k = 1; k + 1 < count; k++) {
        if (isFront) index.push(from, from + k, from + k + 1);
        else index.push(from, from + k + 1, from + k);
      }
    }
  }
  const shape = new BufferGeometry();
  shape.setAttribute("position", new Float32BufferAttribute(places, 3));
  shape.setAttribute(
    "uv",
    new Float32BufferAttribute(new Float32Array((places.length / 3) * 2), 2),
  );
  shape.setIndex(index);
  shape.computeVertexNormals();
  return shape;
}

const steps = (from: number, to: number, count: number) =>
  Array.from({ length: count + 1 }, (_, i) => from + ((to - from) * i) / count);

/** A wheel along z: the tyre, and a rim with five double spokes. */
function wheel(r: number, thick: number) {
  const half = thick / 2;
  const tyre = [
    lathe(
      [
        [r * 0.66, -half],
        [r * 0.9, -half],
        [r, -half * 0.7],
        [r, half * 0.7],
        [r * 0.9, half],
        [r * 0.66, half],
      ],
      28,
    ).rotateX(Math.PI / 2),
    new CylinderGeometry(r * 0.62, r * 0.62, 0.02, 24).rotateX(Math.PI / 2),
  ];
  const rim: BufferGeometry[] = [
    new TorusGeometry(r * 0.66, r * 0.045, 6, 28).translate(0, 0, half * 0.92),
    new CylinderGeometry(r * 0.15, r * 0.19, 0.05, 14)
      .rotateX(Math.PI / 2)
      .translate(0, 0, half * 0.8),
  ];
  for (let i = 0; i < 5; i++) {
    for (const by of [-0.13, 0.13]) {
      const a = (i / 5) * Math.PI * 2 + Math.PI / 2;
      const [c, s, c2, s2] = [
        Math.cos(a + by * 0.6),
        Math.sin(a + by * 0.6),
        Math.cos(a + by),
        Math.sin(a + by),
      ];
      rim.push(
        bar(
          [c * r * 0.1, s * r * 0.1, half * 0.78],
          [c2 * r * 0.65, s2 * r * 0.65, half * 0.88],
          r * 0.055,
          r * 0.05,
          6,
        ),
      );
    }
  }
  return { tyre, rim };
}

/** A car, pickup or van with its own shape. It drives along x, and stands on y = 0. */
export function makeVehicle(id: VehicleId): Shapes {
  const { long, wide, top, cabin, lean, posts, doors, axles, wheel: r } = models[id];
  const { closed, bed } = models[id];
  const parts: Record<Coat, BufferGeometry[]> = {
    paint: [],
    glass: [],
    black: [],
    metal: [],
    light: [],
    tail: [],
  };
  const low = r * 0.62;
  const arch = r * 1.19;
  /** Seen from above, the corners are round. */
  const half = (x: number) => wide * (1 - 0.2 * Math.abs(x / long) ** 7);
  /** The underside rises in a circle over each wheel. */
  const under = (x: number) =>
    Math.max(
      low,
      ...axles.map((at) => r + Math.sqrt(Math.max(0, arch ** 2 - (x - at) ** 2)) - 0.001),
    );
  const at = (x: number) => {
    const inArch = axles.some((axle) => Math.abs(x - axle) < arch);
    return inArch ? under(x) : low + 0.13 * Math.abs(x / long) ** 8;
  };
  // Many slices near the wheels, so that the arches are round.
  const xs = [
    ...steps(-long, long, 26),
    ...axles.flatMap((axle) => [
      axle - arch - 0.004,
      ...steps(-arch, arch, 14).map((dx) => axle + dx * 0.999),
      axle + arch + 0.004,
    ]),
    ...(bed ? [bed - 0.001, bed] : []),
  ].sort((a, b) => a - b);
  const slice = (x: number): Point[] => {
    const [w, high, bottom] = [half(x), on(top, x), at(x)];
    const tall = high - bottom;
    const isBed = bed !== undefined && x < bed && x > -long + 0.09;
    const over: Point[] = isBed
      ? [
          [x, r * 2.05, 0],
          [x, r * 2.05, w * 0.84],
          [x, high - 0.02, w * 0.86],
          [x, high, w * 0.95],
        ]
      : [
          [x, high + 0.028, 0],
          [x, high + 0.024, w * 0.45],
          [x, high + 0.01, w * 0.78],
          [x, high - 0.03, w * 0.93],
        ];
    const side: Point[] = [
      ...over,
      [x, high - 0.09, w * 0.975],
      [x, bottom + tall * 0.62, w],
      [x, bottom + tall * 0.34, w * 0.995],
      [x, bottom + tall * 0.12, w * 0.985],
      [x, bottom, w * 0.95],
    ];
    const mirror = side
      .slice(1)
      .reverse()
      .map(([a, b, c]) => [a, b, -c] as Point);
    return [...mirror, ...side];
  };
  parts.paint.push(skin(xs.map(slice)));
  // The floor between the wheels, and black sills.
  parts.black.push(
    new BoxGeometry(long * 1.86, 0.3, wide * 1.36).translate(0, low + 0.16, 0),
  );
  for (const side of [-1, 1]) {
    parts.black.push(
      new BoxGeometry(axles[1] - axles[0] - arch * 2 - 0.03, 0.09, 0.05).translate(
        (axles[0] + axles[1]) / 2,
        low + 0.03,
        side * wide * 0.955,
      ),
    );
    // The edge of each arch.
    for (const axle of axles) {
      parts.black.push(
        new TorusGeometry(arch + 0.012, 0.026, 6, 22, Math.PI).translate(
          axle,
          r,
          side * (half(axle) * 0.985),
        ),
      );
    }
  }

  // The cabin: glass all around, with a painted roof and posts.
  const [back, front] = [cabin[0][0], cabin[cabin.length - 1][0]];
  const narrow = (x: number, y: number) => {
    const belt = on(top, x);
    return half(x) * 0.95 - Math.max(0, y - belt) * lean * 1.55;
  };
  const hood = (x: number, grow = 0): Point[] => {
    const belt = on(top, x) - 0.05;
    const roof = Math.max(belt + 0.01, on(cabin, x)) + grow;
    const w = (y: number) => narrow(x, y) + grow;
    const tall = roof - belt;
    const right: Point[] = [
      [x, roof, 0],
      [x, roof - 0.012, w(roof) * 0.6],
      [x, roof - Math.min(0.04, tall * 0.2), w(roof) * 0.88],
      [x, roof - Math.min(0.11, tall * 0.4), w(roof - 0.1) * 0.985],
      [x, belt + tall * 0.45, w(belt + tall * 0.45)],
      [x, belt, w(belt)],
    ];
    const left = right
      .slice(1)
      .reverse()
      .map(([a, b, c]) => [a, b, -c] as Point);
    return [...left, ...right];
  };
  const inside = steps(back, front, 34);
  parts.glass.push(skin(inside.map((x) => hood(x))));
  // The roof is the top of the same shape, a little larger.
  const roofs = cabin.slice(1, -1).map(([x]) => x);
  const [roofBack, roofFront] = [roofs[0], roofs[roofs.length - 1]];
  parts.paint.push(
    skin(
      steps(roofBack, roofFront - 0.02, 16).map((x) => hood(x, 0.014).slice(2, 9)),
      false,
    ),
  );
  if (closed !== undefined) {
    parts.paint.push(skin(steps(back - 0.005, closed, 18).map((x) => hood(x, 0.016))));
  }
  for (const side of [-1, 1]) {
    for (const [belt, roof] of posts) {
      const [a, b] = [on(top, belt) - 0.02, on(cabin, roof) - 0.07];
      parts.paint.push(
        bar(
          [belt, a, side * (narrow(belt, a) - 0.006)],
          [roof, b, side * (narrow(roof, b) - 0.006)],
          0.045,
          0.036,
          8,
        ),
      );
    }
    // Along the roof and along the belt.
    const rail = (y: (x: number) => number, coat: Coat, thick: number, from = back) => {
      const line = steps(Math.max(from, posts[0][1]), posts[posts.length - 1][1], 8);
      for (let i = 0; i + 1 < line.length; i++) {
        const point = (x: number): Point => [x, y(x), side * (narrow(x, y(x)) + 0.002)];
        parts[coat].push(bar(point(line[i]), point(line[i + 1]), thick, thick, 6));
      }
    };
    rail((x) => on(cabin, x) - 0.075, "paint", 0.032);
    rail((x) => on(top, x) + 0.005, "metal", 0.011, closed);

    // Seams of the doors, handles and mirrors.
    for (const x of doors) {
      const high = on(top, x) - 0.06;
      const w = (y: number) => half(x) * (y > low + 0.4 ? 0.999 : 0.996) + 0.001;
      parts.black.push(
        bar([x, low + 0.14, side * w(0)], [x, high, side * w(9)], 0.009, 0.009, 4),
      );
    }
    for (const x of doors.slice(0, -1)) {
      parts.metal.push(
        new BoxGeometry(0.19, 0.03, 0.035).translate(
          x + 0.17,
          on(top, x) - 0.17,
          side * (half(x) + 0.012),
        ),
      );
    }
    const mirror = doors[doors.length - 1] - 0.02;
    parts.paint.push(
      new SphereGeometry(0.11, 12, 10)
        .scale(0.62, 0.8, 1)
        .translate(mirror, on(top, mirror) + 0.1, side * (wide + 0.1)),
    );
    parts.black.push(
      bar(
        [mirror + 0.02, on(top, mirror) + 0.02, side * wide * 0.92],
        [mirror, on(top, mirror) + 0.08, side * (wide + 0.06)],
        0.028,
        0.028,
        6,
      ),
    );

    // Lights: in front they run around the corner.
    const nose = long - 0.1;
    const lampY = on(top, nose) - 0.1;
    parts.light.push(
      new SphereGeometry(0.17, 14, 10)
        .scale(0.75, 0.42, 1.05)
        .translate(nose - 0.03, lampY, side * half(nose) * 0.75),
    );
    const tailY = on(top, -long + 0.05) - (closed || bed ? 0.22 : 0.14);
    parts.tail.push(
      new BoxGeometry(0.09, closed || bed ? 0.34 : 0.13, 0.28).translate(
        -long + 0.025,
        tailY - 0.02,
        side * half(-long) * 0.84,
      ),
    );
    parts.black.push(
      new CylinderGeometry(0.035, 0.035, 0.2, 10)
        .rotateZ(Math.PI / 2)
        .translate(-long + 0.12, low + 0.03, side * wide * 0.55),
    );

    // Wheels.
    for (const axle of axles) {
      const { tyre, rim } = wheel(r, 0.23);
      const put = (shape: BufferGeometry) =>
        (side < 0 ? shape.rotateY(Math.PI) : shape).translate(
          axle,
          r,
          side * (half(axle) - 0.115),
        );
      parts.black.push(...tyre.map(put));
      parts.metal.push(...rim.map(put));
    }
  }

  // Grille, bumpers and number plates.
  const noseHigh = on(top, long - 0.02);
  const noseWide = half(long) * 2;
  parts.black.push(
    new BoxGeometry(0.05, 0.13, noseWide * 0.6).translate(long, noseHigh - 0.1, 0),
    new BoxGeometry(0.07, 0.12, noseWide * 0.86).translate(long, low + 0.24, 0),
    new BoxGeometry(0.07, 0.16, noseWide * 0.9).translate(-long, low + 0.22, 0),
  );
  for (const y of [-0.045, 0, 0.045]) {
    parts.metal.push(
      new BoxGeometry(0.056, 0.012, noseWide * 0.58).translate(
        long,
        noseHigh - 0.1 + y,
        0,
      ),
    );
  }
  parts.light.push(
    new BoxGeometry(0.02, 0.11, 0.42).translate(-long - 0.03, low + 0.42, 0),
    new BoxGeometry(0.02, 0.1, 0.42).translate(long + 0.04, low + 0.24, 0),
  );
  if (id === "suv") {
    for (const side of [-1, 1]) {
      const z = side * (narrow(-0.6, 1.7) * 0.8);
      parts.metal.push(bar([-1.6, 1.8, z], [0.1, 1.8, z], 0.018, 0.018, 8));
      for (const x of [-1.6, -0.75, 0.1]) {
        parts.metal.push(bar([x, 1.7, z], [x, 1.8, z], 0.016, 0.016, 6));
      }
    }
  }
  if (id === "van") {
    // A ladder on the roof and the rail of the sliding door.
    for (const z of [-0.2, 0.2]) {
      parts.metal.push(bar([-2.2, 2.42, z], [0.4, 2.42, z], 0.022, 0.022, 6));
    }
    for (let x = -2.1; x < 0.4; x += 0.3) {
      parts.metal.push(bar([x, 2.42, -0.2], [x, 2.42, 0.2], 0.014, 0.014, 6));
    }
    for (const side of [-1, 1]) {
      parts.black.push(
        bar([-2.3, 1.42, side * 0.965], [-0.95, 1.42, side * 0.965], 0.012, 0.012, 4),
      );
    }
  }
  if (bed) {
    parts.black.push(
      new BoxGeometry(long + bed - 0.12, 0.02, wide * 1.62).translate(
        (bed - long) / 2,
        r * 2.05 + 0.02,
        0,
      ),
      bar([-long + 0.01, 1.1, -0.72], [-long + 0.01, 1.1, 0.72], 0.012, 0.012, 4),
    );
    parts.metal.push(
      new BoxGeometry(0.5, 0.36, wide * 1.6).translate(bed - 0.34, 1.12, 0),
    );
  }
  return Object.fromEntries(
    (Object.keys(parts) as Coat[]).map((coat) => [coat, merge(parts[coat])]),
  ) as Shapes;
}

/** A lorry with a long insulated tank, 17 m long. It has the same coats, in one colour. */
export function makeTanker(): Shapes {
  const parts: Record<Coat, BufferGeometry[]> = {
    paint: [],
    glass: [],
    black: [],
    metal: [],
    light: [],
    tail: [],
  };
  const { paint, glass, black, metal, light, tail } = parts;
  const box = (w: number, h: number, d: number, x: number, y: number, z: number) =>
    new BoxGeometry(w, h, d).translate(x, y, z);
  // The tank, with rings, a cabinet with valves and a walkway.
  paint.push(
    lathe(
      [
        [0, -5.9],
        [0.7, -5.8],
        [1.12, -5.5],
        [1.22, -5.2],
        [1.22, 5.2],
        [1.12, 5.5],
        [0.7, 5.8],
        [0, 5.9],
      ],
      40,
    )
      .rotateZ(-Math.PI / 2)
      .translate(-1.6, 2.4, 0),
  );
  for (let x = -6.6; x <= 3.6; x += 1.7) {
    metal.push(
      new TorusGeometry(1.225, 0.028, 6, 40).rotateY(Math.PI / 2).translate(x, 2.4, 0),
    );
  }
  metal.push(
    box(9.5, 0.04, 0.5, -1.6, 3.66, 0),
    box(11.4, 0.22, 0.14, -1.6, 1.12, 0.5),
    box(11.4, 0.22, 0.14, -1.6, 1.12, -0.5),
    bar([-6.4, 3.7, 0.3], [3.2, 3.7, 0.3], 0.02),
    bar([-6.4, 4.2, 0.3], [3.2, 4.2, 0.3], 0.02),
    bar([-7.5, 1, 0.62], [-7.5, 3.7, 0.4], 0.02),
    bar([-7.5, 1, 0.2], [-7.5, 3.7, 0.1], 0.02),
  );
  for (let x = -6.4; x < 3.3; x += 1.6)
    metal.push(bar([x, 3.6, 0.3], [x, 4.2, 0.3], 0.016));
  for (let y = 1.2; y < 3.6; y += 0.32) {
    metal.push(bar([-7.5, y, 0.2], [-7.5, y, 0.6], 0.014));
  }
  paint.push(box(0.9, 1.2, 1.9, -7.4, 1.5, 0));
  black.push(box(0.02, 1, 1.6, -7.86, 1.5, 0), box(6, 0.3, 0.9, 5.6, 0.92, 0));
  // The cab: a raised roof, a bonnet, two windows and an exhaust.
  paint.push(
    skin(
      (
        [
          [4.9, 0.9, 3.5, 1.16],
          [5.4, 0.9, 3.62, 1.2],
          [6.5, 0.9, 3.45, 1.2],
          [6.9, 0.9, 2.85, 1.18],
          [7.35, 0.9, 2.2, 1.12],
          [7.4, 0.9, 2.05, 1.05],
          [8.6, 0.85, 1.85, 0.98],
          [8.85, 0.8, 1.62, 0.9],
        ] as const
      ).map(([x, a, b, w]) => {
        const right: Point[] = [
          [x, b, 0],
          [x, b - 0.03, w * 0.75],
          [x, b - 0.16, w * 0.96],
          [x, (a + b) / 2, w],
          [x, a, w * 0.98],
        ];
        return [
          ...right
            .slice(1)
            .reverse()
            .map(([p, q, z]) => [p, q, -z] as Point),
          ...right,
        ];
      }),
    ),
  );
  glass.push(
    new BoxGeometry(0.03, 0.86, 2.02).rotateZ(0.6).translate(7.13, 2.56, 0),
    ...[-1, 1].map((z) => box(0.95, 0.7, 0.03, 6.35, 2.55, z * 1.2)),
  );
  black.push(
    box(0.08, 0.7, 1.2, 8.86, 1.25, 0),
    box(0.3, 0.3, 2.2, 8.85, 0.72, 0),
    box(0.14, 0.06, 2.1, 7.32, 3.05, 0),
  );
  for (let y = 1; y < 1.6; y += 0.12) metal.push(box(0.1, 0.03, 1.15, 8.87, y, 0));
  for (const z of [-1, 1]) {
    metal.push(
      new CylinderGeometry(0.07, 0.07, 2.6, 12).translate(4.75, 2.6, z * 0.95),
      new CylinderGeometry(0.3, 0.3, 1.1, 20)
        .rotateZ(Math.PI / 2)
        .translate(6, 0.75, z * 0.98),
      box(0.05, 0.42, 0.2, 7.3, 2.7, z * 1.45),
    );
    black.push(bar([7.2, 2.4, z * 1.1], [7.3, 2.6, z * 1.4], 0.02));
    light.push(
      new SphereGeometry(0.17, 14, 10).scale(0.6, 1, 1).translate(8.82, 1.2, z * 0.76),
    );
    tail.push(box(0.05, 0.16, 0.4, -7.88, 0.95, z * 0.95));
    for (const x of [-6, -4.7, 4.3, 5.55, 8.05]) {
      const { tyre, rim } = wheel(0.51, x > 7 ? 0.3 : 0.52);
      const put = (shape: BufferGeometry) =>
        (z < 0 ? shape.rotateY(Math.PI) : shape).translate(x, 0.51, z * 0.95);
      black.push(...tyre.map(put));
      metal.push(...rim.map(put));
    }
    // Mudguards over the wheels.
    for (const x of [-5.35, 4.92]) black.push(box(2.6, 0.05, 0.6, x, 1.1, z * 0.95));
    black.push(
      new TorusGeometry(0.62, 0.05, 6, 20, Math.PI).translate(8.05, 0.51, z * 1.02),
    );
  }
  return Object.fromEntries(
    (Object.keys(parts) as Coat[]).map((coat) => [coat, merge(parts[coat])]),
  ) as Shapes;
}
