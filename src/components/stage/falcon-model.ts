import { BoxGeometry, ExtrudeGeometry, Group, type Mesh, Shape, Vector3 } from "three";
import { makeCoat } from "../rockets/liveries";
import { ringOf } from "../rockets/rocket-model";
import {
  add,
  bar,
  bell,
  groupIn,
  hoop,
  type Kit,
  lathe,
  lid,
  merge,
  mix,
  Rope,
  tube,
} from "./kit";

const R = 1.85;
export const SPLIT = 47.5;
/** How far below the hull the feet are, once the legs are out. */
export const FEET = 2.55;
const LEG = 9.1;

/** A steering fin: a frame filled with crossed bars, on an arm that can turn. */
function gridFin() {
  const [wide, long, deep] = [1.5, 1.65, 0.26];
  const parts = [
    new BoxGeometry(wide, deep, 0.05).translate(0, 0, 0.5),
    new BoxGeometry(wide, deep, 0.05).translate(0, 0, 0.5 + long),
    new BoxGeometry(0.05, deep, long).translate(-wide / 2, 0, 0.5 + long / 2),
    new BoxGeometry(0.05, deep, long).translate(wide / 2, 0, 0.5 + long / 2),
    new BoxGeometry(0.42, 0.34, 0.62).translate(0, 0, 0.22),
  ];
  // Crossed bars, cut off at the frame.
  const step = 0.3;
  const [x1, x2, z1, z2] = [-wide / 2, wide / 2, 0.5, 0.5 + long];
  for (const way of [1, -1]) {
    for (let at = -wide / 2 - long; at < wide / 2 + long; at += step) {
      const points: [number, number][] = [];
      const x = (z: number) => at + way * (z - z1);
      for (const z of [z1, z2]) if (x(z) >= x1 && x(z) <= x2) points.push([x(z), z]);
      for (const edge of [x1, x2]) {
        const z = z1 + (edge - at) * way;
        if (z > z1 && z < z2) points.push([edge, z]);
      }
      if (points.length < 2) continue;
      const [[ax, az], [bx, bz]] = points;
      const length = Math.hypot(bx - ax, bz - az);
      parts.push(
        new BoxGeometry(0.028, deep * 0.9, length)
          .rotateY(Math.atan2(bx - ax, bz - az))
          .translate((ax + bx) / 2, 0, (az + bz) / 2),
      );
    }
  }
  return merge(parts);
}

/** A landing leg: a long shell that lies against the hull and folds out like a tripod. */
function legShell() {
  const shape = new Shape();
  shape.moveTo(-0.98, 0);
  shape.lineTo(0.98, 0);
  shape.lineTo(0.8, 3.2);
  shape.lineTo(0.3, LEG - 0.2);
  shape.lineTo(-0.3, LEG - 0.2);
  shape.lineTo(-0.8, 3.2);
  const shell = new ExtrudeGeometry(shape, {
    depth: 0.16,
    bevelSize: 0.1,
    bevelThickness: 0.1,
    bevelSegments: 3,
  });
  return merge([
    shell,
    new BoxGeometry(0.26, LEG * 0.8, 0.24).translate(0, LEG * 0.45, 0.3),
  ]);
}

/** Four steering fins and four legs that fold out, for a stage that lands again. */
export class Gear {
  private fins: { fold: Group; steer: Group }[] = [];
  private legs: { fold: Group; strut: Rope; root: Vector3 }[] = [];

  /** `foot` is where the legs turn, and `high` where the fins sit. */
  constructor(kit: Kit, parent: Group, foot = 2, high = 44.6) {
    const steel = kit.paint("#5d646b", { metal: 0.92, rough: 0.33, plain: true });
    const titanium = kit.paint("#83898e", { metal: 0.85, rough: 0.42, plain: true });
    const black = kit.paint("#17191c", { rough: 0.42 });
    const fin = gridFin();
    const shell = legShell();
    for (let i = 0; i < 4; i++) {
      const side = groupIn(parent);
      side.rotation.y = Math.PI / 4 + (i * Math.PI) / 2;
      const fold = groupIn(side);
      fold.position.set(0, high, R + 0.05);
      const steer = groupIn(fold);
      add(steer, titanium, fin);
      add(side, steel, new BoxGeometry(0.62, 0.5, 0.2).translate(0, high, R + 0.04));
      this.fins.push({ fold, steer });

      const leg = groupIn(side);
      leg.position.set(0, foot, R + 0.06);
      add(leg, black, shell);
      add(
        leg,
        steel,
        lathe(
          [
            [0, -0.12],
            [0.62, -0.1],
            [0.62, 0.06],
            [0.2, 0.2],
          ],
          24,
        )
          .rotateX(-2.05)
          .translate(0, LEG - 0.05, 0.05),
        bar([-0.9, 0, 0], [0.9, 0, 0], 0.12),
      );
      const strut = new Rope("#3b4046", 0.14);
      strut.mesh.castShadow = true;
      side.add(strut.mesh);
      this.legs.push({ fold: leg, strut, root: new Vector3(0, foot + 8.9, R + 0.02) });
    }
    this.setFins(0, [0, 0, 0, 0]);
    this.setLegs(0);
  }

  /** `out` unfolds the fins. `steer` turns each of them around its own arm, in radians. */
  setFins(out: number, steer: readonly number[]) {
    this.fins.forEach(({ fold, steer: arm }, i) => {
      fold.rotation.x = mix(Math.PI / 2 - 0.02, 0, out);
      arm.rotation.z = steer[i] * out;
    });
  }

  setLegs(out: number) {
    const angle = mix(0, 2.08, out);
    for (const { fold, strut, root } of this.legs) {
      fold.rotation.x = angle;
      const knee = new Vector3(0, LEG * 0.86, 0.1)
        .applyEuler(fold.rotation)
        .add(fold.position);
      strut.mesh.visible = out > 0.03;
      strut.pull(root, knee);
    }
  }
}

/** Falcon 9 as it flew in December 2015. One unit is one metre. */
export class FalconModel {
  readonly first = new Group();
  readonly upper = new Group();
  readonly soot: Mesh;
  readonly gear: Gear;

  constructor(kit: Kit) {
    const { first, upper } = this;
    const white = kit.paint("#e9ebec", { rough: 0.38 });
    const line = kit.paint("#a3a9ae", { rough: 0.5 });
    const dark = kit.paint("#0e1012", { rough: 0.85, plain: true });
    const steel = kit.paint("#5d646b", { metal: 0.92, rough: 0.33, plain: true });
    const titanium = kit.paint("#83898e", { metal: 0.85, rough: 0.42, plain: true });

    // Nine engines: eight in a circle around one.
    add(first, steel, ringOf(8, 1.27, 0.94, 1.5), bell(0.94, 1.5, 0));
    add(first, titanium, ...[0.9, 1.25].flatMap((y) => hoop(0.29, y, 0.03)));
    add(
      first,
      dark,
      lid(R - 0.05, 1.42, 0.1),
      tube(R + 0.02, 1.05, 2.5),
      hoop(R + 0.02, 1.05, 0.05),
    );
    add(first, white, tube(R, 2.5, 41));
    add(first, white, tube(R + 0.002, 41, SPLIT));
    add(
      first,
      line,
      ...[2.5, 5.9, 9.3, 12.7, 16.1, 19.4, 22.8, 26.2, 29.6, 33, 36.4, 41, 47.45].map(
        (y) => hoop(R, y, 0.018),
      ),
    );
    add(first, dark, tube(R - 0.06, 41.1, SPLIT - 0.01), lid(R - 0.07, 41.2));
    add(first, steel, hoop(R - 0.03, SPLIT, 0.035));
    // Covers over the pipes and cables along the hull.
    add(
      first,
      line,
      new BoxGeometry(0.42, 38, 0.2).translate(0, 21.8, R + 0.06).rotateY(2.0),
      new BoxGeometry(0.24, 38, 0.14).translate(0, 21.8, R + 0.04).rotateY(-1.05),
    );
    first.add(
      makeCoat({
        from: 2.6,
        to: 47,
        radius: R + 0.004,
        paint: (b) => {
          b.word("SPACEX", 8, 27, 2.05, "#1f4f94");
          b.flag("us", 8, 38.6, 1.75);
          b.ribs(12.6, 13.1, 4, "rgb(30 34 40 / 0.22)");
          b.ribs(41.4, 47, 30, "rgb(30 34 40 / 0.16)");
        },
      }),
    );
    this.soot = makeCoat({
      from: 2.5,
      to: 47.4,
      radius: R + 0.014,
      paint: (b) => {
        b.soot(2.5, 29, 0.93, 91, 0.35);
        b.soot(2.5, 47, 0.4, 17, 0.4);
        // Cold fuel kept the ice on, so one part stays lighter.
        b.field(-180, 180, 13.2, 13.5, "rgb(20 20 22 / 0.35)");
      },
    });
    first.add(this.soot);

    this.gear = new Gear(kit, first);

    // Second stage, with one engine that has a very wide bell for thin air.
    add(upper, steel, bell(3.05, 4, SPLIT - 3.6, 0.13));
    add(
      upper,
      titanium,
      ...[0.6, 1.4, 2.3].map((y) => hoop(1.5 - y * 0.33, SPLIT - 3.6 + y, 0.03)),
    );
    add(upper, dark, lid(R - 0.05, SPLIT + 0.4), bell(0.8, 0.7, SPLIT + 0.1, 0.8));
    add(upper, white, tube(R, SPLIT, 57));
    add(upper, line, ...[47.55, 50.6, 53.8, 57].map((y) => hoop(R, y, 0.018)));
    add(
      upper,
      line,
      new BoxGeometry(0.36, 9, 0.18).translate(0, 52.3, R + 0.05).rotateY(2.0),
    );
    const nose = Array.from({ length: 30 }, (_, i) => {
      const share = i / 29;
      return [2.6 * Math.sqrt(1 - share ** 2.1), 64.2 + 5.8 * share] as const;
    });
    const cover = [[R, 57] as const, [2.6, 58.7] as const, ...nose];
    add(upper, white, lathe(cover));
    add(upper, line, hoop(2.6, 58.7, 0.02), hoop(2.605, 64.2, 0.014));
    // The line where the two halves meet.
    for (const side of [0.85, 0.85 + Math.PI]) {
      for (let i = 1; i < cover.length; i++) {
        const [a, b] = [cover[i - 1], cover[i]];
        add(
          upper,
          line,
          bar([a[0] + 0.01, a[1], 0], [b[0] + 0.01, b[1], 0], 0.022, 0.022, 5).rotateY(
            side,
          ),
        );
      }
    }
  }

  setFins(out: number, steer: readonly number[]) {
    this.gear.setFins(out, steer);
  }

  setLegs(out: number) {
    this.gear.setLegs(out);
  }
}
