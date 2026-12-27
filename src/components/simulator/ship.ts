import {
  BoxGeometry,
  type BufferGeometry,
  CylinderGeometry,
  Group,
  LatheGeometry,
  Mesh,
  type MeshStandardMaterial,
  TorusGeometry,
  Vector2,
} from "three";
import {
  buildRocket,
  cargos,
  type Design,
  type Fuel,
  canLand,
  type Paint,
  realOf,
  shapeOf,
} from "@/lib/simulator/parts";
import { makeWord, ringOf } from "../rockets/rocket-model";
import { Flame } from "../stage/flame";
import { Gear } from "../stage/falcon-model";
import { bar, bell, hoop, Kit, lathe, lid, merge, tube } from "../stage/kit";
import { makePayload, type Payload } from "./payload";
import { makeReal } from "./real-ship";

const colours: Record<Paint, { hull: string; isMetal?: true; word: string }> = {
  white: { hull: "#eef0f1", word: "#1d2126" },
  orange: { hull: "#b5622c", word: "#f4efe6" },
  steel: { hull: "#c3c9cd", isMetal: true, word: "#22262b" },
  black: { hull: "#202327", word: "#e9ecee" },
};

/** The parts you can choose in the workshop. */
export type PartId = "cargo" | "upper" | "main" | "outside";

export interface Piece {
  group: Group;
  part: PartId;
  /** The lowest and highest point, from the bottom of the rocket. */
  bottom: number;
  top: number;
  flames: { flame: Flame; long: number }[];
}

export interface Ship {
  root: Group;
  stages: Piece[];
  boosters: Piece[];
  nose: Piece[];
  cargo: Piece;
  payload: Payload;
  /** What a main stage with legs needs on the way back. */
  landing?: { gear: Gear; one: Flame; three: Flame; foot: number; soot?: Mesh };
  /** The small rocket on top of a crew ship that pulls it away in danger. */
  tower?: Piece;
  tall: number;
  /** From the middle to the outside, boosters included. */
  reach: number;
  /** Half the width of the main stage. */
  half: number;
}

const ring = (count: number, turn: number) =>
  Array.from({ length: count }, (_, i) => turn + (i * 2 * Math.PI) / count);

/** Makes the rocket of a design. Every part that can come off is a group of its own. */
export class ShipYard {
  readonly kit = new Kit();

  build(design: Design): Ship {
    const { kit } = this;
    const rocket = buildRocket(design);
    const shape = shapeOf(design);
    const { half, scale, long } = shape;
    const { trim } = design;
    const root = new Group();
    const look = colours[design.paint];
    const metalLook = { metal: 0.9, rough: 0.34, dents: 0.09 };
    const hull = kit.paint(look.hull, look.isMetal ? metalLook : { rough: 0.42 });
    const white = kit.paint("#eceeef", { rough: 0.42 });
    const dark = kit.paint("#17191c", { rough: 0.62 });
    const metal = kit.paint("#7d838a", { metal: 0.85, rough: 0.42 });
    const bells = kit.paint("#4b4f55", { metal: 0.9, rough: 0.38, dents: 0.05 });
    const line = kit.paint(shade(look.hull), look.isMetal ? metalLook : {});

    const add = (
      piece: Piece,
      material: MeshStandardMaterial,
      ...parts: BufferGeometry[]
    ) => {
      const mesh = new Mesh(merge(parts), material);
      mesh.castShadow = mesh.receiveShadow = true;
      piece.group.add(mesh);
    };
    const start = (part: PartId, bottom: number, top: number): Piece => {
      const group = new Group();
      group.userData.part = part;
      root.add(group);
      return { group, part, bottom, top, flames: [] };
    };
    const joints = (radius: number, from: number, to: number) => {
      const count = Math.max(2, Math.round((to - from) / (3.2 * scale)));
      return Array.from({ length: count - 1 }, (_, i) =>
        hoop(radius, from + ((to - from) * (i + 1)) / count, 0.022 * scale),
      );
    };
    const light = (
      piece: Piece,
      fuel: Fuel | "solid",
      radius: number,
      far: number,
      at: [number, number, number],
      jets?: { count: number; ring: number; size: number; middle?: boolean },
    ) => {
      const flame = new Flame({ fuel, radius, long: far, jets });
      flame.mesh.position.set(...at);
      flame.mesh.visible = false;
      flame.mesh.renderOrder = 5;
      piece.group.add(flame.mesh);
      piece.flames.push({ flame, long: far });
    };
    /** Bells in a circle, with one in the middle when the number is odd, and their fire. */
    const engines = (
      piece: Piece,
      count: number,
      radius: number,
      high: number,
      y: number,
      fuel: Fuel,
      far: number,
    ) => {
      const isRing = count > 1;
      const hasMiddle = count > 3 && count % 2 === 1;
      const around = hasMiddle ? count - 1 : count;
      const wide =
        radius * (count === 1 ? 1.16 : count <= 3 ? 0.8 : count <= 5 ? 0.66 : 0.52);
      const out = isRing ? radius - wide / 2 - 0.02 * scale : 0;
      const parts = [ringOf(around, out, wide, high).translate(0, y, 0)];
      if (hasMiddle) parts.push(ringOf(1, 0, wide, high).translate(0, y, 0));
      add(piece, bells, ...parts);
      // The rims catch the light.
      const rims = ring(isRing ? around : 1, Math.PI / 4).map((angle) =>
        hoop(wide / 2, y + 0.02, 0.022 * scale).translate(
          Math.cos(angle) * out,
          0,
          Math.sin(angle) * out,
        ),
      );
      add(piece, metal, ...rims, hoop(radius * 0.9, y + high * 0.86, 0.05 * scale));
      light(
        piece,
        fuel,
        isRing ? (out + wide / 2) * 1.12 : wide / 2,
        far,
        [0, y + 0.06 * scale, 0],
        isRing
          ? { count: around, ring: out, size: wide / 2, middle: hasMiddle }
          : undefined,
      );
    };

    const pieces: Piece[] = [];
    let landing: Ship["landing"];
    let y = 0;
    const id = realOf(design);
    const real = id && makeReal(id, kit);
    /** Two flames for the way back: one engine, or three in a row. */
    const landingFire = (piece: Piece, y: number) =>
      [1, 3].map((count) => {
        const flame = new Flame({
          fuel: design.main.fuel,
          radius: count > 1 ? 1.2 : 0.46,
          long: count > 1 ? 30 : 24,
          jets: count > 1 ? { count: 3, ring: 0.8, size: 0.44 } : undefined,
        });
        flame.mesh.position.y = y;
        flame.mesh.visible = false;
        piece.group.add(flame.mesh);
        return flame;
      });
    real?.stages.forEach(({ group, bottom, top, fire }, i) => {
      const piece = start(i ? "upper" : "main", bottom, top);
      piece.group.add(group);
      const { engines: count } = rocket.stages[i];
      const isExtra = rocket.stages[i].name === "extra";
      const far = (i ? (isExtra ? 9 : 17) : 17 + Math.sqrt(count) * 9) * scale;
      const fuel = isExtra ? "hydrogen" : i ? design.upper.fuel : design.main.fuel;
      light(piece, fuel, fire.radius, far, [0, fire.y, 0], fire.jets);
      if (!i && real.gear && canLand(design)) {
        const [one, three] = landingFire(piece, 0.06);
        landing = { gear: real.gear, one, three, foot: -2.55, soot: real.soot };
      }
      pieces.push(piece);
      y = top;
    });
    const made = real ? [] : rocket.stages;
    made.forEach((stage, i) => {
      const top = y + stage.tall;
      if (i === 0) {
        const piece = start("main", y, top);
        const bell2 = 1.9 * long;
        const skirt = y + bell2;
        const tank = skirt + 1.7 * long;
        // The wall between two stages stays with the lower one and hides the engine above it.
        const wall = 2.6 * long;
        add(piece, dark, tube(half + 0.05 * scale, skirt, tank), lid(half, skirt + 0.06));
        add(piece, hull, tube(half, tank, top));
        add(piece, line, ...joints(half + 0.004 * scale, tank, top));
        add(piece, trim === "saturn" ? white : dark, tube(half * 1.006, top, top + wall));
        add(piece, white, lid(half * 0.97, top - 0.02));
        // Cables and pipes run along the outside, under a cover.
        const runs = [0.9, Math.PI + 0.6].map((angle) =>
          new BoxGeometry(0.34 * scale, top - tank - 0.6 * long, 0.16 * scale)
            .translate(0, (tank + top) / 2, half + 0.05 * scale)
            .rotateY(angle),
        );
        add(piece, line, ...runs);
        const far = (17 + Math.sqrt(stage.engines) * 9) * scale;
        engines(piece, stage.engines, half * 0.96, bell2, y, design.main.fuel, far);
        if (canLand(design)) {
          const gear = new Gear(kit, piece.group, skirt + 0.2, top - 1);
          const [one, three] = landingFire(piece, y + 0.06);
          // The feet stand 2.55 m lower than the joint of the legs.
          landing = {
            gear,
            one,
            three,
            foot: skirt + 0.2 - 4.45,
          };
        }
        if (trim === "saturn") {
          this.addMoonLook(add, piece, half, skirt, tank, top);
        } else {
          piece.group.add(
            makeWord({
              text: "APOGEE",
              y: (tank + top) / 2 + scale,
              size: Math.min(1.5 * scale, (top - tank) / 9),
              radius: half,
              colour: look.word,
              angle: 8,
            }),
          );
        }
        pieces.push(piece);
      } else {
        const isExtra = stage.name === "extra";
        const piece = start("upper", y, top);
        const radius = isExtra ? shape.third : half;
        const high = (isExtra ? 0.9 : 2.3) * long;
        const base = y + high;
        const cone = isExtra ? 0 : shape.neck;
        const next = isExtra ? radius : half - shape.neck / 1.5;
        const isPlain = design.width === "giant" || !isExtra;
        const paint = !isPlain
          ? kit.paint("#c9a24a", { metal: 0.75, rough: 0.4, dents: 0.3 })
          : design.paint === "orange"
            ? white
            : hull;
        const body = [tube(radius, base, top - cone), lid(radius, base)];
        if (cone) body.push(tube(radius, top - cone, top, next));
        add(piece, paint, ...body, lid(next, top - 0.03));
        add(piece, line, ...joints(radius + 0.004 * scale, base, top - cone));
        const fuel = isExtra ? "methane" : design.upper.fuel;
        const far = (isExtra ? 9 : 17) * scale;
        engines(piece, stage.engines, radius * 0.72, high, y, fuel, far);
        if (isExtra) {
          // It stands on a ring that stays behind.
          add(pieces[1], metal, tube(radius * 0.97, y - 0.2 * long, base - 0.02));
        }
        if (trim === "saturn") {
          add(piece, dark, tube(radius * 1.004, base, base + 1.6));
        }
        pieces.push(piece);
      }
      y = top;
    });

    const { hasNose } = cargos[design.cargo];
    const cargo = start("cargo", y, y + shape.cargoTall);
    const below =
      real?.neck ?? (design.extra && !hasNose ? shape.third : half - shape.neck / 1.5);
    const payload = makePayload(kit, design, y, below);
    cargo.group.add(payload.free);
    // The holder stays on the last stage when the cargo flies away.
    pieces.at(-1)!.group.add(payload.stays);
    const tower = design.cargo === "moonship" ? this.addTower(add, start, y) : undefined;

    const nose: Piece[] = [];
    const own = real?.nose;
    if (hasNose && own && own.radius * 1.06 >= cargos[design.cargo].wide / 2) {
      for (const half of own.halves) {
        const shell = start("cargo", own.bottom, own.top);
        shell.group.add(half);
        nose.push(shell);
      }
    } else if (hasNose) {
      const tall = shape.cargoTall;
      const low = y - (design.extra && !real ? shape.thirdTall : 0);
      const straight = y + tall * 0.46;
      const curve: [number, number][] = [
        [Math.min(real?.neck ?? half, shape.nose), low],
        [shape.nose, low + 1.3 * long],
        [shape.nose, straight],
        ...Array.from({ length: 26 }, (_, i): [number, number] => {
          const t = (i + 1) / 26;
          return [
            shape.nose * Math.sqrt(Math.max(0, 1 - t ** 1.85)),
            straight + (y + tall - straight) * t,
          ];
        }),
      ];
      const cover = design.paint === "black" ? kit.paint("#26292d", {}) : white;
      for (const side of [0, 1]) {
        const shell = start("cargo", low, y + tall);
        add(shell, cover, halfLathe(curve, side));
        add(
          shell,
          kit.paint("#9ba1a6"),
          new TorusGeometry(shape.nose + 0.004, 0.024 * scale, 5, 40, Math.PI)
            .rotateX(Math.PI / 2)
            .rotateY(side ? 0 : Math.PI)
            .translate(0, straight, 0),
        );
        nose.push(shell);
      }
    }

    const boosters: Piece[] = [];
    const { tall: high, wide } = shape.booster;
    for (const { group, angle, top, fire } of real?.boosters ?? []) {
      const piece = start("outside", 0, top);
      piece.group.add(group);
      piece.group.userData.angle = angle;
      light(piece, "solid", fire.radius, 32 * scale, [fire.x ?? 0, fire.y, 0]);
      boosters.push(piece);
    }
    if (!real)
      for (const angle of ring(
        design.boosters,
        design.boosters === 4 ? Math.PI / 4 : 0,
      )) {
        const piece = start("outside", 0, high);
        const inner = new Group();
        const r = wide / 2;
        const s = high / 17;
        const part: Piece = { ...piece, group: inner };
        const cap = high - 3 * s;
        add(part, white, tube(r, 1.6 * s, cap));
        const point = Array.from({ length: 17 }, (_, k): [number, number] => {
          const t = k / 16;
          return [r * Math.sqrt(1 - t ** 1.8), cap + 3 * s * t];
        });
        add(part, white, lathe(point, 48));
        add(part, kit.paint("#9ba1a6"), ...joints(r + 0.004, 1.6 * s, cap));
        add(
          part,
          dark,
          tube(r * 1.02, 1.6 * s, 2.3 * s),
          tube(r * 1.015, cap - 0.5 * s, cap),
        );
        add(part, bells, bell(1.6 * r, 1.75 * s, 0));
        add(
          part,
          metal,
          new BoxGeometry(0.9 * scale, 0.24 * s, 0.3 * scale).translate(-r, 3.4 * s, 0),
          new BoxGeometry(0.9 * scale, 0.24 * s, 0.3 * scale).translate(-r, cap - s, 0),
          bar([r * 0.72, 2 * s, r * 0.72], [r * 0.72, cap, r * 0.72], 0.09 * scale),
        );
        light(part, "solid", 0.84 * r, 32 * scale, [0, 0.1, 0]);
        const away = half + r + 0.22 * scale;
        inner.position.set(Math.cos(angle) * away, 0, Math.sin(angle) * away);
        inner.rotation.y = -angle;
        piece.group.add(inner);
        piece.group.userData.angle = angle;
        piece.flames = part.flames;
        boosters.push(piece);
      }
    return {
      root,
      stages: pieces,
      boosters,
      nose,
      cargo,
      payload,
      landing,
      tower,
      tall: Math.max(cargo.top, ...nose.map(({ top }) => top)),
      reach: real?.reach ?? half + (design.boosters ? wide + 0.2 * scale : 0),
      half: real?.half ?? half,
    };
  }

  /** The black blocks that showed how a Moon rocket rolled, and the fins at its foot. */
  private addMoonLook(
    add: (piece: Piece, paint: MeshStandardMaterial, ...parts: BufferGeometry[]) => void,
    piece: Piece,
    half: number,
    skirt: number,
    tank: number,
    top: number,
  ) {
    const { kit } = this;
    const black = kit.paint("#1b1d20", { rough: 0.55 });
    const patch = (from: number, to: number, turn: number) =>
      new CylinderGeometry(
        half * 1.004,
        half * 1.004,
        to - from,
        24,
        1,
        true,
        turn,
        Math.PI / 4,
      ).translate(0, (from + to) / 2, 0);
    const blocks = ring(4, 0).flatMap((turn) => [
      patch(tank, tank + (top - tank) * 0.3, turn),
      patch(tank + (top - tank) * 0.62, tank + (top - tank) * 0.78, turn + Math.PI / 4),
    ]);
    add(piece, black, ...blocks);
    const feet = ring(4, Math.PI / 4).map((angle) =>
      tube(1.5, 0, 6.4, 0.12)
        .scale(1, 1, 0.8)
        .translate(0, skirt, half - 0.1)
        .rotateY(angle),
    );
    add(piece, kit.paint("#eceeef", { rough: 0.42 }), ...feet);
    const fins = ring(4, Math.PI / 4).map((angle) =>
      new CylinderGeometry(0.5, 2.6, 3.2, 4, 1)
        .scale(0.06, 1, 1)
        .translate(0, skirt + 1.4, half + 1.4)
        .rotateY(angle),
    );
    add(piece, kit.paint("#a9afb4", { metal: 0.6, rough: 0.45 }), ...fins);
  }

  /** The small rocket on top that pulls the crew away in danger. */
  private addTower(
    add: (piece: Piece, paint: MeshStandardMaterial, ...parts: BufferGeometry[]) => void,
    start: (part: PartId, bottom: number, top: number) => Piece,
    hold: number,
  ) {
    const { kit } = this;
    const tower = start("cargo", hold + 18.6, hold + 25);
    const legs = ring(4, Math.PI / 4).flatMap((angle) => {
      const [c, s] = [Math.cos(angle), Math.sin(angle)];
      return [
        bar([c * 0.55, hold + 18.4, s * 0.55], [c * 0.3, hold + 21, s * 0.3], 0.05),
        bar([c * 0.55, hold + 18.6, s * 0.55], [-s * 0.3, hold + 21, c * 0.3], 0.03),
      ];
    });
    add(tower, kit.paint("#7d838a", { metal: 0.85, rough: 0.42 }), ...legs);
    add(
      tower,
      kit.paint("#eceeef", { rough: 0.42 }),
      tube(0.36, hold + 21, hold + 24.3),
      tube(0.36, hold + 24.3, hold + 25, 0.03),
      tube(0.52, hold + 20.8, hold + 21.2, 0.36),
    );
    return tower;
  }
}

/** One half of a shell that opens like a clam. */
const halfLathe = (curve: [number, number][], side: number) =>
  new LatheGeometry(
    curve.map(([r, y]) => new Vector2(r, y)),
    28,
    side * Math.PI,
    Math.PI,
  );

function shade(colour: string) {
  const parts = [1, 3, 5].map((at) => parseInt(colour.slice(at, at + 2), 16));
  const isDark = parts[0] + parts[1] + parts[2] < 200;
  const next = parts.map((part) => Math.round(isDark ? part + 34 : part * 0.72));
  return `#${next.map((part) => part.toString(16).padStart(2, "0")).join("")}`;
}
