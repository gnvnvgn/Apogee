import {
  AmbientLight,
  Box3,
  type BufferGeometry,
  Color,
  DirectionalLight,
  FogExp2,
  Group,
  HemisphereLight,
  Mesh,
  type MeshStandardMaterial,
  type Object3D,
  PerspectiveCamera,
  PointLight,
  Quaternion,
  Raycaster,
  Scene,
  Vector2,
  Vector3,
} from "three";
import type { FlightState, Reading } from "@/lib/simulator/flight";
import type { Touchdown } from "@/lib/simulator/landing";
import type { CargoId, Design } from "@/lib/simulator/parts";
import { burn, makeVapour } from "../shuttle/fire";
import { clamp, during, Kit, mix } from "../stage/kit";
import { heightAt, Water } from "../stage/water";
import { clear, makeRenderer, makeSurroundings } from "../three/studio";
import { FREEBOARD, makeLandingShip } from "./landing-ship";
import { makePad, type Pad } from "./pad";
import { makePayload } from "./payload";
import { freePaint } from "./real-ship";
import { type PartId, type Piece, type Ship, ShipYard } from "./ship";
import { type Hour, Sky } from "./sky";
import { Smoke } from "./smoke";

export type View = "follow" | "ground" | "board";

/** What the picture needs to know about a main stage on its way back. */
export interface Return {
  /** Of its feet above the deck. */
  height: number;
  /** How far east of it the ship lies, in metres. */
  ship: number;
  engines: 0 | 1 | 3;
  fins: number;
  legs: number;
  steer: number;
  /** How black the hull is, from 0 to 1. */
  burnt: number;
  ending?: Touchdown;
}

interface Loose {
  thing: Object3D;
  speed: Vector3;
  turn: Vector3;
  age: number;
  /** Its own middle, around which it tumbles. */
  middle: Vector3;
  /** Seconds before it starts to tumble, so that it first gets clear of the rest. */
  calm: number;
}

const RADIANS = Math.PI / 180;
const near = (seconds: number, pace: number) => 1 - Math.exp(-pace * seconds);

/** How far you may zoom in and out while you build, and while you fly. */
const ZOOM = { build: [0.3, 2.2], flight: [0.3, 6] } as const;

/**
 * Everything you see. The rocket hangs in the middle of the scene and the world moves past it,
 * so that numbers stay small and precise, from the launch pad to orbit.
 */
export function makeStage(canvas: HTMLCanvasElement, onChange: () => void) {
  const renderer = makeRenderer(canvas);
  if (!renderer) return;
  const scene = new Scene();
  const camera = new PerspectiveCamera(32, 1, 0.5, 60_000);
  const isLarge =
    window.innerWidth >= 1000 && renderer.capabilities.maxTextureSize >= 8192;
  const sky = new Sky(onChange, isLarge);
  const smoke = new Smoke();
  const haze = new FogExp2("#a9c1d6", 0);
  scene.fog = haze;
  scene.add(sky.mesh, smoke.mesh);
  scene.environment = makeSurroundings(renderer, "#39465c", [
    { colour: "#fff0dc", strength: 7, at: [9, 7, 12], size: [7, 9] },
    { colour: "#a9c6ea", strength: 1.6, at: [-14, 9, 4], size: [12, 14] },
    { colour: "#8fb0d8", strength: 1.2, at: [0, 16, 0], size: [20, 20] },
  ]);
  scene.environmentIntensity = 0.55;
  const sun = new DirectionalLight("#ffdcb4", 3.1);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(isLarge ? 4096 : 2048);
  sun.shadow.radius = 2.2;
  sun.shadow.bias = -0.00025;
  const frameShadow = (size: number) => {
    const wide = 92 * Math.max(0.5, size);
    Object.assign(sun.shadow.camera, {
      left: -wide,
      right: wide,
      top: wide,
      bottom: -wide,
      near: 10,
      far: 900,
    });
    sun.shadow.camera.updateProjectionMatrix();
    // One dot of the shadow map covers this much, so surfaces must stay that far away.
    sun.shadow.normalBias = (wide * 2 * 2.4) / sun.shadow.mapSize.x;
  };
  frameShadow(1);
  const dome = new HemisphereLight("#9fc0ea", "#6d6a55", 0.75);
  const fill = new AmbientLight("#8ea6c8", 0.12);
  const fire = new PointLight("#ffa45c", 0, 220, 1.6);
  // Lamps on the masts, for the evening.
  const lamps = [-1, 1].map(() => new PointLight("#ffe3b0", 0, 260, 1.5));
  const vapour = makeVapour();
  vapour.visible = false;
  scene.add(sun, sun.target, dome, fill, fire, ...lamps, vapour);

  const yard = new ShipYard();
  let ship: Ship | undefined;
  let base: Pad | undefined;
  let baseName = "";
  let built: Design | undefined;
  const loose: Loose[] = [];
  /** The height of the middle of what is left of the rocket, and how long it is. */
  let centre = 20;
  let length = 40;
  let anchor = 30;
  let hold = 20;
  let last: {
    stage: number;
    boosters: boolean;
    nose: boolean;
    tower?: boolean;
    ending?: string;
  } = {
    stage: 0,
    boosters: false,
    nose: false,
  };
  let before = { height: 0, distance: 0 };
  /** How far the rocket leans in the picture, and what happens right after a separation. */
  let tilt = 0;
  let parting: { tilt: number; age: number; clear: number } | undefined;
  let clock = 0;
  let spin = { around: -0.5, up: 0.05 };
  let wish = { around: -0.5, up: 0.05 };
  let isHeld = false;
  let shift = { x: 0, y: 0, room: 1 };
  let shiftTo: typeof shift | undefined;
  let zoom = 1;
  let zoomTo = 1;
  let isBuilding = true;
  /** For the way back: only the main stage is left, and a ship waits at sea. */
  let isReturn = false;
  let sea: { water: Water; vessel: ReturnType<typeof makeLandingShip> } | undefined;
  /** Where the cargo was let go, and which way it drifts. */
  let freed: { from: Vector3; way: Vector3 } | undefined;
  let showed = 0;
  let isLeaving = false;
  /** The parts pulled away from each other, so that you see what is inside. */
  let apart = 0;
  let apartTo = 0;
  let chosen: PartId | undefined;
  let look = 0;
  let water = 0;
  let waterTime = 0;
  const caster = new Raycaster();
  let [width, height] = [1, 1];

  const free = (thing: Object3D, speed: Vector3, turn: Vector3, calm = 0) => {
    scene.attach(thing);
    const middle = thing.worldToLocal(
      new Box3().setFromObject(thing).getCenter(new Vector3()),
    );
    loose.push({ thing, speed, turn, age: 0, middle, calm });
  };

  function drop() {
    for (const { thing } of loose) thing.removeFromParent();
    loose.length = 0;
  }

  const discard = (thing: Object3D) => {
    thing.removeFromParent();
    thing.traverse((part) => {
      if (!(part instanceof Mesh)) return;
      (part.geometry as BufferGeometry).dispose();
      freePaint(part);
    });
  };

  function setDesign(design: Design) {
    drop();
    smoke.clear();
    if (ship) {
      discard(ship.root);
      // Once it was let go, the cargo is no longer a part of the rocket.
      discard(ship.cargo.group);
    }
    const isFirst = !ship;
    ship = yard.build(design);
    scene.add(ship.root);
    const hasCrew = design.cargo === "capsule" || design.cargo === "moonship";
    const [main, upper] = ship.stages;
    const name = [ship.tall, ship.reach, main.top, upper.top, hasCrew].join();
    if (name !== baseName) {
      if (base) discard(base.pad);
      base = makePad(ship, hasCrew);
      baseName = name;
      scene.add(base.pad);
      frameShadow(base.size);
    }
    if (isFirst) [centre, length] = [ship.tall / 2, ship.tall];
    // What you change comes down from above, with everything that stands on it.
    const former = built;
    if (former && JSON.stringify(former) !== JSON.stringify(design)) {
      const isNew = (key: keyof Design) =>
        JSON.stringify(former[key]) !== JSON.stringify(design[key]);
      const isAll = isNew("width") || isNew("main") || isNew("paint") || isNew("trim");
      const lowest = isAll ? 0 : isNew("upper") || isNew("extra") ? 1 : 2;
      const pieces = [...ship.stages, ship.cargo, ...ship.nose];
      if (ship.tower) pieces.push(ship.tower);
      pieces.forEach((piece, i) => {
        const level = piece.part === "cargo" ? 2 : Math.min(i, 1);
        if (isNew("cargo") || lowest < 2) {
          piece.group.userData.drop =
            level >= lowest ? ship!.tall * 0.05 * (1 + level - lowest) : 0;
        }
      });
      for (const { group } of ship.boosters) {
        group.userData.drop = isNew("boosters") || isAll ? ship.tall * 0.12 : 0;
      }
    }
    built = design;
    last = {
      stage: 0,
      boosters: design.boosters > 0,
      nose: ship.nose.length > 0,
      tower: Boolean(ship.tower),
    };
    before = { height: 0, distance: 0 };
    freed = parting = undefined;
    isLeaving = false;
    showed = 0;
    isReturn = false;
    if (sea) sea.water.mesh.visible = sea.vessel.ship.visible = false;
    water = waterTime = 0;
    onChange();
  }

  /** Leaves only the main stage, high above a ship at sea. */
  function setReturn(design: Design) {
    setDesign(design);
    isReturn = true;
    for (const child of ship!.root.children) {
      child.visible = child === ship!.stages[0].group;
    }
    if (!sea) {
      const vessel = makeLandingShip(new Kit());
      sea = { water: new Water(5_200, new Vector3(...[0.5, 0.45, 0.6])), vessel };
      scene.add(sea.water.mesh, vessel.ship);
    }
    const { bottom, top } = ship!.stages[0];
    centre = hold = anchor = (bottom + top) / 2;
    length = top - bottom;
    zoom = 1.5;
    zoomTo = 1;
    spin = { around: 0.5, up: 0.12 };
    wish = { ...spin };
  }

  /** Puts the parts in their place while you build. */
  function arrange(seconds: number) {
    const all = ship!;
    apart += (apartTo - apart) * near(seconds, 4);
    if (!isBuilding && apart < 0.002) apart = 0;
    const soft = apart * apart * (3 - 2 * apart);
    const gap = all.tall * 0.09 * soft;
    const settle = (piece: Piece) => {
      const { userData } = piece.group;
      const rest = (userData.drop ?? 0) as number;
      userData.drop = rest < 0.004 ? 0 : rest * Math.exp(-5.5 * seconds);
      return userData.drop as number;
    };
    let level = 0;
    for (const piece of all.stages) {
      if (piece.group.parent !== all.root) continue;
      piece.group.position.y = settle(piece) + gap * level++;
    }
    if (all.cargo.group.parent === all.root) {
      all.cargo.group.position.y = settle(all.cargo) + gap * level;
    }
    if (all.tower?.group.parent === all.root) {
      all.tower.group.position.y = settle(all.tower) + gap * (level + 0.4);
    }
    all.nose.forEach((piece, i) => {
      if (piece.group.parent !== all.root) return;
      const y = settle(piece) + gap * level;
      piece.group.position.set((i ? 1 : -1) * -soft * all.half * 2.2, y, 0);
    });
    for (const piece of all.boosters) {
      if (piece.group.parent !== all.root) continue;
      const out = settle(piece) + all.half * 2.6 * soft;
      const angle = piece.group.userData.angle as number;
      piece.group.position.set(Math.cos(angle) * out, 0, Math.sin(angle) * out);
    }
    return gap * level;
  }

  /** Which parts are still on, from the lowest up. */
  function whole(state: FlightState): Piece[] {
    if (isReturn) return [ship!.stages[0]];
    return [...ship!.stages.slice(state.stage), ship!.cargo];
  }

  function change(state: FlightState, now: Reading) {
    const all = ship!;
    const size = Math.max(0.5, all.half / 1.85);
    const axis = new Vector3(0, 1, 0).applyQuaternion(all.root.quaternion);
    if (last.boosters && !state.hasBoosters) {
      for (const { group } of all.boosters) {
        const angle = group.userData.angle as number;
        const out = new Vector3(Math.cos(angle), 0, Math.sin(angle));
        const turn = new Vector3(-out.z, 0, out.x).multiplyScalar(-0.16);
        out.applyQuaternion(all.root.quaternion).multiplyScalar(6.5 * size);
        free(group, out.addScaledVector(axis, -4 * size), turn);
      }
      last.boosters = false;
    }
    if (last.nose && !state.hasNose) {
      all.nose.forEach(({ group }, i) => {
        const side = i ? 1 : -1;
        const out = new Vector3(-side * 5 * size, 0, 0).applyQuaternion(
          all.root.quaternion,
        );
        free(group, out.addScaledVector(axis, 1.5), new Vector3(0, 0, side * 0.35));
      });
      last.nose = false;
    }
    if (last.tower && now.height > 90_000 && !isReturn) {
      last.tower = false;
      free(all.tower!.group, axis.clone().multiplyScalar(24), new Vector3(0, 0, 0.12));
    }
    while (last.stage < state.stage) {
      const piece = all.stages[last.stage];
      for (const { flame } of piece.flames) flame.burn(0, 0);
      // Straight back first: the engine of the next stage still hangs inside its top.
      const long = piece.top - piece.bottom;
      const pace = 3 + long * 0.16;
      free(
        piece.group,
        axis.clone().multiplyScalar(-pace),
        new Vector3(0.012, 0, 0.03),
        (long * 0.45) / pace,
      );
      parting = { tilt, age: 0, clear: (7 * size) / pace };
      puff(piece.top, all.half, axis);
      last.stage++;
    }
    if (last.ending !== state.ending) {
      last.ending = state.ending;
      if (state.ending === "orbit" && built!.cargo === "moonship") {
        // On to the Moon: everything stays together, and the engine burns once more.
        isLeaving = true;
      } else if (state.ending === "orbit") {
        scene.attach(all.cargo.group);
        freed = { from: all.cargo.group.position.clone(), way: axis };
        // A spring pushes it away, and a little gas escapes.
        for (let i = 0; i < 26; i++) {
          const angle = Math.random() * Math.PI * 2;
          const out = new Vector3(Math.cos(angle), 0.4, Math.sin(angle))
            .applyQuaternion(all.root.quaternion)
            .multiplyScalar(1.6 * size);
          const at = new Vector3(0, all.cargo.bottom, 0)
            .applyQuaternion(all.root.quaternion)
            .add(all.root.position)
            .add(out);
          smoke.add({
            ...{ x: at.x, y: at.y, z: at.z },
            ...{ vx: out.x * 1.6, vy: out.y * 1.6, vz: out.z * 1.6 },
            size: 0.5 * size,
            grow: 2.2 * size,
            life: 1.1 + Math.random(),
            thick: 0.12,
            heat: 0,
          });
        }
      } else if (state.ending === "broken" || state.ending === "crash") {
        blast(state, now);
      } else if (state.ending === "cargo") {
        free(all.cargo.group, new Vector3(-3, -9, 4), new Vector3(0.9, 0.3, 1.1));
      }
    }
  }

  /** A ring of gas where two parts let go of each other. */
  function puff(height: number, wide: number, axis: Vector3) {
    const { quaternion, position } = ship!.root;
    for (let i = 0; i < 44; i++) {
      const angle = (i / 44) * Math.PI * 2 + Math.random() * 0.1;
      const out = new Vector3(Math.cos(angle), 0, Math.sin(angle)).applyQuaternion(
        quaternion,
      );
      const at = new Vector3(0, height, 0)
        .applyQuaternion(quaternion)
        .add(position)
        .addScaledVector(out, wide);
      const way = out.clone().multiplyScalar(wide * (2.4 + Math.random() * 2.6));
      way.addScaledVector(axis, (Math.random() - 0.6) * wide * 1.6);
      smoke.add({
        ...{ x: at.x, y: at.y, z: at.z },
        ...{ vx: way.x, vy: way.y, vz: way.z },
        size: 0.4 * wide,
        grow: 1.5 * wide,
        life: 0.8 + Math.random() * 0.9,
        thick: 0.2,
        heat: 0.1,
      });
    }
  }

  /** The rocket falls apart in a cloud of burning fuel. */
  function blast(state: FlightState, now: Reading) {
    const parts = [...whole(state), ...ship!.boosters, ...ship!.nose];
    if (ship!.tower) parts.push(ship!.tower);
    for (const { group, flames } of parts) {
      for (const { flame } of flames) flame.burn(0, 0);
      if (group.parent !== ship!.root) continue;
      const any = () => (Math.random() - 0.5) * 2;
      free(
        group,
        new Vector3(any() * 16, any() * 12, any() * 16),
        new Vector3(any(), any() * 0.4, any()),
      );
    }
    const thick = clamp(now.air * 3, 0.25, 1);
    for (let i = 0; i < 110; i++) {
      const around = Math.random() * Math.PI * 2;
      const up = Math.random() * 2 - 1;
      const flat = Math.sqrt(1 - up * up);
      const pace = 8 + Math.random() * 34;
      smoke.add({
        x: Math.cos(around) * flat * 6,
        y: anchor + up * length * 0.4,
        z: Math.sin(around) * flat * 6,
        vx: Math.cos(around) * flat * pace,
        vy: up * pace + 4,
        vz: Math.sin(around) * flat * pace,
        size: 8 + Math.random() * 10,
        grow: 6,
        life: 2.5 + Math.random() * 6,
        thick: 0.75 * thick,
        heat: 3.4,
      });
    }
  }

  function breathe(
    state: FlightState,
    now: Reading,
    seconds: number,
    dx: number,
    dy: number,
  ) {
    // The wreck keeps smoking on the ground.
    if (state.ending === "crash" && now.height < 300 && Math.random() < seconds * 14) {
      smoke.add({
        x: (Math.random() - 0.5) * 26,
        y: -now.height + 4,
        z: (Math.random() - 0.5) * 26,
        vx: 3 + Math.random() * 3,
        vy: 7 + Math.random() * 7,
        vz: 0,
        size: 5 + Math.random() * 5,
        grow: 4,
        life: 9,
        thick: 0.4,
        heat: 0.35,
      });
    }
    if (now.air < 0.004 || state.ending) return;
    if (isReturn) return blowDeck(state, now, seconds, dx, dy);
    const { size, gap, run, deck } = base!;
    const isOn = state.isLit && state.time > -2.4 && now.thrust > 0;
    // The first water: a fine mist over the deck, before the fire makes steam of it.
    if (water > 0.3 && now.height < 30 && Math.random() < seconds * 26) {
      const side = Math.random() < 0.5 ? -1 : 1;
      smoke.add({
        x: (Math.random() - 0.5) * 24 * size,
        y: deck + Math.random() * 2 * size - now.height,
        z: side * (4 + Math.random() * 9) * size,
        vx: (Math.random() - 0.5) * 4,
        vy: 1.5,
        vz: side * 4,
        size: (3 + Math.random() * 3) * size,
        grow: 2 * size,
        life: 2.4,
        thick: 0.16 * water,
        heat: 0,
      });
    }
    if (!isOn) return;
    const solid = state.hasBoosters && state.boosterFuel > 0;
    const count = Math.min(30, seconds * (solid ? 100 : 60) + Math.random());
    const back = new Vector3(0, -1, 0).applyQuaternion(ship!.root.quaternion);
    const foot = back.clone().multiplyScalar(length / 2 + 6 * size);
    const reach = 90 * size;
    const isLow = now.height < reach;
    const steam = clamp((state.time + 2.4) / 1.2);
    for (let i = 1; i < count; i++) {
      const share = Math.random();
      if (isLow) {
        // The trench leads fire and steam out on both sides.
        const side = Math.random() < 0.5 ? -1 : 1;
        const strong = (1 - now.height / (reach * 1.6)) * steam;
        smoke.add({
          x: (Math.random() - 0.5) * gap * 1.7,
          y: -now.height - 1.5 * size + Math.random() * 4 * size,
          z: side * (run - (4 + Math.random() * 8) * size),
          vx: (Math.random() - 0.5) * 20 * size,
          vy: (10 + Math.random() * 17) * size * strong,
          vz: side * (30 + Math.random() * 44) * size * strong,
          size: (5 + Math.random() * 6) * size,
          grow: (8 + Math.random() * 6) * size,
          life: 9 + Math.random() * 10,
          thick: 0.7 * steam,
          heat: Math.random() < 0.35 ? 1.1 : 0.2,
        });
        // Some of it comes up around the table.
        if (Math.random() < 0.3) {
          const angle = Math.random() * Math.PI * 2;
          smoke.add({
            x: Math.cos(angle) * 13 * size,
            y: -now.height + 2 * size,
            z: Math.sin(angle) * 13 * size,
            vx: Math.cos(angle) * 20 * size,
            vy: 2 + Math.random() * 4,
            vz: Math.sin(angle) * 20 * size,
            size: 5 * size,
            grow: 7 * size,
            life: 7 + Math.random() * 5,
            thick: 0.4 * steam,
            heat: 0.12,
          });
        }
      }
      // The trail starts where the flame ends, once the flame is free of the table.
      if (now.height < 12 * size) continue;
      const wide = (solid ? 5.5 : 2.6) * size;
      const isClean = built?.main.fuel === "hydrogen" && !solid;
      smoke.add({
        x: foot.x + dx * share + (Math.random() - 0.5) * wide * 1.6,
        y: anchor + foot.y + dy * share + (Math.random() - 0.5) * 3,
        z: foot.z + (Math.random() - 0.5) * wide * 1.6,
        vx: back.x * 26 + (Math.random() - 0.5) * 5,
        vy: back.y * 26 + (Math.random() - 0.5) * 5,
        vz: (Math.random() - 0.5) * 5,
        size: wide + (2 + Math.random() * 3) * size,
        grow: mix(9, 3.4, now.air) * (solid ? 1.4 : 1) * size,
        life: (solid ? 9 : 5.5) + Math.random() * 4,
        thick: (solid ? 0.55 : isClean ? 0.12 : 0.28) * clamp(now.air * 6),
        heat: solid ? 0.9 : 0.4,
      });
    }
  }

  /** The engines blow steam and dust over the deck, and leave a trail higher up. */
  function blowDeck(
    state: FlightState,
    now: Reading,
    seconds: number,
    dx: number,
    dy: number,
  ) {
    if (!state.isBurning) return;
    const foot = new Vector3(0, -length / 2 - 8, 0).applyQuaternion(
      ship!.root.quaternion,
    );
    const high = now.height - FREEBOARD;
    const isLow = high < 75;
    const count = Math.min(24, seconds * (isLow ? 85 : 30) + Math.random());
    for (let i = 1; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const [c, s] = [Math.cos(angle), Math.sin(angle)];
      const share = Math.random();
      if (isLow) {
        const pace = (16 + Math.random() * 22) * (1 - high / 95);
        smoke.add({
          ...{ x: foot.x + c * 5, y: -now.height + FREEBOARD + 1, z: s * 5 },
          ...{ vx: c * pace, vy: 1.5 + Math.random() * 3, vz: s * pace },
          size: 2.5 + Math.random() * 3,
          grow: 6,
          life: 2.6 + Math.random() * 2.6,
          thick: 0.3 * (1 - high / 95),
          heat: 0.5,
        });
      } else {
        smoke.add({
          x: foot.x + dx * share + c,
          y: anchor + foot.y + dy * share,
          z: s,
          ...{ vx: c * 2, vy: -14, vz: s * 2 },
          size: 3 + Math.random() * 2,
          grow: 3.4,
          life: 3 + Math.random() * 2,
          thick: 0.16 * clamp(now.air * 5),
          heat: 0.4,
        });
      }
    }
  }

  /** Cold tanks breathe: thin white vapour drifts from the site and from the rocket. */
  function drift(seconds: number, now: Reading, isOnPad: boolean) {
    if (!isOnPad || isReturn || Math.random() > seconds * 13) return;
    const { size, vents, deck } = base!;
    const all = ship!;
    const spot = Math.floor(Math.random() * (vents.length + 2));
    const [x, y, z] =
      vents[spot] ??
      ([
        all.half * 0.8,
        deck + (all.stages[0].top - 2 * size) * (spot % 2 ? 1 : 0.55),
        all.half * 0.8,
      ] as const);
    smoke.add({
      x: x + (Math.random() - 0.5) * size,
      y: y - now.height,
      z: z + (Math.random() - 0.5) * size,
      vx: 2.4 + Math.random() * 1.6,
      vy: vents[spot] ? 1.4 : -1.2,
      vz: 0.8,
      size: 1.1 * size,
      grow: 1.7 * size,
      life: 2.6 + Math.random() * 2,
      thick: 0.2,
      heat: 0,
    });
  }

  function place(
    state: FlightState,
    now: Reading,
    seconds: number,
    view: View,
    shakes: boolean,
  ) {
    const all = ship!;
    const isGone = state.ending === "broken" || state.ending === "crash";
    const stretched = arrange(seconds);
    if (!isGone) {
      const parts = whole(state);
      const [low, high] = [parts[0].bottom, parts.at(-1)!.top + stretched];
      const share = near(seconds, isBuilding ? 5 : 1.6);
      centre += ((low + high) / 2 - centre) * share;
      length += (high - low - length) * share;
      // The rocket slides along its own length to the middle of the picture. What just came
      // off slides along, or the two would pass through each other.
      const slide = new Vector3(0, hold - centre, 0).applyQuaternion(all.root.quaternion);
      for (const { thing } of loose) thing.position.add(slide);
      hold = centre;
    }
    // On the pad its feet stay where they are; in flight its middle does.
    if (!state.hasLeft) anchor = base!.deck + centre;
    if (shiftTo) {
      const share = near(seconds, 2.6);
      shift.x += (shiftTo.x - shift.x) * share;
      shift.y += (shiftTo.y - shift.y) * share;
      shift.room += (shiftTo.room - shift.room) * share;
    }
    zoom *= (zoomTo / zoom) ** near(seconds, 7);
    // It only turns once the empty stage is out of the way.
    if (parting) {
      parting.age += seconds;
      const turned = during(parting.age, parting.clear, parting.clear + 2.5);
      if (turned >= 1 || isGone) parting = undefined;
      else tilt = mix(parting.tilt, state.tilt, turned);
    }
    if (!parting) tilt = state.tilt;
    all.root.rotation.z = -tilt * RADIANS;
    // It turns around its own middle, which stays where the camera looks.
    const middle = new Vector3(0, hold, 0).applyQuaternion(all.root.quaternion);
    all.root.position.set(-middle.x, anchor - middle.y, 0);
    if (isLeaving) {
      const nose = new Vector3(0, 1, 0).applyQuaternion(all.root.quaternion);
      all.root.position.addScaledVector(nose, 5 * Math.max(0, showed - 1) ** 2);
    }
    if (base) {
      base.pad.visible = now.height < 30_000 && !isReturn;
      base.pad.position.set(-now.distance, -now.height, 0);
      const wide = state.isLit && state.time > -1.2 ? 1.15 : 0;
      base.arms.rotation.y +=
        (base.armTurn - wide - base.arms.rotation.y) * near(seconds, 1.4);
    }

    if (!isHeld) {
      const share = near(seconds, 3);
      spin.around += (wish.around - spin.around) * share;
      spin.up += (wish.up - spin.up) * share;
    } else spin = { ...wish };

    // Higher up the camera rises a little, to look down at Earth.
    const lift = 0.16 * clamp(now.height / 60_000) + 0.05 * clamp(now.height / 200);
    const half = Math.tan((camera.fov * RADIANS) / 2);
    const lying = Math.abs(Math.sin(state.tilt * RADIANS));
    const tall = Math.max(
      length * Math.sqrt(1 - lying * lying),
      (length * lying) / camera.aspect,
      length * 0.45,
    );
    const far = ((tall / 2 + 5) / half / shift.room) * 1.18 + 8 * base!.size;
    // While you build, the camera moves to the part you chose as you come closer.
    const part = chosen && partAt(chosen);
    let wishLook = 0;
    if (isBuilding && part) wishLook = (part.y - centre) * clamp((1 - zoom) * 1.9);
    // Up close on the pad you want to see the engines and the water.
    if (!isBuilding && !state.hasLeft) {
      wishLook = (0.06 * length - centre) * clamp((1 - zoom) * 1.7);
    }
    look += (wishLook - look) * near(seconds, 4);
    const target = new Vector3(0, anchor + look, 0);
    camera.up.set(0, 1, 0);
    camera.near = 0.5;
    if (state.ending === "orbit" && freed) {
      // Round the cargo in the sunlight, with Earth below it.
      const { payload } = all;
      const t = showed;
      const near = during(t, 1, 5.5);
      const middle = new Vector3(0, payload.middle, 0);
      all.cargo.group.updateMatrixWorld();
      all.cargo.group.localToWorld(middle);
      const wide = mix(length * 0.75, payload.size * 0.62, near);
      const away = (wide / half / Math.min(shift.room, camera.aspect * 0.75)) * zoom;
      const from = Math.atan2(sky.sun.x, sky.sun.z);
      const around = from + mix(-1.25, 0.5, during(t, 0, 13)) + (spin.around + 0.5);
      const up = clamp(mix(0.42, 0.2, near) + spin.up, -0.4, 1.3);
      camera.fov = 32;
      camera.position.set(
        middle.x + Math.sin(around) * Math.cos(up) * away,
        middle.y + Math.sin(up) * away,
        middle.z + Math.cos(around) * Math.cos(up) * away,
      );
      camera.near = 0.1;
      camera.lookAt(middle);
    } else if (isReturn && view === "ground" && now.height < 45_000) {
      const { x } = sea!.vessel.ship.position;
      const from = new Vector3(x + 30, FREEBOARD + 5 - now.height, 78);
      const away = from.distanceTo(target);
      const fit = (Math.atan((tall * 1.05) / shift.room / away) * 2) / RADIANS;
      camera.fov = clamp(clamp(fit, 0.8, 62) * zoom, 0.5, 80);
      camera.near = clamp(away * 0.2, 0.5, 40);
      camera.position.copy(from);
      camera.lookAt(target);
    } else if (view === "ground" && now.height < 45_000) {
      const from = new Vector3(
        700 - now.distance * 0.8,
        3 - now.height,
        2_100 + now.height * 0.6,
      );
      const away = from.distanceTo(target);
      camera.fov = clamp(
        (Math.atan((tall * 0.85) / shift.room / away) * 2) / RADIANS,
        0.5,
        34,
      );
      camera.fov = clamp(camera.fov * zoom, 0.3, 60);
      camera.near = away * 0.8;
      camera.position.copy(from);
      // Following it overhead, the camera turns along with the rocket.
      const nose = new Vector3(0, 1, 0).applyQuaternion(all.root.quaternion);
      camera.up.lerp(nose, clamp((now.height - 800) / 2_500)).normalize();
      camera.lookAt(target);
    } else if (view === "board" && !isGone) {
      camera.fov = clamp(62 * zoom ** 0.5, 34, 92);
      const turn = all.root.quaternion;
      const high = length * 0.26;
      const out = all.half / 1.85;
      camera.position.copy(new Vector3(4.6 * out, high, 3.2 * out).applyQuaternion(turn));
      camera.position.y += anchor;
      const aim = new Vector3(6 * out, high - 60 * out, -8 * out).applyQuaternion(turn);
      camera.up.copy(new Vector3(1, 0, 0).applyQuaternion(turn));
      camera.lookAt(aim.x, aim.y + anchor, aim.z);
    } else {
      camera.fov = 32;
      const up = clamp(spin.up + lift, -0.5, 1.35);
      const away = far * zoom;
      camera.position.set(
        Math.sin(spin.around) * Math.cos(up) * away,
        target.y + Math.sin(up) * away,
        Math.cos(spin.around) * Math.cos(up) * away,
      );
      // Never below the ground, and never inside the rocket.
      camera.position.y = Math.max(camera.position.y, 2 - now.height);
      camera.near = clamp(away * 0.02, 0.05, 2);
      camera.lookAt(target);
    }
    // The noise shakes everything close by. Higher up there is no air to carry it.
    if (shakes && now.thrust > 0 && state.isLit && !state.ending) {
      const strength =
        (view === "board" ? 0.05 : view === "ground" ? 0 : 0.0011 * far) *
        clamp(now.air * 1.5) *
        clamp((state.time + 2.4) / 2) *
        mix(1, 0.3, clamp(now.height / 3_000));
      camera.position.x += strength * Math.sin(clock * 61) * Math.sin(clock * 13.7);
      camera.position.y += strength * Math.sin(clock * 53 + 1) * Math.sin(clock * 17.3);
    }
    const side = view === "board" ? 0 : shift.x;
    camera.setViewOffset(
      width,
      height,
      -side * width,
      (view === "board" ? 0 : shift.y) * height,
      width,
      height,
    );
    camera.updateProjectionMatrix();
  }

  function burning(state: FlightState, now: Reading, seconds: number) {
    const all = ship!;
    const { deck, room, size, run } = base!;
    const isOver = Boolean(state.ending);
    // Thin air lets the gas fly apart, so the flame gets wide and faint.
    const spread = 0.9 * (1 - now.air) ** 5;
    const show = (piece: Piece, power: number) => {
      for (const { flame, long } of piece.flames) {
        // On the pad the trench bends the fire away before it is at its full length.
        const free = (now.height + room) / long;
        flame.burn(
          power * mix(0.55, 1, clamp(now.air * 1.6)),
          clock,
          spread,
          Math.min(1, free),
        );
      }
    };
    const isOn = state.isLit && !isOver && state.time > -2.6;
    const ramp = clamp((state.time + 2.6) / 1.6);
    all.stages.forEach((piece, i) => {
      const lit = i === state.stage && state.isBurning && state.wait <= 0 && !isReturn;
      const isLast = isLeaving && i === state.stage;
      const last = isLast ? during(showed, 0.4, 1.2) : 0;
      show(piece, isOn && lit ? Math.max(0.0, state.throttle) * ramp : last);
    });
    const solid = isOn && state.time >= 0 && state.hasBoosters && state.boosterFuel > 0;
    for (const piece of all.boosters) if (!isOver) show(piece, solid ? 1 : 0);
    const back = new Vector3(0, -length / 2 - 4 * size, 0);
    back.applyQuaternion(all.root.quaternion);
    fire.position.set(back.x, anchor + back.y, 5 * size);
    fire.distance = 220 * size;
    const power = isOn && now.thrust > 0 ? (solid ? 1.5 : 0.9) * state.throttle : 0;
    fire.intensity =
      power *
      ramp *
      9_000 *
      size ** 1.4 *
      clamp(now.air * 3) *
      (0.93 + 0.07 * Math.sin(clock * 53) * Math.sin(clock * 31));

    // Water starts just before the engines, and runs until the rocket is gone.
    const wants =
      state.isLit && state.time > -3.6 && now.height < 900 * size && !isOver && !isReturn;
    water += ((wants ? 1 : 0) - water) * near(seconds, wants ? 1.8 : 0.9);
    waterTime += seconds;
    base!.deluge.run(water, waterTime, mix(0.3, 1, sky.day));

    // Close to the speed of sound damp air turns into a cloud around the rocket.
    const mach = now.speed / 315;
    const damp =
      clamp(1 - Math.abs(mach - 1.02) / 0.16) * clamp((now.air - 0.12) * 4) * 0.85;
    vapour.visible = damp > 0.01 && !isOver;
    if (vapour.visible) {
      const middle = new Vector3(0, length * 0.2, 0).applyQuaternion(all.root.quaternion);
      vapour.position.set(middle.x, anchor + middle.y, 0);
      vapour.quaternion.copy(all.root.quaternion);
      const wide = all.half * 5.4;
      vapour.scale.set(wide, wide * 1.3, wide);
      burn(vapour, damp, clock);
    }
    lamps.forEach((lamp, i) => {
      lamp.position.set((i ? 1 : -1) * 44 * size, deck + 22 * size - now.height, run);
      lamp.intensity = (1 - sky.day) * 900 * size ** 1.5;
    });
    base!.lamps.emissiveIntensity = mix(9, 0.25, sky.day);
    const [lights, panes] = base!.glows;
    lights.emissiveIntensity = mix(9, 0.1, sky.day);
    panes.emissiveIntensity = mix(1.3, 0, sky.day);
  }

  /** The legs and fins of the main stage, its own flames, and the sea with the ship. */
  function comeBack(back: Return, state: FlightState, now: Reading) {
    const { gear, one, three, soot } = ship!.landing!;
    if (soot) {
      // The fire of its own engines and the hot air turn the hull black.
      soot.visible = back.burnt > 0.01;
      (soot.material as MeshStandardMaterial).opacity = back.burnt;
    }
    const lean = back.steer * 0.35;
    gear.setLegs(during(back.legs, 0, 1));
    gear.setFins(during(back.fins, 0, 1), [lean, lean, -lean, -lean]);
    const spread = 0.9 * (1 - now.air) ** 5;
    const power = state.ending ? 0 : state.throttle * mix(0.6, 1, clamp(now.air * 1.6));
    // The deck stops the fire.
    const room = clamp((back.height + 6) / 24, 0.18, 1);
    one.burn(back.engines === 1 ? power : 0, clock, spread, room);
    three.burn(back.engines === 3 ? power : 0, clock, spread, 1);

    const { water: sheet, vessel } = sea!;
    // From high up the sea of the sky picture is enough. Waves only show close by.
    const seen = clamp((1_100 - now.height) / 700);
    vessel.ship.visible = now.height < 6_000;
    sheet.mesh.visible = seen > 0;
    if (!vessel.ship.visible) return;
    vessel.ship.position.set(back.ship, FREEBOARD - now.height, 0);
    vessel.ship.rotation.set(
      (heightAt(0, 20, clock) - heightAt(0, -20, clock)) * 0.006,
      0,
      (heightAt(30, 0, clock) - heightAt(-30, 0, clock)) * 0.004,
    );
    sheet.mesh.position.set(back.ship, -now.height, 0);
    const { deep, shallow, horizon, zenith, sun: glint } = sheet.mesh.material.uniforms;
    const light = mix(0.1, 1, sky.day);
    deep.value.set("#0a3350").multiplyScalar(light);
    shallow.value.set("#2a7f96").multiplyScalar(light);
    horizon.value.set("#7ba6c6").multiplyScalar(light);
    zenith.value.set("#2f6097").multiplyScalar(light);
    glint.value.copy(sky.sun);
    sheet.set({ seen, seconds: clock, body: [vessel.half, vessel.wide * 2, 0.8] });
    vessel.lamps.emissiveIntensity = mix(9, 0.6, sky.day);
  }

  /** The middle of a part in the rocket, and how far it sticks out. */
  function partAt(part: PartId) {
    const all = ship!;
    const pieces = [...all.stages, all.cargo, ...all.boosters].filter(
      (piece) => piece.part === part,
    );
    if (!pieces.length) {
      return { y: all.stages[0].top * 0.2, out: all.half };
    }
    const low = Math.min(...pieces.map((one) => one.bottom + one.group.position.y));
    const high = Math.max(...pieces.map((one) => one.top + one.group.position.y));
    return {
      y: mix(low, high, part === "outside" ? 0.18 : 0.5),
      out: part === "outside" ? all.reach : all.half,
    };
  }

  /** A small picture of each cargo, for the cards you choose from. */
  function portrait(cargo: CargoId): string | undefined {
    if (!built) return;
    const [w, h] = [300, 210];
    const small = new Scene();
    small.environment = scene.environment;
    small.environmentIntensity = 0.75;
    const key = new DirectionalLight("#fff0dc", 3.4);
    key.position.set(5, 6, 8);
    const design: Design = { ...built, width: "standard", cargo };
    const { free: thing, open, middle, size } = makePayload(yard.kit, design, 0, 1.85);
    open(cargo === "cubes" ? 2.6 : 20);
    thing.position.y = -middle;
    const holder = new Group();
    holder.add(thing);
    holder.rotation.set(0.12, -0.5, cargo === "capsule" ? -0.35 : -0.75);
    small.add(key, holder);
    const eye = new PerspectiveCamera(26, w / h, 0.1, 200);
    eye.position.set(0, size * 0.22, size * (cargo === "cubes" ? 1.35 : 1.85));
    eye.lookAt(0, 0, 0);
    const ratio = renderer!.getPixelRatio();
    renderer!.setViewport(0, 0, w / ratio, h / ratio);
    renderer!.render(small, eye);
    const picture = document.createElement("canvas");
    [picture.width, picture.height] = [w, h];
    // The lower left corner of the canvas holds the small picture for a moment.
    picture.getContext("2d")?.drawImage(canvas, 0, canvas.height - h, w, h, 0, 0, w, h);
    renderer!.setViewport(0, 0, width, height);
    discard(holder);
    onChange();
    return picture.toDataURL("image/png");
  }

  return {
    setDesign,
    setReturn,
    portrait,
    /** Whether the rocket still stands in the workshop. */
    setBuilding(value: boolean) {
      if (isBuilding === value) return;
      isBuilding = value;
      zoomTo = 1;
      wish = { around: -0.5, up: 0.05 };
      if (!value) apartTo = 0;
    },
    setApart(value: boolean) {
      apartTo = value ? 1 : 0;
      onChange();
    },
    choose(part: PartId | undefined) {
      chosen = part;
      onChange();
    },
    setHour(hour: Hour) {
      sky.hour = hour;
      onChange();
    },
    /** Above 1 is further away. */
    zoom(by: number) {
      const [low, high] = isBuilding ? ZOOM.build : ZOOM.flight;
      zoomTo = clamp(zoomTo * by, low, high);
      onChange();
    },
    /** The part of the rocket at a point of the picture, from 0 to 1 both ways. */
    pick(x: number, y: number): PartId | undefined {
      if (!ship) return;
      caster.setFromCamera(new Vector2(x * 2 - 1, 1 - y * 2), camera);
      const [hit] = caster.intersectObject(ship.root, true);
      for (let thing = hit?.object as Object3D | null; thing; thing = thing.parent) {
        if (thing.userData.part) return thing.userData.part as PartId;
      }
      return;
    },
    /** Where on the screen a part is, in pixels. */
    spot(part: PartId) {
      const { y, out } = partAt(part);
      const side = new Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
      const at = new Vector3(0, base!.deck + y, 0).addScaledVector(side, out * 1.05);
      at.project(camera);
      return { x: ((at.x + 1) / 2) * width, y: ((1 - at.y) / 2) * height };
    },
    /** Where the free part of the screen is: its middle, and how much of the height it has. */
    setRoom(x: number, y: number, room: number) {
      if (!shiftTo) shift = { x, y, room };
      shiftTo = { x, y, room };
    },
    turn(across: number, up: number) {
      isHeld = true;
      wish = {
        around: wish.around - across,
        up: clamp(wish.up + up, -0.12, 1.25),
      };
    },
    letGo() {
      isHeld = false;
    },
    resize() {
      [width, height] = [canvas.clientWidth || 1, canvas.clientHeight || 1];
      const ratio = Math.min(
        window.devicePixelRatio || 1,
        1.75,
        Math.sqrt(3_000_000 / (width * height)),
      );
      renderer.setPixelRatio(ratio);
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
    },
    /** `seconds` is the time of the flight that went by, `real` that of the visitor. */
    draw(
      state: FlightState,
      now: Reading,
      seconds: number,
      real: number,
      view: View,
      sways: boolean,
      /** Without any motion that the flight itself does not need. */
      isCalm: boolean,
      /** Seconds since the cargo was let go. */
      since: number,
      back?: Return,
    ) {
      if (!ship || isReturn !== Boolean(back)) return;
      showed = since;
      const isOnPad = !state.hasLeft && !state.ending;
      const idle = isCalm || !isOnPad ? 0 : real;
      clock += Math.min(seconds, real * 2) || idle;
      if (sways) wish.around += real * 0.04;
      if (back) {
        // The numbers count from its feet, the picture from the middle of the stage.
        const lean = state.tilt * RADIANS;
        const { foot } = ship.landing!;
        const low = mix(ship.stages[0].bottom, foot, clamp(back.legs));
        const high = (centre - low) * Math.cos(lean) + 1.85 * Math.abs(Math.sin(lean));
        now.height = back.height + high - anchor + FREEBOARD;
      }
      if (freed) {
        const pace = built!.cargo === "cubes" ? 0 : 0.75;
        ship.payload.open(since - 0.6);
        ship.cargo.group.position
          .copy(freed.from)
          .addScaledVector(freed.way, pace * since);
      }
      place(state, now, isCalm && isBuilding ? 9 : real, view, !isCalm && seconds > 0);
      change(state, now);
      const dx = -(now.distance - before.distance);
      const dy = -(now.height - before.height);
      before = { height: now.height, distance: now.distance };
      breathe(state, now, seconds, dx, dy);
      drift(seconds || idle, now, isOnPad);
      smoke.update(seconds || idle, dx, dy, -now.height, sky.sun, mix(0.16, 1, sky.day));
      burning(state, now, seconds || idle);
      if (back) comeBack(back, state, now);

      // What came off no longer has engines, so the rocket flies away from it.
      const pull = new Vector3(0, -1, 0)
        .applyQuaternion(ship.root.quaternion)
        .multiplyScalar(state.ending ? 0 : now.thrust / now.mass);
      if (now.wind > 50 && !state.ending) pull.multiplyScalar(1.5);
      if ((state.ending === "broken" || state.ending === "crash") && now.air > 0.01) {
        pull.y -= 9.8;
      }
      for (let i = loose.length - 1; i >= 0; i--) {
        const one = loose[i];
        one.age += seconds;
        one.speed.addScaledVector(pull, seconds);
        one.thing.position.addScaledVector(one.speed, seconds);
        const turn = one.turn.clone();
        turn.multiplyScalar(
          seconds * clamp((one.age - one.calm) / 2 + Number(!one.calm)),
        );
        const angle = turn.length();
        if (angle > 0) {
          // It tumbles around its own middle and not around the foot of the rocket.
          const { quaternion, position } = one.thing;
          position.add(one.middle.clone().applyQuaternion(quaternion));
          quaternion.multiply(new Quaternion().setFromAxisAngle(turn.normalize(), angle));
          position.sub(one.middle.clone().applyQuaternion(quaternion));
        }
        const floor = -now.height - 5;
        if (one.thing.position.y < floor) {
          one.thing.position.y = floor;
          if (state.ending === "crash") {
            one.speed.set(0, 0, 0);
            one.turn.set(0, 0, 0);
          }
        }
        if (one.thing.position.length() > 5_000) {
          one.thing.removeFromParent();
          loose.splice(i, 1);
        }
      }

      const thin = clamp(now.air * 1.4);
      const target = new Vector3(0, anchor, 0);
      // The cargo opens some time later, on the side of Earth where the Sun shines.
      const { hour } = sky;
      if (freed) sky.hour = "day";
      sky.update(camera, now.height, now.distance, clock);
      sky.hour = hour;
      const { day, low } = sky;
      sun.position.copy(target).addScaledVector(sky.sun, 420);
      sun.target.position.copy(target);
      // Close to the horizon the sunlight comes through a lot of air: weak and orange.
      sun.color.set("#fff0dc").lerp(new Color("#ff8f4c"), low * thin);
      sun.intensity = mix(3.9, mix(3.2, 1.5, low), thin) * mix(0.02, 1, day);
      dome.color.set("#33507c").lerp(new Color("#a9c4e8"), thin);
      dome.groundColor.set("#5b86c0").lerp(new Color("#75715f"), thin);
      dome.intensity = mix(0.5, 0.85, thin) * mix(0.14, 1, day);
      fill.intensity = mix(0.1, 0.14, day);
      scene.environmentIntensity = mix(0.3, 0.55, thin) * mix(0.16, 1, day);
      // Damp air makes what is far away paler. Higher up there is none.
      haze.color.set("#0c1420").lerp(new Color("#a9c1d6"), day);
      haze.color.lerp(new Color("#d9a27c"), low * day * 0.6);
      haze.density =
        Math.min(2.2e-4, 0.35 / camera.position.distanceTo(target)) *
        clamp(1 - now.height / 4_000);
      renderer.render(scene, camera);
    },
    stop() {
      drop();
      sky.dispose();
      clear(scene);
      scene.environment?.dispose();
      renderer.dispose();
    },
  };
}

export type Stage = NonNullable<ReturnType<typeof makeStage>>;
