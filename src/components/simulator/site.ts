import {
  BoxGeometry,
  type BufferGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  DoubleSide,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  Quaternion,
  RepeatWrapping,
  SphereGeometry,
  SRGBColorSpace,
  Vector3,
} from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { bar, merge, type Point } from "../stage/kit";
import { paintTexture, series } from "../three/studio";
import { Buildings } from "./buildings";
import {
  type Coat,
  makeTanker,
  makeVehicle,
  type Shapes,
  type VehicleId,
} from "./vehicles";

/** A rectangle on the ground: its middle, its size and its turn. */
type Field = [x: number, z: number, wide: number, deep: number, turn?: number];

const up = new Vector3(0, 1, 0);
const box = (w: number, h: number, d: number, x: number, y: number, z: number) =>
  new BoxGeometry(w, h, d).translate(x, y, z);

/** Where the great hall stands, seen from the pad. The real one lies further to the west. */
const HALL = { x: 470, z: -2_280, turn: 0.62 };

/**
 * One wall of the hall where rockets are put together, after the Vehicle Assembly Building of
 * NASA: 160 m high, with doors of 139 m, a flag of 64 by 33.5 m and a round blue badge.
 */
function hallWall(kind: "doors" | "flag", wide: number) {
  const high = 160;
  return paintTexture(1024, 1024, (c, w, h) => {
    const next = series(kind === "doors" ? 3 : 8);
    const m = h / high;
    const across = w / wide;
    const fill = (x: number, y: number, a: number, b: number, colour: string) => {
      c.fillStyle = colour;
      c.fillRect(x * across, h - (y + b) * m, a * across, b * m);
    };
    fill(0, 0, wide, high, "#e3e4e1");
    // Panels, each a little different.
    for (let x = 0; x < wide; x += 6) {
      for (let y = 0; y < high; y += 10) {
        fill(
          x,
          y,
          5.8,
          9.8,
          `rgb(${next() < 0.5 ? "20 30 40" : "255 255 255"} / ${(next() * 0.07).toFixed(3)})`,
        );
      }
    }
    const grey = "#8f979c";
    const deep = "#4d555c";
    fill(0, high - 5, wide, 5, grey);
    if (kind === "doors") {
      for (const x of [wide * 0.27, wide * 0.73]) {
        fill(x - 15, 0, 30, 146, grey);
        // Wide doors below, and seven leaves above that slide up.
        fill(x - 23, 0, 46, 34, "#79828a");
        fill(x - 11, 34, 22, 105, deep);
        for (let i = 0; i <= 7; i++) fill(x - 11, 34 + i * 15, 22, 0.8, "#9aa3a9");
        for (let i = 0; i < 5; i++) fill(x - 22 + i * 9, 0, 0.5, 34, deep);
      }
      fill(wide * 0.5 - 3, 0, 6, high, "#c3c8ca");
      fill(0, 0, 7, high, grey);
      fill(wide - 7, 0, 7, high, grey);
    } else {
      fill(0, 0, 10, high, grey);
      fill(wide - 10, 0, 10, high, grey);
      fill(wide * 0.5 - 7, 0, 14, high, "#a3abaf");
      // The flag hangs with its stripes upright.
      const [fx, fy, fw, fh] = [wide * 0.14, 78, 33.5, 64];
      for (let i = 0; i < 13; i++) {
        fill(fx + (i * fw) / 13, fy, fw / 13 + 0.05, fh, i % 2 ? "#f2f2ef" : "#a8293a");
      }
      fill(fx, fy + fh * 0.6, (fw * 7) / 13, fh * 0.4, "#2b3a6b");
      c.fillStyle = "#f2f2ef";
      for (let i = 0; i < 50; i++) {
        c.fillRect(
          (fx + 1.6 + (i % 5) * 3.4) * across,
          h - (fy + fh * 0.62 + Math.floor(i / 5) * 2.4) * m,
          3,
          3,
        );
      }
      const [bx, by, r] = [wide * 0.75, 112, 18];
      c.fillStyle = "#24458c";
      c.beginPath();
      c.ellipse(bx * across, h - by * m, r * across, r * m, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = "#f4f5f4";
      c.font = `800 ${11 * m}px Archivo, Arial, sans-serif`;
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.save();
      c.translate(bx * across, h - by * m);
      c.scale(across / m, 1);
      c.fillText("NASA", 0, 0);
      c.restore();
    }
  });
}

/** The great hall and the building from which launches are led, far behind the pad. */
function makeHall() {
  const hall = new Group();
  const wall = (kind: "doors" | "flag", wide: number) =>
    new MeshStandardMaterial({ map: hallWall(kind, wide), roughness: 0.8 });
  const grey = new MeshStandardMaterial({ color: "#a9afb2", roughness: 0.9 });
  const white = new MeshStandardMaterial({ color: "#dfe1df", roughness: 0.8 });
  const glass = new MeshStandardMaterial({ color: "#1d2a35", roughness: 0.2 });
  const [wide, deep] = [158, 135];
  const sides = [
    [wall("doors", deep), Math.PI / 2, wide / 2, deep],
    [wall("doors", deep), -Math.PI / 2, wide / 2, deep],
    [wall("flag", wide), 0, deep / 2, wide],
    [wall("flag", wide), Math.PI, deep / 2, wide],
  ] as const;
  for (const [paint, turn, out, size] of sides) {
    const face = new Mesh(
      new PlaneGeometry(size, 160).translate(0, 80, out).rotateY(turn),
      paint,
    );
    hall.add(face);
  }
  const roof = [
    box(wide - 1, 1, deep - 1, 0, 160, 0),
    box(30, 5, 20, -30, 162.5, 10),
    box(18, 4, 18, 35, 162, -20),
    // The low part of the building, where stages are checked.
    box(134, 64, 84, 0, 32, deep / 2 + 42),
  ];
  hall.add(new Mesh(merge(roof), grey));
  const front = [
    ...[-52, -26, 0, 26, 52].map((x) => box(14, 52, 0.6, x, 26, deep / 2 + 84.4)),
    // Launch control: four floors with large slanted windows that look at the pads.
    box(115, 20, 55, 150, 10, 60),
    box(122, 2, 60, 150, 21, 60),
  ];
  hall.add(new Mesh(merge(front), white));
  hall.add(
    new Mesh(
      merge([
        box(112, 7, 1, 150, 14, 88),
        box(1, 7, 50, 208, 14, 60),
        box(1, 7, 50, 92, 14, 60),
      ]),
      glass,
    ),
  );
  // What sticks out: frames around the tall doors, posts, ledges, and machines on the roof.
  const steel = new MeshStandardMaterial({ color: "#7f888e", roughness: 0.7 });
  const pale = new MeshStandardMaterial({ color: "#c9cdce", roughness: 0.8 });
  const [frames, leaves]: BufferGeometry[][] = [[], []];
  for (const side of [-1, 1]) {
    const out = side * (wide / 2 + 1.2);
    for (const middle of [-0.23, 0.23]) {
      const z = middle * deep;
      for (const at of [-14, 14]) frames.push(box(4.4, 148, 4, out, 74, z + at));
      for (const at of [-24.5, 24.5]) frames.push(box(3, 37, 3, out, 18.5, z + at));
      frames.push(box(4.4, 5, 32, out, 148, z), box(3, 3, 46, out, 36, z));
      for (let i = 0; i < 7; i++) {
        // Each leaf of the door hangs a little further in than the one below it.
        const deepIn = side * (wide / 2 + 1.5 - i * 0.2);
        leaves.push(box(0.6, 14.2, 23.6, deepIn, 41.5 + i * 15, z));
        frames.push(box(1, 0.8, 24, deepIn + side * 0.4, 34.4 + i * 15, z));
      }
      for (let i = 0; i < 4; i++) {
        leaves.push(box(0.8, 33, 11, out - side * (i % 2) * 0.6, 17, z - 17 + i * 11.3));
      }
    }
    for (const x of [-1, 1]) {
      frames.push(box(5, 161, 5, x * (wide / 2 - 1), 80.5, side * (deep / 2 - 1)));
    }
    frames.push(
      box(wide + 3, 3.4, 3, 0, 160.5, side * (deep / 2)),
      box(3, 3.4, deep + 3, side * (wide / 2), 160.5, 0),
      box(15, 158, 2, 0, 79, side * (deep / 2 + 0.4)),
    );
    for (let i = 0; i < 5; i++) {
      leaves.push(box(2.4, 156, 2.6, -6 + i * 3, 78, side * (deep / 2 + 1)));
    }
  }
  for (let i = 0; i < 14; i++) {
    const [x, z] = [-60 + (i % 7) * 20, i < 7 ? -45 : 42];
    frames.push(box(9, 4, 7, x, 162.5, z), box(1.4, 9, 1.4, x + 6, 164, z));
  }
  // The low part has a roof in steps, posts between its doors, and its own machines.
  const front2 = deep / 2 + 84;
  for (let i = 0; i <= 5; i++) {
    frames.push(box(4, 64, 3, -65 + i * 26, 32, front2 + 1));
    for (const x of [-1, 1]) {
      frames.push(box(2.4, 64, 2.4, x * 67.4, 32, deep / 2 + 6 + i * 15));
    }
  }
  frames.push(box(136, 2.4, 86, 0, 64.6, deep / 2 + 42));
  for (let i = 0; i < 12; i++) {
    leaves.push(
      box(12, 5, 8, -50 + (i % 6) * 20, 68, deep / 2 + (i < 6 ? 24 : 60)),
      box(12.4, 1, 0.8, -52 + (i % 5) * 26, 8 + Math.floor(i / 5) * 14, front2 + 0.9),
    );
  }
  // Launch control: posts and slanted fins between the large windows, and masts.
  for (let i = 0; i <= 16; i++) {
    const x = 94 + i * 7;
    frames.push(
      new BoxGeometry(0.9, 8.4, 2.6).rotateX(-0.28).translate(x, 14, 88.6),
      box(1.2, 10, 1.2, x, 5, 88.2),
    );
  }
  frames.push(box(118, 1.2, 4, 150, 10, 88.6), box(40, 5, 24, 140, 24.5, 55));
  for (const x of [125, 162, 185]) {
    frames.push(bar([x, 22, 50], [x, 48, 50], 0.5, 0.2, 6));
    leaves.push(new SphereGeometry(3.4, 18, 10).translate(x + 9, 26, 44));
  }
  hall.add(new Mesh(merge(frames), steel), new Mesh(merge(leaves), pale));
  hall.position.set(HALL.x, 0, HALL.z);
  hall.rotation.y = HALL.turn;
  return hall;
}

/** Asphalt with worn lines: a road along x, or a car park. */
function asphalt(kind: "road" | "lot" | "gravel") {
  const next = series(61);
  const texture = paintTexture(512, 512, (c, w, h) => {
    c.fillStyle = kind === "gravel" ? "#a79c86" : "#4b4c4d";
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 24_000; i++) {
      c.fillStyle = `rgb(${next() < 0.5 ? "20 20 20" : "222 216 204"} / ${(next() * 0.2).toFixed(3)})`;
      c.fillRect(next() * w, next() * h, 1 + next() * 2, 1 + next() * 2);
    }
    if (kind === "road") {
      c.fillStyle = "rgb(226 226 220 / 0.8)";
      c.fillRect(0, 22, w, 8);
      c.fillRect(0, h - 30, w, 8);
      c.fillStyle = "rgb(214 170 60 / 0.9)";
      c.fillRect(0, h / 2 - 5, w * 0.45, 10);
    }
  });
  texture.wrapS = texture.wrapT = RepeatWrapping;
  return texture;
}

/** A palm as they stand along the coast of Florida: a thin trunk and a crown of leaves. */
function palmShapes() {
  const trunk = [0, 1, 2, 3].map((i) => {
    const at = (n: number): Point => [n * n * 0.05, n * 2, 0];
    return bar(at(i), at(i + 1), 0.2 - i * 0.02, 0.18 - i * 0.02, 7);
  });
  const crown = new Vector3(0.8, 8, 0);
  const leaves: BufferGeometry[] = [];
  const next = series(17);
  for (let i = 0; i < 22; i++) {
    const long = 2.1 + next() * 0.8;
    const leaf = new PlaneGeometry(0.62, long, 2, 5).translate(0, long / 2, 0);
    const at = leaf.getAttribute("position");
    for (let n = 0; n < at.count; n++) {
      const [x, y] = [at.getX(n), at.getY(n) / long];
      const slim = Math.sin(Math.PI * Math.min(1, y * 0.92 + 0.08)) ** 0.7;
      at.setXYZ(n, x * slim, y * long, -1.5 * y * y - Math.abs(x) * 0.45);
    }
    leaf.computeVertexNormals();
    leaves.push(
      leaf
        .rotateX(1.35 - next() * 1.5)
        .rotateY(i * 2.4)
        .translate(crown.x, crown.y, crown.z),
    );
  }
  leaves.push(new SphereGeometry(0.42, 8, 6).translate(crown.x, crown.y - 0.1, 0));
  return { trunk: merge(trunk), leaves: merge(leaves) };
}

/** A leafy ball with an uneven skin, for bushes and trees. */
function leafBall(detail: number) {
  const ball = new IcosahedronGeometry(1, detail);
  ball.deleteAttribute("uv");
  ball.deleteAttribute("normal");
  const shape = mergeVertices(ball);
  const at = shape.getAttribute("position");
  for (let i = 0; i < at.count; i++) {
    const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)];
    const lump =
      0.8 +
      0.26 * Math.sin(x * 8.1 + y * 5.3) * Math.cos(z * 7.3 + x * 3.2) +
      0.1 * Math.sin(x * 19 + z * 23 + y * 17);
    at.setXYZ(i, x * lump, y * lump, z * lump);
  }
  shape.computeVertexNormals();
  return shape;
}

/** Many copies of one shape. `place` gives each its spot, turn, size and colour. */
function many(
  shape: BufferGeometry,
  paint: MeshStandardMaterial | MeshBasicMaterial,
  spots: {
    x: number;
    y?: number;
    z: number;
    turn?: number;
    size?: number | [number, number, number];
    colour?: Color;
  }[],
) {
  const mesh = new InstancedMesh(shape, paint, spots.length);
  const [matrix, turn, scale] = [new Matrix4(), new Quaternion(), new Vector3()];
  spots.forEach((spot, i) => {
    const { size = 1 } = spot;
    turn.setFromAxisAngle(up, spot.turn ?? 0);
    if (typeof size === "number") scale.setScalar(size);
    else scale.set(...size);
    mesh.setMatrixAt(
      i,
      matrix.compose(new Vector3(spot.x, spot.y ?? 0, spot.z), turn, scale),
    );
    if (spot.colour) mesh.setColorAt(i, spot.colour);
  });
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Everything around the launch pad: roads, fences, offices, cars, trees and grass. `ax` and
 * `az` are half the size of the concrete, `gate` is where the main road reaches it.
 */
export function makeSite(ax: number, az: number, gate: number, gap: number) {
  const site = new Group();
  const next = series(733);
  const flat = (texture: CanvasTexture | ReturnType<typeof asphalt>) =>
    new MeshStandardMaterial({ map: texture, roughness: 1 });
  const road = flat(asphalt("road"));
  const lot = flat(asphalt("lot"));
  const gravel = flat(asphalt("gravel"));

  const metal = new MeshStandardMaterial({
    color: "#8d9398",
    roughness: 0.5,
    metalness: 0.6,
  });

  const white = new MeshStandardMaterial({ color: "#eceeee", roughness: 0.5 });
  const lamp = new MeshStandardMaterial({ color: "#f4efe2", emissive: "#ffe0a8" });
  const buildings = new Buildings(lamp);

  /** A flat strip on the ground, with its texture repeated every few metres. */
  const strip = (paint: MeshStandardMaterial, field: Field, repeat: number, y = 0.06) => {
    const [x, z, long, wide, turn = 0] = field;
    const shape = new PlaneGeometry(long, wide).rotateX(-Math.PI / 2);
    const uv = shape.getAttribute("uv");
    const isRoad = paint === road;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(
        i,
        (uv.getX(i) * long) / repeat,
        isRoad ? uv.getY(i) : (uv.getY(i) * wide) / repeat,
      );
    }
    const mesh = new Mesh(shape, paint);
    mesh.position.set(x, y, z);
    mesh.rotation.y = turn;
    mesh.receiveShadow = true;
    site.add(mesh);
    return field;
  };
  const xr = -ax - 34;
  // Nothing grows here.
  const taken: Field[] = [
    [0, 0, ax * 2 + 3, az * 2 + 3],
    strip(road, [-ax - 208, gate, 420, 9], 12, 0.07),
    strip(road, [xr, -8, 360, 8, Math.PI / 2], 12, 0.06),
    strip(road, [xr + 45, -az - 53, 90, 8], 12, 0.08),
    strip(lot, [-48, -az - 74, 76, 34], 14),
    strip(lot, [150, -az - 62, 90, 30], 14),
  ];
  // Two lanes of river stones lead to the great hall. Rockets come this way at walking pace.
  const [sx, sz] = [6, -az];
  const long = Math.hypot(HALL.x - sx, HALL.z - sz);
  const turn = Math.atan2(HALL.z - sz, -(HALL.x - sx)) + Math.PI;
  const [mx, mz] = [(HALL.x + sx) / 2, (HALL.z + sz) / 2];
  const side = new Vector3(0, 0, 1).applyAxisAngle(up, turn);
  for (const out of [-13.5, 13.5]) {
    strip(gravel, [mx + side.x * out, mz + side.z * out, long, 12, turn], 16, 0.05);
  }
  taken.push([mx, mz, long, 42, turn]);

  const isFree = (x: number, z: number, room = 0) =>
    taken.every(([cx, cz, w, d, angle = 0]) => {
      const [dx, dz] = [x - cx, z - cz];
      const [c, s] = [Math.cos(angle), Math.sin(angle)];
      return (
        Math.abs(dx * c - dz * s) > w / 2 + room ||
        Math.abs(dx * s + dz * c) > d / 2 + room
      );
    }) && !(Math.abs(x) < gap + 6 && Math.abs(z) < az + 50);

  // Offices and halls.
  const office = (...at: Parameters<Buildings["office"]>) => {
    buildings.office(...at);
    taken.push([at[0], at[1], at[2] + 14, at[4] + 14]);
  };
  const shed = (...at: Parameters<Buildings["shed"]>) => {
    buildings.shed(...at);
    taken.push([at[0], at[1], at[2] + 10, at[4] + 9]);
  };
  office(-48, -az - 103, 70, 12, 17);
  office(xr - 26, -72, 17, 9, 34);
  shed(158, -az - 98, 84, 17, 34);
  shed(-ax - 128, gate + 58, 78, 19, 38);
  shed(66, -az - 128, 30, 8, 16);
  shed(xr - 30, -140, 26, 7, 16);
  site.add(makeHall());

  // Dishes that follow the rocket.
  for (const [x, z, size] of [
    [96, -az - 34, 4.6],
    [112, -az - 38, 3.2],
  ]) {
    const dish = new SphereGeometry(size, 32, 12, 0, Math.PI * 2, 0, 0.82)
      .translate(0, -size * 0.75, 0)
      .rotateX(Math.PI)
      .rotateX(0.75)
      .rotateY(-0.7)
      .translate(x, size * 1.35, z);
    const plate = new Mesh(
      dish,
      new MeshStandardMaterial({ color: "#eef0f0", roughness: 0.5, side: DoubleSide }),
    );
    const foot = bar([x, 0, z], [x, size * 1.15, z], size * 0.16, size * 0.1);
    plate.castShadow = true;
    site.add(plate, new Mesh(foot, metal));
    taken.push([x, z, size * 2, size * 2]);
  }

  // A fence of wire around the site, with openings for the roads.
  const wire = paintTexture(128, 128, (c, w, h) => {
    c.clearRect(0, 0, w, h);
    c.strokeStyle = "#c3c9cb";
    c.lineWidth = 5;
    for (const at of [-64, 0, 64, 128]) {
      c.beginPath();
      c.moveTo(at, 0);
      c.lineTo(at + 128, 128);
      c.moveTo(at + 128, 0);
      c.lineTo(at, 128);
      c.stroke();
    }
  });
  wire.wrapS = wire.wrapT = RepeatWrapping;
  const mesh = new MeshStandardMaterial({
    map: wire,
    transparent: true,
    opacity: 0.8,
    side: DoubleSide,
    roughness: 0.5,
    metalness: 0.4,
    depthWrite: false,
  });
  const [left, right, back, front] = [-ax - 18, ax + 26, -az - 26, az + 26];
  const runs: [number, number, number, number][] = [
    [left, back, -24, back],
    [38, back, right, back],
    [right, back, right, front],
    [right, front, left, front],
    [left, front, left, gate + 8],
    [left, gate - 8, left, back],
  ];
  const posts: { x: number; z: number }[] = [];
  const lines: BufferGeometry[] = [];
  const nets: BufferGeometry[] = [];
  for (const [x1, z1, x2, z2] of runs) {
    const far = Math.hypot(x2 - x1, z2 - z1);
    const net = new PlaneGeometry(far, 2.4);
    const uv = net.getAttribute("uv");
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, uv.getX(i) * far * 1.6, uv.getY(i) * 3.8);
    }
    nets.push(
      net
        .rotateY(-Math.atan2(z2 - z1, x2 - x1))
        .translate((x1 + x2) / 2, 1.2, (z1 + z2) / 2),
    );
    for (const y of [0.1, 2.4, 2.6, 2.8]) {
      lines.push(bar([x1, y, z1], [x2, y, z2], 0.025, 0.025, 4));
    }
    const count = Math.round(far / 3);
    for (let i = 0; i <= count; i++) {
      posts.push({ x: x1 + ((x2 - x1) * i) / count, z: z1 + ((z2 - z1) * i) / count });
    }
  }
  site.add(new Mesh(merge(nets), mesh), new Mesh(merge(lines), metal));
  site.add(
    many(new CylinderGeometry(0.05, 0.05, 2.9, 6).translate(0, 1.45, 0), metal, posts),
  );
  // The guard house with a barrier at the gate.
  const gx = left - 5;
  buildings.guard(gx, gate - 8.5);
  site.add(buildings.finish());

  // Lamps along the roads, and three flags in front of the offices.
  const poles: { x: number; z: number; turn: number }[] = [];
  for (let i = 0; i < 9; i++) {
    poles.push({ x: -ax - 30 - i * 40, z: gate + 6.5, turn: Math.PI / 2 });
    if (i < 8) poles.push({ x: xr - 5.6, z: -170 + i * 44, turn: 0 });
  }
  for (const x of [-78, -48, -18]) poles.push({ x, z: -az - 74, turn: Math.PI / 2 });
  site.add(
    many(
      merge([
        new CylinderGeometry(0.07, 0.13, 8, 8).translate(0, 4, 0),
        box(2, 0.1, 0.1, 0.9, 8, 0),
      ]),
      metal,
      poles,
    ),
    many(box(0.9, 0.12, 0.3, 1.7, 7.92, 0), lamp, poles),
  );
  for (const [i, colour] of ["#2f4f96", "#b03040", "#e9ebea"].entries()) {
    const x = -20 + i * 4;
    const z = -az - 90;
    const cloth = new PlaneGeometry(3, 1.8, 10, 1).translate(1.5, 0, 0);
    const at = cloth.getAttribute("position");
    for (let n = 0; n < at.count; n++) {
      at.setZ(n, Math.sin(at.getX(n) * 2.6 + i) * 0.16 * at.getX(n));
    }
    cloth.computeVertexNormals();
    const flag = new Mesh(
      cloth.translate(x, 11, z),
      new MeshStandardMaterial({ color: colour, side: DoubleSide, roughness: 0.9 }),
    );
    site.add(flag, new Mesh(bar([x, 0, z], [x, 12.2, z], 0.09, 0.05), white));
  }

  // Cars in their places, and a few on the way.
  const tints = [
    "#e8eaea",
    "#c5c9cb",
    "#24272b",
    "#8c2a2a",
    "#2d4a6b",
    "#6d7376",
    "#d9d3c4",
    "#3e5a48",
  ];
  const cars: Record<VehicleId, { x: number; z: number; turn: number; colour: Color }[]> =
    {
      saloon: [],
      suv: [],
      pickup: [],
      van: [],
    };
  const lineShapes: BufferGeometry[] = [];
  const rows = (x0: number, x1: number, zs: number[], full: number) => {
    for (const z of zs) {
      for (let x = x0; x <= x1; x += 2.9) {
        lineShapes.push(box(0.12, 0.02, 5, x - 1.45, 0.08, z));
        if (next() > full) continue;
        const kind = next();
        cars[
          kind < 0.42 ? "saloon" : kind < 0.7 ? "suv" : kind < 0.9 ? "pickup" : "van"
        ].push({
          x: x + (next() - 0.5) * 0.3,
          z: z + (next() - 0.5) * 0.5,
          turn: Math.PI / 2 + (next() < 0.5 ? Math.PI : 0) + (next() - 0.5) * 0.04,
          colour: new Color(tints[Math.floor(next() * tints.length)]),
        });
      }
    }
  };
  rows(-83, -13, [-az - 62, -az - 73, -az - 86], 0.72);
  rows(110, 192, [-az - 53, -az - 71], 0.55);
  const drive = (x: number, z: number, turn: number, kind: keyof typeof cars) =>
    cars[kind].push({
      x,
      z,
      turn,
      colour: new Color(kind === "van" ? "#eceeee" : "#c5c9cb"),
    });
  drive(-ax - 70, gate - 2.2, 0, "van");
  drive(-ax - 120, gate + 2.2, Math.PI, "saloon");
  drive(-ax + 12, gate - 3, 0.05, "pickup");
  drive(-ax + 21, gate - 3.4, -0.04, "van");
  drive(ax - 16, az * 0.42, 2.2, "pickup");
  drive(ax - 24, az * 0.5, 2.5, "van");
  const coats: Record<Coat, MeshStandardMaterial> = {
    paint: new MeshStandardMaterial({ roughness: 0.28, metalness: 0.25 }),
    glass: new MeshStandardMaterial({ color: "#14181d", roughness: 0.1 }),
    black: new MeshStandardMaterial({ color: "#1b1d20", roughness: 0.75 }),
    metal: new MeshStandardMaterial({
      color: "#b9bfc4",
      roughness: 0.32,
      metalness: 0.85,
    }),
    light: new MeshStandardMaterial({ color: "#eef2f4", roughness: 0.2 }),
    tail: new MeshStandardMaterial({ color: "#a01818", roughness: 0.3 }),
  };
  const park = (
    shapes: Shapes,
    spots: { x: number; z: number; turn: number; colour: Color }[],
  ) => {
    const lifted = spots.map((spot) => ({
      ...spot,
      y: Math.abs(spot.x) < ax && Math.abs(spot.z) < az ? 0.42 : 0.07,
    }));
    for (const coat of Object.keys(coats) as Coat[]) {
      const copies = many(
        shapes[coat],
        coats[coat],
        lifted.map((spot) => (coat === "paint" ? spot : { ...spot, colour: undefined })),
      );
      copies.castShadow = coat === "paint" || coat === "glass";
      site.add(copies);
    }
  };
  for (const kind of Object.keys(cars) as VehicleId[])
    park(makeVehicle(kind), cars[kind]);
  site.add(new Mesh(merge(lineShapes), new MeshBasicMaterial({ color: "#c9c9c2" })));
  // A tanker that brought cold fuel.
  park(makeTanker(), [
    { x: ax * 0.32, z: az - 9, turn: 0, colour: new Color("#eceeee") },
  ]);

  // Palms along the road and between the offices, and broad trees further away.
  const palms: { x: number; z: number; turn: number; size: number }[] = [];
  const palm = (x: number, z: number) => {
    palms.push({ x, z, turn: next() * 6, size: 0.75 + next() * 0.5 });
  };
  for (let i = 0; i < 12; i++) {
    palm(-90 + i * 7.6 + next() * 2, -az - 93.5);
    if (i > 1) palm(-ax - 24 - i * 17, gate + 9 + next() * 2);
    palm(xr + 7 + next() * 2, -168 + i * 10);
  }
  for (let i = 0; i < 400 && palms.length < 86; i++) {
    const [x, z] = [(next() - 0.5) * 760, -az - 60 - next() * 420];
    if (isFree(x, z, 5)) palm(x, z);
  }
  const { trunk, leaves } = palmShapes();
  const bark = new MeshStandardMaterial({ color: "#6f6250", roughness: 1 });
  const leafy = new MeshStandardMaterial({
    color: "#45602b",
    roughness: 0.85,
    side: DoubleSide,
  });
  const crowns = many(leaves, leafy, palms);
  crowns.castShadow = true;
  site.add(many(trunk, bark, palms), crowns);

  const green = new MeshStandardMaterial({ color: "#ffffff", roughness: 1 });
  const colour = () =>
    new Color().setHSL(0.21 + next() * 0.07, 0.26 + next() * 0.16, 0.08 + next() * 0.07);
  const bushes: Parameters<typeof many>[2] = [];
  for (let tries = 0; bushes.length < 2_300 && tries < 4_000; tries++) {
    const angle = next() * Math.PI * 2;
    const far = Math.max(ax, az) + 34 + next() ** 1.5 * 520;
    const [x, z] = [Math.cos(angle) * far, Math.sin(angle) * far];
    if (!isFree(x, z, 9)) continue;
    const group = 4 + Math.floor(next() * 12);
    const isWood = next() < 0.3 && far > 150;
    for (let i = 0; i < group; i++) {
      const tall = isWood ? 1.6 + next() * 2.6 : 0.35 + next() ** 2.4 * 1.5;
      bushes.push({
        x: x + (next() - 0.5) * (isWood ? 24 : 11),
        y: tall * (isWood ? 0.75 : 0.12),
        z: z + (next() - 0.5) * (isWood ? 24 : 11),
        turn: next() * 6,
        size: [tall * (0.9 + next() * 0.8), tall, tall * (0.9 + next() * 0.8)],
        colour: colour(),
      });
    }
  }
  site.add(many(leafBall(2), green, bushes));

  // Tufts of grass, thick near the concrete and thinner further away.
  const blades = paintTexture(256, 128, (c, w, h) => {
    c.fillStyle = "rgb(150 160 98 / 0.02)";
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) {
      const x = 14 + next() * (w - 28);
      const tall = h * (0.35 + next() * 0.62);
      const light = 120 + next() * 100;
      c.fillStyle = `rgb(${light * 0.95} ${light} ${light * 0.62})`;
      c.beginPath();
      c.moveTo(x - 2.4, h);
      c.quadraticCurveTo(x, h - tall * 0.6, x + (next() - 0.5) * 30, h - tall);
      c.quadraticCurveTo(x + 3, h - tall * 0.5, x + 2.4, h);
      c.fill();
    }
  });
  blades.colorSpace = SRGBColorSpace;
  // Both sides are drawn as fronts, because the back of a sheet would be lit from below.
  const tuft = [0, 1.05, 2.1, 3.14, 4.19, 5.24].map((angle) => {
    const sheet = new PlaneGeometry(1.7, 0.62).translate(0, 0.29, 0).rotateY(angle);
    // Lit from above like the ground, so that no blade looks black.
    const out = sheet.getAttribute("normal");
    for (let i = 0; i < out.count; i++) out.setXYZ(i, 0, 1, 0);
    return sheet;
  });
  const grass: Parameters<typeof many>[2] = [];
  for (let tries = 0; grass.length < 15_000 && tries < 40_000; tries++) {
    const out = 1 + next() ** 2.2 * 150;
    const along = next() * 2 - 1;
    const edge = Math.floor(next() * 4);
    const [x, z] =
      edge < 2
        ? [(edge ? 1 : -1) * (ax + out), along * (az + out)]
        : [along * (ax + out), (edge === 2 ? 1 : -1) * (az + out)];
    if (!isFree(x, z)) continue;
    const size = 0.55 + next() * 0.75;
    grass.push({
      x,
      z,
      turn: next() * 3,
      size: [size, size * (0.6 + next() * 0.8), size],
      colour: new Color().setHSL(0.17 + next() * 0.08, 0.34, 0.24 + next() * 0.14),
    });
  }
  site.add(
    many(
      merge(tuft),
      new MeshStandardMaterial({
        map: blades,
        alphaTest: 0.35,
        roughness: 1,
      }),
      grass,
    ),
  );
  return { site, lamp, glass: buildings.glass };
}
