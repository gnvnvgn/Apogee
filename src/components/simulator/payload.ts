import {
  BoxGeometry,
  type BufferGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  type Object3D,
  RepeatWrapping,
  SphereGeometry,
  type Texture,
} from "three";
import type { CargoId, Design } from "@/lib/simulator/parts";
import { makeWord } from "../rockets/rocket-model";
import {
  add,
  bar,
  bell,
  during,
  groupIn,
  hoop,
  type Kit,
  lathe,
  lid,
  mix,
  pipe,
  tube,
} from "../stage/kit";
import { Lander } from "../stage/lander";
import { paintTexture, series } from "../three/studio";

export interface Payload {
  /** What flies on by itself. */
  free: Group;
  /** What stays on the last stage. */
  stays: Group;
  /** Moves everything to how it is some seconds after it was let go. */
  open: (seconds: number) => void;
  /** The middle and the size once it has unfolded, for the camera. */
  middle: number;
  size: number;
}

/** Turns something around one axis between two moments. */
type Turn = [
  thing: Object3D,
  axis: "x" | "y" | "z",
  closed: number,
  open: number,
  from: number,
  to: number,
];

let cells: Texture | undefined;
/** Solar cells: dark blue glass with thin silver lines, never quite the same twice. */
function cellTexture() {
  if (cells) return cells;
  const next = series(31);
  cells = paintTexture(512, 512, (c) => {
    c.fillStyle = "#9aa3ad";
    c.fillRect(0, 0, 512, 512);
    const size = 64;
    for (let x = 0; x < 512; x += size) {
      for (let y = 0; y < 512; y += size) {
        const tone = next();
        c.fillStyle = `rgb(${8 + tone * 12} ${20 + tone * 20} ${58 + tone * 34})`;
        c.beginPath();
        c.roundRect(x + 1.5, y + 1.5, size - 3, size - 3, 7);
        c.fill();
        c.fillStyle = "rgb(190 205 225 / 0.35)";
        for (let i = 1; i < 6; i++) c.fillRect(x + (i * size) / 6, y + 2, 0.8, size - 4);
        c.fillRect(x + 2, y + size / 2 - 0.8, size - 4, 1.6);
      }
    }
  });
  cells.wrapS = cells.wrapT = RepeatWrapping;
  return cells;
}

/** Paints that every cargo uses. */
function paints(kit: Kit) {
  return {
    foil: kit.paint("#d59a2c", { metal: 0.95, rough: 0.27, dents: 1.5, plain: true }),
    amber: kit.paint("#8f5a1c", { metal: 0.9, rough: 0.34, dents: 1.6, plain: true }),
    silver: kit.paint("#cfd4d8", { metal: 0.95, rough: 0.2, dents: 0.7, plain: true }),
    white: kit.paint("#eceeef", { rough: 0.45, plain: true }),
    black: kit.paint("#121417", { rough: 0.62, plain: true }),
    metal: kit.paint("#7d838a", { metal: 0.9, rough: 0.34, plain: true }),
    mirror: kit.paint("#e8eef2", { metal: 1, rough: 0.05, dents: 0, plain: true }),
    red: kit.paint("#a92832", { rough: 0.5, plain: true }),
  };
}
type Paints = ReturnType<typeof paints>;

const cellPaints = new Map<string, MeshStandardMaterial>();
/** Glass over the cells: it flashes when the Sun hits it. `metre` is the size of a cell. */
function cellPaint(across: number, along: number, metre = 0.16) {
  const name = [across, along, metre].map((n) => n.toFixed(2)).join();
  let paint = cellPaints.get(name);
  if (!paint) {
    const map = cellTexture().clone();
    map.repeat.set(across / metre / 8, along / metre / 8);
    map.needsUpdate = true;
    paint = new MeshPhysicalMaterial({
      map,
      metalness: 0.35,
      roughness: 0.38,
      clearcoat: 1,
      clearcoatRoughness: 0.08,
    });
    cellPaints.set(name, paint);
  }
  return paint;
}

const glass = () =>
  new MeshPhysicalMaterial({
    color: "#0a0f16",
    metalness: 0.3,
    roughness: 0.06,
    clearcoat: 1,
  });

/** A stiff solar panel that lies along y, with its hinge at 0. */
function panel(paint: Paints, long: number, wide: number) {
  const group = new Group();
  const thick = 0.035;
  const front = new Mesh(new BoxGeometry(thick, long - 0.08, wide), paint.white);
  front.material = [
    cellPaint(wide, long),
    cellPaint(wide, long),
    paint.metal,
    paint.metal,
    paint.metal,
    paint.metal,
  ] as unknown as MeshStandardMaterial;
  front.position.y = long / 2;
  front.castShadow = front.receiveShadow = true;
  group.add(front);
  add(
    group,
    paint.metal,
    ...[-1, 1].map((side) =>
      new BoxGeometry(0.06, long - 0.05, 0.035).translate(0, long / 2, (side * wide) / 2),
    ),
    ...[0.03, long - 0.03].map((y) =>
      new CylinderGeometry(0.03, 0.03, wide * 0.7, 10)
        .rotateX(Math.PI / 2)
        .translate(0, y, 0),
    ),
  );
  return group;
}

/** Panels that unfold like a paper fan, on one side of a body. */
function wing(
  parent: Group,
  paint: Paints,
  turns: Turn[],
  at: { x: number; y: number; side: number },
  {
    count,
    long,
    wide,
    from,
  }: { count: number; long: number; wide: number; from: number },
) {
  let holder = groupIn(parent);
  holder.position.set(at.side * at.x, at.y, 0);
  const root = groupIn(holder);
  add(root, paint.metal, bar([0, 0, 0], [0, 0.5, 0], 0.035));
  turns.push([root, "z", 0, (-at.side * Math.PI) / 2, from, from + 2.4]);
  holder = groupIn(root);
  holder.position.y = 0.5;
  for (let i = 0; i < count; i++) {
    const one = panel(paint, long, wide);
    if (i) {
      one.position.set(0, long, 0);
      // Folded, each panel lies flat on the one before it.
      const back = at.side * (i % 2 ? -1 : 1) * (Math.PI - 0.03);
      turns.push([one, "z", back, 0, from + 1.4 + i * 0.8, from + 3.6 + i * 0.9]);
    }
    holder.add(one);
    holder = one;
  }
}

/** A dish with a small mirror on three legs in front of it. */
function dish(paint: Paints, radius: number) {
  const group = new Group();
  const deep = radius * 0.34;
  const curve = Array.from({ length: 15 }, (_, i): [number, number] => {
    const share = i / 14;
    return [radius * share, deep * share ** 2];
  });
  add(group, paint.white, lathe(curve, 56));
  add(group, paint.metal, hoop(radius, deep, radius * 0.018));
  const top = radius * 0.95;
  const legs = [0, 1, 2].map((i) => {
    const angle = (i * 2 * Math.PI) / 3;
    return bar(
      [Math.cos(angle) * radius * 0.7, deep * 0.49, Math.sin(angle) * radius * 0.7],
      [Math.cos(angle) * 0.03, top, Math.sin(angle) * 0.03],
      radius * 0.014,
    );
  });
  add(group, paint.metal, ...legs);
  add(
    group,
    paint.black,
    tube(radius * 0.13, top - 0.05, top, radius * 0.08),
    lid(radius * 0.13, top - 0.05),
  );
  add(group, paint.white, tube(radius * 0.09, 0, radius * 0.3, radius * 0.05));
  return group;
}

/** A small engine for steering. */
const nozzle = (size: number) => bell(size, size * 1.2, -size * 1.2, 0.35);

function satellite(paint: Paints, hold: number): Payload {
  const [free, stays] = [new Group(), new Group()];
  const turns: Turn[] = [];
  const low = hold + 1.05;
  // The body: panels of foil between white frames, with dark mirrors that lose heat.
  add(free, paint.foil, new BoxGeometry(1.62, 2.5, 1.62).translate(0, low + 1.25, 0));
  const edges: BufferGeometry[] = [];
  for (const x of [-0.82, 0.82]) {
    for (const z of [-0.82, 0.82]) {
      edges.push(new BoxGeometry(0.06, 2.56, 0.06).translate(x, low + 1.25, z));
    }
    for (const y of [0, 1.25, 2.5]) {
      edges.push(
        new BoxGeometry(0.05, 0.05, 1.68).translate(x, low + y, 0),
        new BoxGeometry(1.68, 0.05, 0.05).translate(0, low + y, x),
      );
    }
  }
  add(free, paint.white, ...edges);
  add(
    free,
    paint.mirror,
    new BoxGeometry(1.1, 0.9, 0.04).translate(0, low + 1.85, 0.835),
    new BoxGeometry(1.1, 1.9, 0.04).translate(0, low + 1.25, -0.835),
  );
  add(
    free,
    paint.black,
    new BoxGeometry(0.34, 0.34, 0.2).translate(-0.42, low + 0.62, 0.9),
    new BoxGeometry(0.5, 0.26, 0.12).translate(0.3, low + 0.45, 0.86),
    tube(0.13, 0, 0.26, 0.17)
      .rotateX(Math.PI / 2)
      .translate(-0.42, low + 0.62, 0.98),
  );
  add(free, paint.metal, nozzle(0.62).translate(0, low, 0), tube(0.55, low - 0.12, low));
  // Four pairs of thrusters, and horns and whips for the radio.
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) {
      add(
        free,
        paint.metal,
        nozzle(0.12).translate(x * 0.74, low - 0.02, z * 0.74),
        nozzle(0.1)
          .rotateZ((x * Math.PI) / 2)
          .translate(x * 0.87, low + 0.22, z * 0.66),
      );
    }
  }
  const top = low + 2.5;
  add(
    free,
    paint.white,
    tube(0.1, top, top + 0.42, 0.21).translate(-0.5, 0, 0.45),
    tube(0.08, top, top + 0.34, 0.16).translate(-0.5, 0, -0.1),
    tube(0.08, top, top + 0.34, 0.16).translate(-0.5, 0, -0.52),
    bar([0.6, top, -0.6], [0.6, top + 0.95, -0.6], 0.012),
  );
  // One dish on top, and two that fold out from the sides.
  const main = dish(paint, 0.62);
  main.position.set(0.24, top + 0.12, 0.05);
  main.rotation.z = -0.1;
  free.add(main);
  for (const side of [-1, 1]) {
    const arm = groupIn(free);
    arm.position.set(0, low + 2.4, side * 0.86);
    const one = dish(paint, 0.72);
    one.position.set(0, -0.8, 0);
    one.rotation.x = (side * Math.PI) / 2;
    arm.add(one);
    add(arm, paint.metal, bar([0, 0, 0], [0, -0.8, 0], 0.03));
    turns.push([arm, "x", 0, -side * 1.9, 4.6, 6.8]);
    wing(
      free,
      paint,
      turns,
      { x: 0.88, y: low + 0.3, side },
      { count: 3, long: 2.1, wide: 1.5, from: 1.6 },
    );
  }
  add(stays, paint.white, tube(0.9, hold - 0.1, hold + 0.5, 0.6));
  add(
    stays,
    paint.metal,
    tube(0.6, hold + 0.5, hold + 0.86),
    hoop(0.6, hold + 0.86, 0.04),
  );
  return { free, stays, open: opener(turns), middle: low + 1.3, size: 7.5 };
}

function telescope(paint: Paints, hold: number): Payload {
  const [free, stays] = [new Group(), new Group()];
  const turns: Turn[] = [];
  const low = hold + 0.9;
  // A room for the instruments below, the long tube above it.
  add(
    free,
    paint.silver,
    tube(1.62, low, low + 2.4),
    tube(1.62, low + 2.4, low + 2.8, 1.36),
  );
  add(free, paint.silver, tube(1.34, low + 2.8, low + 8));
  add(
    free,
    paint.metal,
    ...[0.05, 1.2, 2.4].map((y) => hoop(1.63, low + y, 0.035)),
    ...[2.8, 4.1, 5.4, 6.7, 7.96].map((y) => hoop(1.35, low + y, 0.028)),
    lid(1.6, low),
  );
  add(
    free,
    paint.black,
    ...Array.from({ length: 6 }, (_, i) =>
      new BoxGeometry(0.72, 1.05, 0.05)
        .translate(0, low + 1.8 - (i % 2) * 1.12, 1.62)
        .rotateY((i * Math.PI) / 3 + 0.3),
    ),
  );
  add(
    free,
    paint.white,
    ...Array.from({ length: 4 }, (_, i) =>
      new BoxGeometry(0.62, 1.05, 0.06)
        .translate(0, low + 0.62, 1.63)
        .rotateY((i * Math.PI) / 2 + 0.75),
    ),
  );
  // Handrails for astronauts, in yellow.
  const rail = Array.from({ length: 5 }, (_, i) =>
    pipe(
      [
        [0, low + 3 + i, 1.36],
        [0, low + 3.05 + i, 1.46],
        [0, low + 3.6 + i, 1.46],
        [0, low + 3.65 + i, 1.36],
      ],
      0.018,
      6,
    ).rotateY(0.7 + (i % 2) * 0.5),
  );
  add(free, paint.foil, ...rail);
  // Looking into the tube: black rings, and the mirror at the bottom of it.
  add(free, paint.black, tube(1.31, low + 3, low + 8), lid(1.31, low + 3));
  add(
    free,
    paint.black,
    ...[4, 5, 6, 7].map((y) => tube(1.3, low + y, low + y + 0.03, 1.12)),
  );
  add(
    free,
    paint.mirror,
    lathe(
      Array.from({ length: 12 }, (_, i): [number, number] => [
        0.18 + (i / 11) * 0.98,
        low + 3.3 + (i / 11) ** 2 * 0.16,
      ]),
      64,
    ),
  );
  add(
    free,
    paint.metal,
    tube(0.2, low + 7, low + 7.3),
    ...[0, 1, 2, 3].map((i) =>
      new BoxGeometry(1.12, 0.1, 0.02)
        .translate(0.74, low + 7.15, 0)
        .rotateY((i * Math.PI) / 2),
    ),
  );
  const door = groupIn(free);
  door.position.set(0, low + 8.02, -1.34);
  add(door, paint.silver, lid(1.36, 0.03, 0.06).translate(0, 0, 1.34));
  add(door, paint.black, lid(1.3, -0.02, 0.02).translate(0, 0, 1.34));
  turns.push([door, "x", 0, -1.95, 6.2, 9]);
  for (const side of [-1, 1]) {
    wing(
      free,
      paint,
      turns,
      { x: 1.5, y: low + 3.1, side },
      { count: 2, long: 3.1, wide: 2.2, from: 1.8 },
    );
    const arm = groupIn(free);
    arm.position.set(0, low + 2.9, side * 1.4);
    add(arm, paint.metal, bar([0, 0, 0], [0, 2.7, 0], 0.03));
    const one = dish(paint, 0.55);
    one.position.set(0, 2.7, 0);
    one.rotation.x = side * 1.2;
    arm.add(one);
    turns.push([arm, "x", 0, side * 1.35, 4.8, 7.2]);
  }
  add(stays, paint.white, tube(1.75, hold - 0.1, hold + 0.45, 1.62));
  add(
    stays,
    paint.metal,
    tube(1.62, hold + 0.45, hold + 0.86),
    hoop(1.62, hold + 0.86, 0.05),
  );
  return { free, stays, open: opener(turns), middle: low + 4.2, size: 17.5 };
}

function cubes(paint: Paints, hold: number): Payload {
  const [free, stays] = [new Group(), new Group()];
  // A tall frame with a small box on every side, one row above the other.
  add(
    stays,
    paint.metal,
    tube(0.26, hold, hold + 1.5),
    lid(0.44, hold + 0.04),
    lid(0.27, hold + 1.5),
  );
  const boxes = Array.from({ length: 8 }, (_, i) => {
    const angle = (i % 4) * (Math.PI / 2) + (i > 3 ? Math.PI / 4 : 0);
    const y = hold + (i > 3 ? 1.1 : 0.42);
    const cell = groupIn(stays);
    cell.position.y = y;
    cell.rotation.y = angle;
    add(
      cell,
      paint.black,
      new BoxGeometry(0.3, 0.015, 0.36).translate(0, 0.27, 0.42),
      new BoxGeometry(0.3, 0.015, 0.36).translate(0, -0.27, 0.42),
      new BoxGeometry(0.015, 0.54, 0.36).translate(0.15, 0, 0.42),
      new BoxGeometry(0.015, 0.54, 0.36).translate(-0.15, 0, 0.42),
    );
    const one = groupIn(free);
    one.position.set(Math.sin(angle) * 0.42, y, Math.cos(angle) * 0.42);
    one.rotation.y = angle;
    const body = new Mesh(new BoxGeometry(0.24, 0.48, 0.24), [
      cellPaint(0.24, 0.48, 0.07),
      cellPaint(0.24, 0.48, 0.07),
      paint.metal,
      paint.black,
      i % 2 ? paint.foil : cellPaint(0.24, 0.48, 0.07),
      cellPaint(0.24, 0.48, 0.07),
    ]);
    body.castShadow = body.receiveShadow = true;
    one.add(body);
    add(one, paint.black, tube(0.06, 0.24, 0.3, 0.07));
    const wings = [-1, 1].map((side) => {
      const hinge = groupIn(one);
      hinge.position.set(side * 0.122, -0.24, 0);
      const flat = new Mesh(
        new BoxGeometry(0.008, 0.47, 0.23),
        cellPaint(0.23, 0.47, 0.07),
      );
      flat.position.y = 0.235;
      flat.castShadow = true;
      hinge.add(flat);
      return [hinge, "z", 0, (-side * Math.PI) / 2, 0.9, 2.2] as Turn;
    });
    const whip = groupIn(one);
    whip.position.set(0, -0.24, 0.12);
    add(whip, paint.metal, bar([0, 0, 0], [0, 0.42, 0], 0.004));
    wings.push([whip, "x", 0, 1.9, 1.2, 2]);
    return {
      one,
      angle,
      y,
      start: 0.4 + (i % 4) * 0.75 + (i > 3 ? 0.37 : 0),
      open: opener(wings),
    };
  });
  return {
    free,
    stays,
    open: (seconds) => {
      for (const { one, angle, y, start, open } of boxes) {
        const t = Math.max(0, seconds - start);
        const out = 0.42 + t * 0.2;
        one.position.set(Math.sin(angle) * out, y + t * 0.02, Math.cos(angle) * out);
        one.rotation.set(t * 0.09, angle + t * 0.12, t * 0.05);
        open(t);
      }
    },
    middle: hold + 0.8,
    size: 2.9,
  };
}

function capsule(paint: Paints, hold: number, below: number): Payload {
  const [free, stays] = [new Group(), new Group()];
  const turns: Turn[] = [];
  const half = 1.85;
  const base = hold + 0.6;
  // The trunk: half covered with cells, half white to lose heat, with fins.
  add(free, paint.white, tube(half, base, hold + 3.4), hoop(half, base, 0.05));
  const trunk = new Mesh(
    new CylinderGeometry(
      half + 0.03,
      half + 0.03,
      2.45,
      64,
      1,
      true,
      -Math.PI / 2,
      Math.PI,
    ).translate(0, base + 1.4, 0),
    cellPaint(5.8, 2.45, 0.2),
  );
  trunk.castShadow = true;
  free.add(trunk);
  add(free, paint.black, lid(half - 0.03, base + 0.5));
  add(
    free,
    paint.white,
    ...[0, 1, 2, 3].map((i) =>
      new BoxGeometry(0.09, 1.9, 0.62)
        .translate(0, base + 1.05, half + 0.28)
        .rotateY(Math.PI / 4 + (i * Math.PI) / 2),
    ),
  );
  const cabin: [number, number][] = [
    [half + 0.02, 3.42],
    [half + 0.07, 3.7],
    [half + 0.02, 4],
    [half - 0.08, 4.35],
    [1.5, 5.6],
    [1.16, 6.85],
    [1.06, 7.1],
  ];
  add(
    free,
    paint.white,
    lathe(
      cabin.map(([r, h]) => [r, hold + h]),
      80,
    ),
  );
  add(free, paint.black, tube(half + 0.05, hold + 3.36, hold + 3.6, half + 0.075));
  const lines = [
    [half - 0.07, 4.35],
    [1.505, 5.6],
    [1.165, 6.85],
  ].map(([r, h]) => hoop(r, hold + h, 0.012));
  add(
    free,
    paint.metal,
    ...lines,
    tube(0.8, hold + 7.06, hold + 7.35),
    hoop(0.66, hold + 7.36, 0.06),
  );
  add(free, paint.black, lid(0.62, hold + 7.33));
  // The wall leans inwards, so windows and a hatch lean along.
  const lean = Math.atan2(1.77 - 1.5, 5.6 - 4.35);
  const onWall = (part: BufferGeometry, angle: number, h: number, out = 0) => {
    const r = mix(1.77, 1.16, (h - 4.35) / 2.5) + out;
    return part
      .rotateX(-lean)
      .translate(0, hold + h, r)
      .rotateY(angle);
  };
  const pane = glass();
  add(
    free,
    pane,
    ...[-0.42, 0.42, 2.5, 3.6].map((angle) =>
      onWall(
        new CylinderGeometry(0.23, 0.23, 0.05, 32).scale(1, 1, 1.3).rotateX(Math.PI / 2),
        angle,
        5.55,
      ),
    ),
  );
  add(
    free,
    paint.metal,
    ...[-0.42, 0.42, 2.5, 3.6].map((angle) =>
      onWall(
        hoop(0.25, 0, 0.022)
          .scale(1, 1, 1.3)
          .rotateX(Math.PI / 2),
        angle,
        5.55,
        0.02,
      ),
    ),
    onWall(
      hoop(0.46, 0, 0.014)
        .scale(1, 1, 1.15)
        .rotateX(Math.PI / 2),
      1.45,
      5.3,
      0.01,
    ),
  );
  // Four pods with small engines around the foot of the cabin.
  for (let i = 0; i < 4; i++) {
    const angle = Math.PI / 4 + (i * Math.PI) / 2;
    const pod = new SphereGeometry(0.62, 32, 20).scale(0.95, 1.35, 0.42);
    add(free, paint.white, onWall(pod, angle, 4.65, -0.02));
    add(
      free,
      paint.black,
      ...[-0.2, 0.2].flatMap((x) =>
        [0, 0.42].map((y) =>
          onWall(
            new CylinderGeometry(0.1, 0.07, 0.1, 20)
              .rotateX(Math.PI / 2)
              .translate(x, y - 0.25, 0),
            angle,
            4.65,
            0.23,
          ),
        ),
      ),
    );
  }
  const word = makeWord({
    text: "APOGEE",
    y: base + 1.45,
    size: 0.34,
    radius: half + 0.02,
    colour: "#1d2126",
    angle: 180,
  });
  free.add(word);
  // The nose opens like a lid, and shows the ring that docks.
  const cap = groupIn(free);
  cap.position.set(0, hold + 7.12, -1.02);
  const curve = Array.from({ length: 12 }, (_, i): [number, number] => {
    const t = i / 11;
    return [1.05 * Math.sqrt(1 - t ** 1.9), t * 0.88];
  });
  add(cap, paint.white, lathe(curve, 56).translate(0, 0, 1.02));
  add(cap, paint.metal, hoop(1.04, 0.01, 0.025).translate(0, 0, 1.02));
  // A closed floor, so you do not look through the thin cap.
  add(
    cap,
    paint.white,
    new CylinderGeometry(1.03, 1.03, 0.05, 56).translate(0, 0.03, 1.02),
  );
  add(cap, paint.metal, hoop(0.62, 0, 0.03).translate(0, 0, 1.02));
  turns.push([cap, "x", 0, -2.05, 4.4, 8]);
  add(
    stays,
    paint.white,
    tube(below, hold, hold + 0.5, half),
    hoop(half, hold + 0.52, 0.05),
  );
  add(stays, paint.metal, lid(half - 0.04, hold + 0.3));
  return { free, stays, open: opener(turns), middle: hold + 4.4, size: 7.5 };
}

function moonship(kit: Kit, paint: Paints, hold: number, below: number): Payload {
  const [free, stays] = [new Group(), new Group()];
  const turns: Turn[] = [];
  const r = 1.95;
  // The long cone below is four petals. The lander travels inside them.
  for (let i = 0; i < 4; i++) {
    const side = groupIn(stays);
    side.rotation.y = (i * Math.PI) / 2;
    const petal = groupIn(side);
    petal.position.set(0, hold, below);
    const shell = new CylinderGeometry(
      r,
      below,
      8.5,
      20,
      1,
      true,
      -Math.PI / 4 + 0.004,
      Math.PI / 2 - 0.008,
    );
    add(petal, paint.white, shell.translate(0, 4.25, -below));
    turns.push([petal, "x", 0, 0.95, 2, 5.4]);
  }
  const lander = new Lander(kit);
  lander.unfold(0, 0);
  lander.group.position.y = hold + 0.4;
  lander.group.scale.setScalar(0.86);
  stays.add(lander.group);

  const low = hold + 8.5;
  add(
    free,
    paint.silver,
    tube(r, low, low + 6.9),
    lid(r - 0.02, low + 0.03),
    lid(r, low + 6.9),
  );
  add(
    free,
    paint.metal,
    ...[0.04, 1.7, 5.2, 6.88].map((y) => hoop(r + 0.005, low + y, 0.022)),
  );
  add(free, paint.metal, bell(2.5, 2.7, low - 2.7, 0.24));
  add(free, paint.black, tube(0.5, low - 0.35, low));
  // White radiators, and four groups of four small engines.
  add(
    free,
    paint.white,
    ...[0, 1, 2, 3, 4, 5].map((i) =>
      new CylinderGeometry(
        r + 0.012,
        r + 0.012,
        1.2,
        16,
        1,
        true,
        (i * Math.PI) / 3 + 0.1,
        0.78,
      ).translate(0, low + 6, 0),
    ),
    ...[0.4, Math.PI + 0.4].map((from) =>
      new CylinderGeometry(r + 0.012, r + 0.012, 2.9, 20, 1, true, from, 1.5).translate(
        0,
        low + 2.2,
        0,
      ),
    ),
  );
  for (let i = 0; i < 4; i++) {
    const quad = groupIn(free);
    quad.rotation.y = 0.4 + (i * Math.PI) / 2;
    add(
      quad,
      paint.white,
      new BoxGeometry(0.55, 0.75, 0.08).translate(0, low + 4.4, r + 0.02),
    );
    add(
      quad,
      paint.metal,
      ...[0, 1, 2, 3].map((k) =>
        nozzle(0.24)
          .translate(0, -0.12, 0)
          .rotateZ((k * Math.PI) / 2)
          .translate(0, low + 4.4, r + 0.2),
      ),
    );
  }
  const cabin: [number, number][] = [
    [r, 6.92],
    [r + 0.03, 7.15],
    [r - 0.06, 7.4],
    [0.62, 10.1],
    [0.4, 10.2],
  ];
  add(
    free,
    paint.silver,
    lathe(
      cabin.map(([a, h]) => [a, low + h]),
      72,
    ),
  );
  add(
    free,
    paint.metal,
    tube(0.4, low + 10.2, low + 10.5),
    lid(0.38, low + 10.46),
    hoop(1.25, low + 8.7, 0.012),
  );
  const slope = Math.atan2(1.89 - 0.62, 10.1 - 7.4);
  const wall = (part: BufferGeometry, angle: number, h: number) =>
    part
      .rotateX(-slope)
      .translate(0, low + h, mix(1.89, 0.62, (h - 7.4) / 2.7))
      .rotateY(angle);
  add(
    free,
    glass(),
    ...[-0.5, 0.5].map((angle) => wall(new BoxGeometry(0.3, 0.34, 0.05), angle, 9)),
    ...[-1.15, 1.15].map((angle) =>
      wall(new CylinderGeometry(0.16, 0.16, 0.05, 28).rotateX(Math.PI / 2), angle, 8.5),
    ),
    wall(new CylinderGeometry(0.13, 0.13, 0.05, 28).rotateX(Math.PI / 2), 0, 8.4),
  );
  add(
    free,
    paint.metal,
    wall(
      hoop(0.42, 0, 0.016)
        .scale(1.1, 1, 0.9)
        .rotateX(Math.PI / 2),
      0,
      8.4,
    ),
  );
  // Four dishes on one arm look back at Earth.
  const arm = groupIn(free);
  arm.position.set(0, low + 0.25, -r);
  add(arm, paint.metal, bar([0, 0, 0], [0, -1.5, 0], 0.045));
  for (const [x, z] of [
    [-0.45, -0.45],
    [0.45, -0.45],
    [-0.45, 0.45],
    [0.45, 0.45],
  ]) {
    const one = dish(paint, 0.42);
    one.position.set(x, -1.6, z);
    one.rotation.x = Math.PI;
    arm.add(one);
  }
  turns.push([arm, "x", 0, 1.75, 5, 7.6]);
  return { free, stays, open: opener(turns), middle: low - 1.5, size: 19 };
}

function opener(turns: readonly Turn[]) {
  const open = (seconds: number) => {
    for (const [thing, axis, closed, wide, from, to] of turns) {
      thing.rotation[axis] = mix(closed, wide, during(seconds, from, to));
    }
  };
  open(0);
  return open;
}

/** The cargo of a design, standing on `hold`. `below` is the radius of the stage under it. */
export function makePayload(
  kit: Kit,
  design: Design,
  hold: number,
  below: number,
): Payload {
  const paint = paints(kit);
  const makers: Record<CargoId, () => Payload> = {
    cubes: () => cubes(paint, hold),
    satellite: () => satellite(paint, hold),
    telescope: () => telescope(paint, hold),
    capsule: () => capsule(paint, hold, below),
    moonship: () => moonship(kit, paint, hold, below),
  };
  return makers[design.cargo]();
}
