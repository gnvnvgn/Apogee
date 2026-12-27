import {
  BoxGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  LatheGeometry,
  type Material,
  Mesh,
  MeshStandardMaterial,
  type Object3D,
  Vector2,
  Vector3,
} from "three";
import { makeFoil, paintTexture, repeated, series } from "../three/studio";

/** A telescope in three dimensions that can fold and open. */
export interface TelescopeModel {
  readonly group: Group;
  /** Its longest side, in units of the model. */
  readonly length: number;
  /** The room it needs from side to side, as a share of its length. */
  readonly breadth: number;
  /** One metre in units of the model. */
  readonly metre: number;
  fold: (folds: Record<string, number>) => void;
  /** Makes the tube see-through, from 0 to 1. */
  open: (share: number) => void;
}

/** Rows of dark blue cells with thin silver wires, as on real solar panels. */
export function cells(across = 4, down = 42) {
  const next = series(99);
  return paintTexture(256, 1792, (c, width, height) => {
    c.fillStyle = "#aab4bd";
    c.fillRect(0, 0, width, height);
    const [w, h] = [width / across, height / down];
    for (let x = 0; x < across; x++) {
      for (let y = 0; y < down; y++) {
        const light = 11 + next() * 5;
        c.fillStyle = `hsl(${222 + next() * 8} 62% ${light}%)`;
        c.beginPath();
        c.roundRect(x * w + 2, y * h + 1.5, w - 4, h - 3, 5);
        c.fill();
        c.fillStyle = "rgb(190 205 225 / 0.2)";
        for (let line = 1; line < 4; line++) {
          c.fillRect(x * w + 2, y * h + (h * line) / 4, w - 4, 0.8);
        }
      }
    }
  });
}

const up = new Vector3(0, 1, 0);

/** A round bar from one point to another. */
export function bar(from: Vector3, to: Vector3, thick: number, material: Material) {
  const mesh = new Mesh(
    new CylinderGeometry(thick, thick, from.distanceTo(to), 10),
    material,
  );
  mesh.position.copy(from).add(to).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(up, to.clone().sub(from).normalize());
  return mesh;
}

export function box(
  size: [number, number, number],
  at: [number, number, number],
  material: Material,
) {
  const mesh = new Mesh(new BoxGeometry(...size), material);
  mesh.position.set(...at);
  return mesh;
}

/** A round dish that looks up, with a small receiver on three legs. */
export function makeDish(radius: number, white: Material, metal: Material) {
  const dish = new Group();
  const bowl = Array.from({ length: 21 }, (_, i) => {
    const r = (radius * i) / 20;
    return new Vector2(r, (0.28 / radius) * r * r);
  });
  dish.add(new Mesh(new LatheGeometry(bowl, 56), white));
  for (let i = 0; i < 3; i++) {
    const angle = (i / 3) * Math.PI * 2;
    dish.add(
      bar(
        new Vector3(Math.sin(angle) * 0.6, 0.1, Math.cos(angle) * 0.6).multiplyScalar(
          radius,
        ),
        new Vector3(0, 0.82 * radius, 0),
        0.018 * radius,
        metal,
      ),
    );
  }
  const receiver = new Mesh(
    new CylinderGeometry(0.1 * radius, 0.06 * radius, 0.15 * radius, 20),
    metal,
  );
  receiver.position.y = 0.82 * radius;
  dish.add(receiver);
  return dish;
}

/** The materials that all telescopes share. */
export function makeMaterials() {
  const foil = makeFoil();
  return {
    foil,
    metal: new MeshStandardMaterial({
      color: "#8d959d",
      metalness: 0.85,
      roughness: 0.38,
    }),
    white: new MeshStandardMaterial({
      color: "#dfe3e6",
      roughness: 0.5,
      side: DoubleSide,
    }),
    carbon: new MeshStandardMaterial({ color: "#15181d", roughness: 0.6 }),
    cells: new MeshStandardMaterial({ map: cells(), metalness: 0.35, roughness: 0.22 }),
    rear: new MeshStandardMaterial({
      color: "#9aa2aa",
      metalness: 0.7,
      roughness: 0.42,
      normalMap: repeated(foil, 1, 4),
      normalScale: new Vector2(0.14, 0.14),
    }),
    foiled: (
      color: string,
      [x, y]: [number, number],
      deep: number,
      roughness = 0.32,
      metalness = 0.93,
    ) =>
      new MeshStandardMaterial({
        color,
        metalness,
        roughness,
        normalMap: repeated(foil, x, y),
        normalScale: new Vector2(deep, deep),
      }),
  };
}

export function makePart(group: Group, name: string) {
  const part = new Group();
  part.userData.part = name;
  group.add(part);
  return part;
}

/** The name of the part that a thing belongs to. */
export function partOf(thing: Object3D | null): string | undefined {
  for (let one = thing; one; one = one.parent) {
    if (one.userData.part) return one.userData.part as string;
  }
}
