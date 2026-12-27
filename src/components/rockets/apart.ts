import {
  Box3,
  BoxGeometry,
  BufferGeometry,
  CylinderGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  LatheGeometry,
  Mesh,
  MeshStandardMaterial,
  SphereGeometry,
  type Texture,
  Vector2,
  Vector3,
} from "three";
import { drawings } from "@/lib/rocket-drawings";
import { coreOf, type Piece } from "@/lib/rocket-pieces";
import { ringOf } from "./rocket-model";

export interface Loose {
  piece: number;
  /** Turns around its own middle, which stands at x = 0. */
  group: Group;
  /** Where it was in the rocket: beside the middle, and how high its bottom was. */
  x: number;
  y: number;
  width: number;
  height: number;
  /** The two halves of a nose cone, which move away from each other. */
  halves?: [Group, Group];
}

type Corner = number[];

/** Keeps the part of a mesh on one side of a flat cut: `sign` × coordinate ≥ `sign` × `at`. */
export function slice(geometry: BufferGeometry, axis: 0 | 1, at: number, sign: 1 | -1) {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  const names = Object.keys(flat.attributes);
  const sizes = names.map((name) => flat.getAttribute(name).itemSize);
  const spot = names.indexOf("position");
  const start = sizes.slice(0, spot).reduce((sum, size) => sum + size, 0) + axis;
  const out: number[][] = names.map(() => []);
  const push = (corner: Corner) => {
    let from = 0;
    sizes.forEach((size, i) => {
      for (let n = 0; n < size; n++) out[i].push(corner[from + n]);
      from += size;
    });
  };
  const read = (i: number): Corner =>
    names.flatMap((name, n) =>
      Array.from({ length: sizes[n] }, (_, k) =>
        flat.getAttribute(name).getComponent(i, k),
      ),
    );
  const count = flat.getAttribute("position").count;
  for (let i = 0; i < count; i += 3) {
    const corners = [read(i), read(i + 1), read(i + 2)];
    const far = corners.map((corner) => (corner[start] - at) * sign);
    if (far.every((value) => value >= 0)) {
      corners.forEach(push);
      continue;
    }
    if (far.every((value) => value <= 0)) continue;
    const kept: Corner[] = [];
    corners.forEach((corner, n) => {
      const next = (n + 1) % 3;
      if (far[n] >= 0) kept.push(corner);
      if (far[n] >= 0 === far[next] >= 0) return;
      const share = far[n] / (far[n] - far[next]);
      kept.push(corner.map((value, k) => value + (corners[next][k] - value) * share));
    });
    for (let n = 2; n < kept.length; n++) [kept[0], kept[n - 1], kept[n]].forEach(push);
  }
  if (!out[spot].length) return;
  const cut = new BufferGeometry();
  names.forEach((name, i) =>
    cut.setAttribute(name, new Float32BufferAttribute(out[i], sizes[i])),
  );
  return cut;
}

/** Cuts a whole rocket into its pieces, with engines and tank ends where you look inside. */
export function takeApart(
  rocket: Group,
  id: string,
  pieces: readonly Piece[],
  foil: Texture,
): Loose[] {
  const core = coreOf(id);
  const hasSides = pieces.some(({ kind }) => kind === "booster");
  const steel = new MeshStandardMaterial({
    color: "#7c838a",
    metalness: 0.9,
    roughness: 0.34,
    side: DoubleSide,
  });
  const inside = new MeshStandardMaterial({
    color: "#a9adb0",
    metalness: 0.35,
    roughness: 0.6,
    side: DoubleSide,
  });
  const loose = new Map<string, Loose>();
  const box = new Box3();
  const middle = new Vector3();
  rocket.updateMatrixWorld(true);

  const put = (key: string, piece: number, x: number, mesh: Mesh) => {
    let one = loose.get(key);
    if (!one) {
      const { from, to } = pieces[piece];
      one = { piece, group: new Group(), x, y: from, width: 0, height: to - from };
      loose.set(key, one);
    }
    mesh.castShadow = mesh.receiveShadow = true;
    one.group.add(mesh);
  };

  rocket.traverse((thing) => {
    if (!(thing instanceof Mesh)) return;
    const source = (thing.geometry as BufferGeometry)
      .clone()
      .applyMatrix4(thing.matrixWorld);
    const material = thing.material as MeshStandardMaterial;
    box.setFromBufferAttribute(source.getAttribute("position") as Float32BufferAttribute);
    box.getCenter(middle);
    const side = thing.userData.side as number | undefined;
    const isBeside = hasSides && (side !== undefined || Math.abs(middle.x) > core * 1.08);
    pieces.forEach(({ kind, from, to }, i) => {
      if ((kind === "booster") !== isBeside) return;
      if (isBeside) {
        const angle = side ?? (middle.x > 0 ? 0 : 2);
        // Those in front and behind look the same as the two beside it.
        if (angle % 2) return;
        put(`${i}-${angle}`, i, angle ? -1 : 1, new Mesh(source, material));
        return;
      }
      if (box.max.y < from + 0.05 || box.min.y > to - 0.05) {
        // A thin line exactly on the border belongs to what is below it.
        const isLine =
          box.max.y - box.min.y < 0.2 && middle.y > from + 0.05 && middle.y < to + 0.05;
        if (!isLine) return;
      }
      const isLast = i === pieces.length - 1;
      let part: BufferGeometry | undefined = source;
      if (from > 0 && box.min.y < from - 0.1) part = slice(part, 1, from, 1);
      if (part && !isLast && box.max.y > to + 0.1) part = slice(part, 1, to, -1);
      if (part) put(`${i}`, i, 0, new Mesh(part, material));
    });
  });

  const all = [...loose.values()];
  const wide = (height: number, wanted: 1 | -1) => {
    const near = drawings[id].filter(
      ({ x, bottom, top }) =>
        !x &&
        (wanted > 0
          ? bottom <= height && top > height
          : bottom < height && top >= height),
    )[0];
    if (!near) return core;
    const { bottom, top, width, topWidth = width } = near;
    return (width + ((topWidth - width) * (height - bottom)) / (top - bottom)) / 2;
  };
  for (const one of all) {
    const { kind, from, to, engines } = pieces[one.piece];
    const { group } = one;
    if (kind === "booster") {
      box.setFromObject(group);
      box.getCenter(middle);
      for (const child of group.children) child.position.x = -middle.x;
      one.x = middle.x;
      one.width = box.max.x - box.min.x;
      continue;
    }
    // Move it down, so its own bottom is the ground.
    let lift = 0;
    if (from > 0) {
      const radius = wide(from, 1);
      const [count, size] = engines ?? [0, 0];
      const long = size * 1.15;
      if (count) {
        const bells = new Mesh(
          ringOf(
            count === 5 ? 4 : count,
            count > 1 ? Math.min(radius * 0.55, size * 0.95) : 0,
            size,
            long,
          ),
          steel,
        );
        bells.position.y = -long * 0.86;
        group.add(bells);
        if (count === 5) {
          const last = bells.clone();
          last.geometry = ringOf(1, 0, size, long);
          group.add(last);
        }
        lift = long * 0.86;
      }
      const floor = new Mesh(
        end(radius * 0.985, -0.22),
        kind === "ship" ? steel : inside,
      );
      floor.position.y = 0.12;
      group.add(floor);
      group.children.forEach((child) => {
        const isOwn =
          child instanceof Mesh && (child.material === steel || child === floor);
        if (!isOwn) child.position.y -= from;
      });
      one.height = to - from + lift;
      for (const child of group.children) child.position.y += lift;
      one.y = from - lift;
    }
    if (one.piece < pieces.length - 1) {
      const lid = new Mesh(end(wide(to, -1) * 0.985, 0.34), inside);
      // The round end of the tank lies a little deeper, inside the rim.
      lid.position.y = to - from + lift - wide(to, -1) * 0.5;
      group.add(lid);
    }
    one.width = 2 * Math.max(wide(from, 1), wide((from + to) / 2, 1), wide(to, -1));
    if (kind === "fairing") open(one, foil);
  }
  for (const one of all) {
    one.group.traverse((thing) => {
      if (thing instanceof Mesh) thing.castShadow = thing.receiveShadow = true;
    });
  }
  // From the ground up, with the boosters on both sides of the first stage.
  const [left, right] = [-1, 1].map((sign) =>
    all.filter(({ piece, x }) => pieces[piece].kind === "booster" && x * sign > 0),
  );
  const rest = all
    .filter(({ piece }) => pieces[piece].kind !== "booster")
    .toSorted((a, b) => a.piece - b.piece);
  return [...left, rest[0], ...right, ...rest.slice(1)];
}

/** The rounded end of a tank. */
function end(radius: number, bulge: number) {
  const points = Array.from({ length: 13 }, (_, i) => {
    const share = i / 12;
    return new Vector2(radius * share, radius * bulge * Math.sqrt(1 - share * share));
  });
  return new LatheGeometry(points, 48);
}

/** Splits a nose cone in two and puts a simple satellite inside. */
function open(one: Loose, foil: Texture) {
  const halves: [Group, Group] = [new Group(), new Group()];
  for (const child of [...one.group.children]) {
    if (!(child instanceof Mesh)) continue;
    child.updateMatrix();
    const baked = (child.geometry as BufferGeometry).clone().applyMatrix4(child.matrix);
    ([-1, 1] as const).forEach((sign, i) => {
      const half = slice(baked, 0, 0, sign);
      if (half) halves[i].add(new Mesh(half, child.material));
    });
  }
  one.group.clear();
  one.group.add(...halves, cargo(one.width, one.height, foil));
  one.halves = halves;
}

function cargo(width: number, height: number, foil: Texture) {
  const gold = new MeshStandardMaterial({
    color: "#c98f3c",
    metalness: 0.85,
    roughness: 0.34,
    normalMap: foil,
    normalScale: new Vector2(0.9, 0.9),
  });
  const steel = new MeshStandardMaterial({
    color: "#c9ced2",
    metalness: 0.6,
    roughness: 0.4,
    side: DoubleSide,
  });
  const cells = new MeshStandardMaterial({
    color: "#14264d",
    metalness: 0.5,
    roughness: 0.25,
  });
  const satellite = new Group();
  const [wide, tall] = [width * 0.42, Math.min(height * 0.36, width * 0.85)];
  const low = tall * 0.35;
  const put = (geometry: BufferGeometry, material: MeshStandardMaterial) =>
    satellite.add(new Mesh(geometry, material));
  put(
    new CylinderGeometry(wide * 0.42, width * 0.4, low, 40).translate(0, low / 2, 0),
    steel,
  );
  put(new BoxGeometry(wide, tall, wide).translate(0, low + tall / 2, 0), gold);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      put(
        new BoxGeometry(wide * 0.04, tall * 0.9, wide * 0.92).translate(
          side * wide * (0.56 + i * 0.065),
          low + tall / 2,
          0,
        ),
        cells,
      );
    }
  }
  put(
    new SphereGeometry(wide * 0.42, 40, 16, 0, Math.PI * 2, 0, 1.05)
      .rotateX(Math.PI)
      .translate(0, low + tall + wide * 0.46, 0),
    steel,
  );
  put(
    new CylinderGeometry(wide * 0.03, wide * 0.03, wide * 0.5, 8).translate(
      0,
      low + tall + wide * 0.25,
      0,
    ),
    steel,
  );
  return satellite;
}
