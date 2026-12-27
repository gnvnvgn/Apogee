import {
  Box3,
  type BufferGeometry,
  Group,
  type Material,
  Mesh,
  type MeshStandardMaterial,
  Vector3,
} from "three";
import type { RealId } from "@/lib/simulator/parts";
import { slice } from "../rockets/apart";
import { RocketBuilder } from "../rockets/rocket-model";
import { ElectronModel } from "../stage/electron-model";
import { FalconModel, type Gear } from "../stage/falcon-model";
import { add, bell, hoop, type Kit, lid } from "../stage/kit";
import { SaturnModel, SEAMS } from "../stage/saturn-model";

/** Where fire comes out: how wide, how high, and whether it is a ring of engines. */
export interface Fire {
  radius: number;
  y: number;
  x?: number;
  jets?: { count: number; ring: number; size: number; middle?: boolean };
}

/** A real rocket from our stories, in the pieces that let go of each other in flight. */
export interface RealShip {
  /** From the bottom up, with the heights in metres. */
  stages: { group: Group; bottom: number; top: number; fire: Fire }[];
  /** Two halves, the first one on the right. Only if the cargo fits in it. */
  nose?: { halves: [Group, Group]; bottom: number; top: number; radius: number };
  boosters: { group: Group; angle: number; top: number; fire: Fire }[];
  /** Half the width at the top, where the cargo stands. */
  neck: number;
  half: number;
  reach: number;
  gear?: Gear;
  /** Black from the way back. Invisible at first. */
  soot?: Mesh;
}

const box = new Box3();
const middle = new Vector3();

/** Every mesh of a model, with its place worked into its points. */
function meshesOf(model: Group) {
  const all: { geometry: BufferGeometry; material: Material; side?: number }[] = [];
  model.updateMatrixWorld(true);
  model.traverse((thing) => {
    if (!(thing instanceof Mesh)) return;
    const geometry = (thing.geometry as BufferGeometry)
      .clone()
      .applyMatrix4(thing.matrixWorld);
    all.push({ geometry, material: thing.material, side: thing.userData.side });
    thing.geometry.dispose();
  });
  return all;
}

type Parts = ReturnType<typeof meshesOf>;

/** What lies between two heights, as a group of its own. */
function between(parts: Parts, from: number, to: number) {
  const group = new Group();
  for (const { geometry, material } of parts) {
    geometry.computeBoundingBox();
    const { min, max } = geometry.boundingBox!;
    if (max.y <= from + 0.02 || min.y >= to - 0.02) continue;
    let part: BufferGeometry | undefined = geometry;
    if (min.y < from - 0.02) part = slice(part, 1, from, 1);
    if (part && max.y > to + 0.02) part = slice(part, 1, to, -1);
    if (!part) continue;
    const mesh = new Mesh(part, material);
    mesh.castShadow = !material.transparent;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}

/** Splits a nose cone along its seam, which first turns to the front. */
function split(nose: Group, turn: number): [Group, Group] {
  const halves: [Group, Group] = [new Group(), new Group()];
  for (const child of nose.children as Mesh<BufferGeometry, Material>[]) {
    child.geometry.rotateY(turn);
    ([1, -1] as const).forEach((sign, i) => {
      const half = slice(child.geometry, 0, 0, sign);
      if (!half) return;
      const mesh = new Mesh(half, child.material);
      mesh.castShadow = !child.material.transparent;
      mesh.receiveShadow = true;
      halves[i].add(mesh);
    });
    child.geometry.dispose();
  }
  return halves;
}

function falcon(kit: Kit): RealShip {
  const model = new FalconModel(kit);
  const parts = meshesOf(model.upper);
  const second = between(parts, 0, 57);
  add(second, kit.paint("#3a3f45", { metal: 0.6, rough: 0.5 }), lid(1.8, 56.9));
  const nose = between(parts, 57, 80);
  model.soot.visible = false;
  return {
    stages: [
      {
        group: model.first,
        bottom: 0,
        top: 47.5,
        fire: {
          radius: 1.95,
          y: 0.06,
          jets: { count: 8, ring: 1.27, size: 0.47, middle: true },
        },
      },
      { group: second, bottom: 47.5, top: 57, fire: { radius: 1.52, y: 43.95 } },
    ],
    nose: { halves: split(nose, Math.PI / 2 - 0.85), bottom: 57, top: 70, radius: 2.6 },
    boosters: [],
    neck: 1.85,
    half: 1.85,
    reach: 1.85,
    gear: model.gear,
    soot: model.soot,
  };
}

function electron(kit: Kit): RealShip {
  const model = new ElectronModel(kit);
  const parts = meshesOf(model.upper);
  const second = between(parts, 0, 15.5);
  add(second, kit.paint("#3a3f45", { metal: 0.6, rough: 0.5 }), lid(0.58, 15.47, 0.03));
  const nose = between(parts, 15.5, 20);
  model.soot.visible = false;
  return {
    stages: [
      {
        group: model.first,
        bottom: 0,
        top: 12.1,
        fire: {
          radius: 0.62,
          y: 0.02,
          jets: { count: 8, ring: 0.41, size: 0.135, middle: true },
        },
      },
      { group: second, bottom: 12.1, top: 15.5, fire: { radius: 0.49, y: 11.17 } },
    ],
    nose: { halves: split(nose, Math.PI / 2 - 0.9), bottom: 15.5, top: 18, radius: 0.6 },
    boosters: [],
    neck: 0.6,
    half: 0.6,
    reach: 0.6,
  };
}

function saturn(kit: Kit): RealShip {
  const model = new SaturnModel(kit);
  // Its own spacecraft stays out: the one of the simulator can unfold.
  for (const group of [model.cover, model.craft, model.tower]) {
    group.traverse((thing) => {
      if (thing instanceof Mesh) thing.geometry.dispose();
    });
  }
  const turned = (inner: Group) => {
    const group = new Group();
    inner.rotation.y = Math.PI / 4;
    group.add(inner);
    return group;
  };
  return {
    stages: [
      {
        group: turned(model.first),
        bottom: 0,
        top: SEAMS.first,
        fire: {
          radius: 6,
          y: 0.1,
          jets: { count: 4, ring: 3.95, size: 1.85, middle: true },
        },
      },
      {
        group: turned(model.second),
        bottom: SEAMS.first,
        top: SEAMS.second,
        fire: {
          radius: 3.8,
          y: 38.95,
          jets: { count: 4, ring: 2.65, size: 1.02, middle: true },
        },
      },
      {
        group: turned(model.third),
        bottom: SEAMS.second,
        top: SEAMS.third,
        fire: { radius: 1.02, y: 69.15 },
      },
    ],
    boosters: [],
    neck: 3.3,
    half: 5.05,
    reach: 6.4,
  };
}

function ariane(kit: Kit): RealShip {
  const { rocket } = new RocketBuilder(kit.dents).build("ariane-5", true);
  const all = meshesOf(rocket);
  // What stands beside the middle belongs to one of the two boosters.
  const sideOf = ({ geometry, side }: Parts[number]) => {
    if (side !== undefined) return side;
    box.setFromBufferAttribute(geometry.getAttribute("position") as never);
    box.getCenter(middle);
    return Math.abs(middle.x) > 2.8 ? (middle.x > 0 ? 0 : 2) : undefined;
  };
  const core = all.filter((part) => sideOf(part) === undefined);
  const first = between(core, 0, 30.5);
  const second = between(core, 30.5, 36);
  const steel = kit.paint("#5d646b", { metal: 0.92, rough: 0.33, plain: true });
  const inside = kit.paint("#3a3f45", { metal: 0.5, rough: 0.6 });
  add(first, inside, lid(2.66, 29.2));
  add(second, steel, bell(1.9, 2.3, 28.5), hoop(0.95, 28.52, 0.03));
  add(second, inside, lid(2.66, 30.7), lid(2.66, 35.9));
  return {
    stages: [
      { group: first, bottom: 0, top: 30.5, fire: { radius: 1.05, y: 0.05 } },
      { group: second, bottom: 30.5, top: 36, fire: { radius: 0.95, y: 28.55 } },
    ],
    nose: {
      halves: split(between(core, 36, 60), 0),
      bottom: 36,
      top: 52.5,
      radius: 2.7,
    },
    boosters: [0, 2].map((side) => ({
      group: between(
        all.filter((part) => sideOf(part) === side),
        -1,
        40,
      ),
      angle: side ? Math.PI : 0,
      top: 31.6,
      fire: { radius: 0.94, y: 0.05, x: side ? -4.25 : 4.25 },
    })),
    neck: 2.7,
    half: 2.7,
    reach: 5.8,
  };
}

const makers: Record<RealId, (kit: Kit) => RealShip> = {
  electron,
  "falcon-9": falcon,
  "ariane-5": ariane,
  "saturn-v": saturn,
};

export const makeReal = (id: RealId, kit: Kit) => makers[id](kit);

/** Frees the painted layers, which each rocket has for itself. */
export function freePaint(mesh: Mesh) {
  const paint = mesh.material as MeshStandardMaterial;
  if (!paint.transparent || !paint.map) return;
  paint.map.dispose();
  paint.dispose();
}
