import {
  BufferGeometry,
  CatmullRomCurve3,
  CylinderGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  LatheGeometry,
  Mesh,
  MeshStandardMaterial,
  type Object3D,
  Quaternion,
  type Texture,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { makeSkin } from "../rockets/rocket-model";
import { makeFoil } from "../three/studio";

export type Point = readonly [number, number, number];

export const clamp = (value: number, low = 0, high = 1) =>
  Math.min(Math.max(value, low), high);
/** Slow at both ends. */
export const ease = (share: number) => share * share * (3 - 2 * share);
/** How far `p` is between two moments of a step, slow at both ends. */
export const during = (p: number, from: number, to: number) =>
  ease(clamp((p - from) / (to - from)));
export const mix = (from: number, to: number, share: number) =>
  from + (to - from) * share;

interface Finish {
  metal?: number;
  rough?: number;
  /** How deep the dents are. */
  dents?: number;
  /** Without the faint streaks and panels of a painted hull. */
  plain?: boolean;
  glow?: string;
}

/** Paints and shapes that all models share. One unit is one metre. */
export class Kit {
  readonly dents: Texture = makeFoil(128, 60);
  private skin = makeSkin();
  private paints = new Map<string, MeshStandardMaterial>();

  paint(colour: string, finish: Finish = {}) {
    const { metal = 0.05, rough = 0.45, dents = 0.03, plain = false, glow } = finish;
    const name = `${colour}${metal}${rough}${dents}${plain}${glow}`;
    let paint = this.paints.get(name);
    if (!paint) {
      paint = new MeshStandardMaterial({
        color: colour,
        map: plain ? null : this.skin,
        metalness: metal,
        roughness: rough,
        side: DoubleSide,
        normalMap: this.dents,
        normalScale: new Vector2(dents, dents),
        emissive: glow ?? "#000000",
      });
      this.paints.set(name, paint);
    }
    return paint;
  }
}

/** Adds shapes of one material to a group, as one mesh. */
export function add(
  group: Object3D,
  material: MeshStandardMaterial,
  ...parts: BufferGeometry[]
) {
  const mesh = new Mesh(merge(parts), material);
  mesh.castShadow = mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

export function merge(parts: BufferGeometry[]) {
  if (parts.length === 1) return parts[0];
  return mergeGeometries(parts.map((part) => (part.index ? part.toNonIndexed() : part)));
}

/** A round wall between two heights. */
export const tube = (radius: number, from: number, to: number, above = radius) =>
  new CylinderGeometry(above, radius, to - from, 72, 1, true).translate(
    0,
    (from + to) / 2,
    0,
  );

export const lid = (radius: number, y: number, thick = 0.04) =>
  new CylinderGeometry(radius, radius, thick, 64).translate(0, y, 0);

export const hoop = (radius: number, y: number, thick = 0.02) =>
  new TorusGeometry(radius, thick, 6, 72).rotateX(Math.PI / 2).translate(0, y, 0);

/** Turned on a lathe: pairs of a radius and a height. */
export const lathe = (points: readonly (readonly [number, number])[], around = 64) =>
  new LatheGeometry(
    points.map(([r, y]) => new Vector2(r, y)),
    around,
  );

const up = new Vector3(0, 1, 0);

/** A round bar from one point to another. */
export function bar(from: Point, to: Point, thick: number, thickTo = thick, sides = 10) {
  const [a, b] = [new Vector3(...from), new Vector3(...to)];
  const way = b.clone().sub(a);
  return new CylinderGeometry(thickTo, thick, way.length(), sides)
    .applyQuaternion(new Quaternion().setFromUnitVectors(up, way.normalize()))
    .translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
}

/** A bent pipe through a few points. */
export const pipe = (points: readonly Point[], thick: number, sides = 8) =>
  new TubeGeometry(
    new CatmullRomCurve3(points.map((point) => new Vector3(...point))),
    points.length * 8,
    thick,
    sides,
  );

/** An engine bell that opens downwards, from `y` up to `y + long`. */
export function bell(width: number, long: number, y: number, neck = 0.3) {
  const points = Array.from({ length: 14 }, (_, i) => {
    const share = i / 13;
    return new Vector2(
      (width / 2) * (neck + (1 - neck) * (1 - share) ** 0.58),
      y + long * share,
    );
  });
  return new LatheGeometry(points, 40);
}

export interface Section {
  /** Place along the body. */
  at: number;
  width: number;
  top: number;
  bottom: number;
  /** 2 is an oval, higher is more like a box. */
  square?: number;
}

/** A body that changes its shape along the way, such as a helicopter. It lies along x. */
export class Hull {
  constructor(private sections: readonly Section[]) {}

  /** A point on the skin. `turn` runs around the body from 0 (left side) over the top. */
  private at(x: number, turn: number, out: number) {
    const { sections } = this;
    let i = sections.findIndex(({ at }) => at >= x);
    if (i < 0) i = sections.length - 1;
    const [a, b] = [sections[Math.max(i - 1, 0)], sections[i]];
    const share = a === b ? 0 : ease(clamp((x - a.at) / (b.at - a.at)));
    const width = mix(a.width, b.width, share) / 2;
    const top = mix(a.top, b.top, share);
    const bottom = mix(a.bottom, b.bottom, share);
    const power = 2 / mix(a.square ?? 2, b.square ?? 2, share);
    const angle = turn * Math.PI * 2;
    const [c, s] = [Math.cos(angle), Math.sin(angle)];
    const half = (top - bottom) / 2;
    return [
      x,
      (top + bottom) / 2 + Math.sign(s) * Math.abs(s) ** power * (half + out),
      -Math.sign(c) * Math.abs(c) ** power * (width + out),
    ];
  }

  patch(
    [fromX, toX]: readonly [number, number],
    [fromTurn, toTurn]: readonly [number, number] = [0, 1],
    out = 0,
    steps: readonly [number, number] = [60, 40],
  ) {
    const [along, around] = steps;
    const places: number[] = [];
    const uv: number[] = [];
    const index: number[] = [];
    for (let i = 0; i <= along; i++) {
      const x = mix(fromX, toX, i / along);
      for (let k = 0; k <= around; k++) {
        places.push(...this.at(x, mix(fromTurn, toTurn, k / around), out));
        uv.push(i / along, k / around);
        if (i === along || k === around) continue;
        const at = i * (around + 1) + k;
        index.push(at, at + around + 1, at + 1, at + 1, at + around + 1, at + around + 2);
      }
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute(places, 3));
    geometry.setAttribute("uv", new Float32BufferAttribute(uv, 2));
    geometry.setIndex(index);
    geometry.computeVertexNormals();
    return geometry;
  }
}

/** A tight line between two points that both can move. */
export class Rope {
  readonly mesh: Mesh<CylinderGeometry, MeshStandardMaterial>;

  constructor(colour: string, thick: number) {
    this.mesh = new Mesh(
      new CylinderGeometry(thick, thick, 1, 6),
      new MeshStandardMaterial({ color: colour, roughness: 0.8 }),
    );
  }

  pull(from: Vector3, to: Vector3) {
    const { mesh } = this;
    const way = to.clone().sub(from);
    const long = Math.max(way.length(), 0.001);
    mesh.position.copy(from).addScaledVector(way, 0.5);
    mesh.scale.y = long;
    mesh.quaternion.setFromUnitVectors(up, way.divideScalar(long));
  }
}

export function groupIn(parent: Object3D) {
  const group = new Group();
  parent.add(group);
  return group;
}

/** Parts that can dim while another one is chosen. Each gets paints of its own. */
export class Spotlight {
  private parts: {
    name: string;
    paints: { paint: MeshStandardMaterial; colour: number }[];
  }[];

  constructor(parts: Record<string, Object3D[]>) {
    this.parts = Object.entries(parts).map(([name, things]) => {
      const own = new Map<MeshStandardMaterial, MeshStandardMaterial>();
      for (const thing of things) {
        thing.traverse((mesh) => {
          if (!(mesh instanceof Mesh) || !(mesh.material instanceof MeshStandardMaterial))
            return;
          const copy = own.get(mesh.material) ?? mesh.material.clone();
          own.set(mesh.material, copy);
          mesh.material = copy;
        });
      }
      return {
        name,
        paints: [...own.values()].map((paint) => ({
          paint,
          colour: paint.color.getHex(),
        })),
      };
    });
  }

  pick(chosen: string | undefined, strength: number) {
    for (const { name, paints } of this.parts) {
      const light = chosen && chosen !== name ? 1 - 0.82 * strength : 1;
      for (const { paint, colour } of paints) {
        paint.color.setHex(colour).multiplyScalar(light);
        paint.envMapIntensity = light;
      }
    }
  }
}
