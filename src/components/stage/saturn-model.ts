import {
  BoxGeometry,
  type BufferGeometry,
  CylinderGeometry,
  Group,
  LatheGeometry,
  Vector2,
} from "three";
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
  type Point,
  tube,
} from "./kit";
import { prism } from "./lander";

const R = 5.05;
const r3 = 3.3;
const red = "#b0242c";
const dark = "#15171a";
/** Where the parts come loose. */
export const SEAMS = { first: 42, second: 72.5, third: 85, craft: 93.5 };

/** Upright ribs around a hull, for the stiff rings between tanks. */
function ribs(radius: number, from: number, to: number, count: number, thick = 0.07) {
  const one = new BoxGeometry(thick, to - from, thick * 1.5).toNonIndexed();
  return merge(
    Array.from({ length: count }, (_, i) =>
      one
        .clone()
        .translate(0, (from + to) / 2, radius)
        .rotateY((i / count) * Math.PI * 2),
    ),
  );
}

/** The Apollo 11 rocket. One unit is one metre, and the engines start at 0. */
export class SaturnModel {
  readonly first = new Group();
  readonly second = new Group();
  readonly third = new Group();
  /** Four panels around the lander. They open like a flower and fly off. */
  readonly petals: Group[] = [];
  readonly cover = new Group();
  readonly craft = new Group();
  readonly tower = new Group();

  constructor(kit: Kit) {
    const white = kit.paint("#eceeee", { rough: 0.4 });
    const line = kit.paint("#a9adb0", { rough: 0.5 });
    const black = kit.paint(dark, { rough: 0.5 });
    const inside = kit.paint("#24272a", { rough: 0.8, plain: true });
    const engine = kit.paint("#5b5f63", { metal: 0.92, rough: 0.36, plain: true });
    const bright = kit.paint("#b9bec2", {
      metal: 0.92,
      rough: 0.26,
      dents: 0.22,
      plain: true,
    });
    const silver = kit.paint("#ccd1d4", { metal: 0.75, rough: 0.3, dents: 0.12 });
    const frost = kit.paint("#dfe3e4", { metal: 0.25, rough: 0.5 });

    this.makeFirst({ white, line, black, inside, engine, bright, frost });
    this.makeSecond({ white, line, black, inside, engine, frost });
    this.makeThird({ white, line, black, inside, engine, bright });
    this.makeCover({ white, line, inside });
    this.makeCraft({ white, line, black, engine, bright, silver });
  }

  private makeFirst(
    m: Record<
      "white" | "line" | "black" | "inside" | "engine" | "bright" | "frost",
      Paint
    >,
  ) {
    const { first } = this;
    // F-1 engines: a wide bell with a cuff of pipes, and the long extension below it.
    const places: [number, number][] = [
      [0, 0],
      ...[0, 1, 2, 3].map((i): [number, number] => {
        const angle = Math.PI / 4 + (i * Math.PI) / 2;
        return [Math.cos(angle) * 3.95, Math.sin(angle) * 3.95];
      }),
    ];
    for (const [x, z] of places) {
      add(
        first,
        m.engine,
        bell(3.7, 4.6, 0, 0.28).translate(x, 0, z),
        ...[0.05, 0.75, 1.45, 2.2].map((y) =>
          hoop(1.85 * (0.28 + 0.72 * (1 - y / 4.6) ** 0.58) + 0.03, y, 0.05).translate(
            x,
            0,
            z,
          ),
        ),
      );
      add(
        first,
        m.bright,
        hoop(1.42, 2.6, 0.17).translate(x, 0, z),
        new CylinderGeometry(0.62, 0.7, 1.3, 28).translate(x, 4.9, z),
        bar([x + 0.9, 3.5, z], [x + 0.5, 5.4, z], 0.22),
      );
      add(first, m.inside, bell(3.5, 4.4, 0.02, 0.24).translate(x, 0, z));
    }
    add(first, m.inside, lid(R - 0.1, 5.5, 0.2));
    // The skirt with half cones over the outer engines, and a fin on each of them.
    add(first, m.white, tube(R, 5.4, 22));
    for (let i = 0; i < 4; i++) {
      const angle = Math.PI / 4 + (i * Math.PI) / 2;
      const side = groupIn(first);
      side.rotation.y = -angle + Math.PI / 2;
      const cone = new LatheGeometry(
        [
          [2.35, 2.3],
          [2.28, 4.4],
          [1.35, 8.6],
          [0.12, 13.2],
        ].map(([r, y]) => new Vector2(r, y)),
        48,
      ).translate(0, 0, 4.0);
      add(side, i % 2 ? m.black : m.white, cone);
      const fin = (y: number, out: number, thick: number): Point[] => [
        [-thick, y, 5.4],
        [thick, y, 5.4],
        [thick * 0.35, y, out],
        [-thick * 0.35, y, out],
      ];
      add(side, m.white, prism(fin(2.6, 9.3, 0.2), fin(7.6, 6.7, 0.14)));
      add(side, m.line, bar([0, 2.6, 9.3], [0, 7.6, 6.7], 0.05));
    }
    // Two tanks with a ribbed ring in between.
    add(first, m.white, tube(R, 22, 26.6));
    add(first, m.line, ribs(R, 22.1, 26.5, 108));
    add(first, m.frost, tube(R, 26.6, 38.4));
    add(first, m.white, tube(R, 38.4, 42));
    add(first, m.line, ribs(R, 38.6, 41.8, 96));
    add(
      first,
      m.line,
      ...[10.2, 13.6, 17, 20.4, 22, 26.6, 30, 33.4, 38.4, 41.95].map((y) =>
        hoop(R, y, 0.05),
      ),
    );
    add(first, m.inside, tube(R - 0.12, 38.5, 41.98), lid(R - 0.14, 38.8));
    // Pipes for liquid oxygen run down the outside, under covers.
    for (const angle of [0.55, 2.2, 3.7, 5.3]) {
      add(
        first,
        m.white,
        new CylinderGeometry(0.34, 0.34, 26, 14)
          .translate(0, 25.4, R + 0.12)
          .rotateY(angle),
      );
    }
    first.add(
      makeCoat({
        from: 5.5,
        to: 42,
        radius: R + 0.03,
        paint: (b) => {
          for (const angle of [-180, -90, 0, 90]) {
            b.field(angle + 45, angle + 90, 5.5, 13.4, dark);
            b.field(angle, angle + 45, 33.4, 38.4, dark);
          }
          b.ring(38.4, 38.7, "#8b9094");
          b.field(-28, 28, 38.7, 42, dark);
          b.field(152, 208, 38.7, 42, dark);
          b.field(-208, -152, 38.7, 42, dark);
          for (const angle of [-62, 28, 118]) b.word("USA", angle, 27.9, 3, red);
          b.flag("us", -18, 24.3, 4.4);
          b.flag("us", 162, 24.3, 4.4);
        },
      }),
    );
  }

  private makeSecond(
    m: Record<"white" | "line" | "black" | "inside" | "engine" | "frost", Paint>,
  ) {
    const { second } = this;
    add(
      second,
      m.engine,
      ringOf(4, 2.65, 2.05, 3.3).translate(0, 38.9, 0),
      bell(2.05, 3.3, 38.9),
    );
    add(second, m.inside, lid(R - 0.1, 42.25, 0.2));
    add(second, m.white, tube(R, 42, 48.6));
    add(second, m.line, ribs(R, 42.2, 48.4, 120));
    add(second, m.frost, tube(R, 48.6, 64.6));
    add(second, m.white, tube(R, 64.6, 67));
    add(second, m.line, ribs(R, 64.7, 66.9, 108));
    add(
      second,
      m.line,
      ...[42.05, 48.6, 52.5, 56.5, 60.5, 64.6, 67].map((y) => hoop(R, y, 0.05)),
    );
    // The cone that narrows to the third stage stays with the second.
    add(second, m.white, tube(R, 67, 72.5, r3));
    add(
      second,
      m.line,
      merge(
        Array.from({ length: 84 }, (_, i) =>
          bar([R + 0.02, 67.1, 0], [r3 + 0.03, 72.4, 0], 0.04, 0.03, 5)
            .toNonIndexed()
            .rotateY((i / 84) * Math.PI * 2),
        ),
      ),
      hoop(r3 + 0.02, 72.45, 0.05),
    );
    add(second, m.inside, tube(R - 0.14, 67, 72.4, r3 - 0.12), lid(R - 0.2, 67.4));
    for (const angle of [0.55, 3.7]) {
      add(
        second,
        m.white,
        new BoxGeometry(0.7, 21, 0.28).translate(0, 54.5, R + 0.1).rotateY(angle),
      );
    }
    second.add(
      makeCoat({
        from: 42,
        to: 67,
        radius: R + 0.03,
        paint: (b) => {
          for (const angle of [-180, 0]) b.field(angle - 28, angle + 28, 42, 48.6, dark);
          b.field(152, 180, 42, 48.6, dark);
          for (const angle of [-128, -10, 106]) {
            b.word("UNITED", angle - 17, 56.6, 2.05, red);
            b.word("STATES", angle + 12, 56.6, 2.05, red);
          }
          b.flag("us", 46, 61.2, 3);
          b.ring(64.4, 64.6, "#8b9094");
        },
      }),
    );
  }

  private makeThird(
    m: Record<"white" | "line" | "black" | "inside" | "engine" | "bright", Paint>,
  ) {
    const { third } = this;
    add(
      third,
      m.engine,
      bell(2.05, 3.3, 69.1),
      ...[69.3, 70.1, 71].map((y) => hoop(0.98 - (y - 69.1) * 0.2, y, 0.03)),
    );
    add(
      third,
      m.bright,
      lathe([
        [0.3, 72.4],
        [1.6, 72.7],
        [2.7, 73.4],
        [r3 - 0.1, 74.6],
      ]),
    );
    add(third, m.white, tube(r3, 72.6, 85));
    add(third, m.line, ribs(r3, 72.7, 75.6, 84, 0.05), ribs(r3, 82.4, 83.9, 84, 0.05));
    add(
      third,
      m.line,
      ...[72.65, 75.7, 79, 82.3, 84, 84.95].map((y) => hoop(r3, y, 0.04)),
    );
    add(third, m.black, tube(r3 + 0.02, 84, 84.95));
    add(third, m.inside, lid(r3 - 0.05, 84.4), tube(r3 - 0.1, 84.3, 84.98));
    // Small engines that turn the stage, on both sides.
    for (const angle of [0.9, 0.9 + Math.PI]) {
      add(
        third,
        m.white,
        new CylinderGeometry(0.42, 0.55, 2.7, 20)
          .translate(0, 74.4, r3 + 0.22)
          .rotateY(angle),
      );
      add(
        third,
        m.black,
        new CylinderGeometry(0.15, 0.22, 0.3, 14)
          .translate(0, 72.95, r3 + 0.3)
          .rotateY(angle),
      );
    }
    add(
      third,
      m.white,
      new BoxGeometry(0.5, 9, 0.2).translate(0, 79.3, r3 + 0.07).rotateY(2.4),
    );
    third.add(
      makeCoat({
        from: 72.6,
        to: 84,
        radius: r3 + 0.03,
        paint: (b) => {
          for (const angle of [-180, 0]) b.field(angle, angle + 90, 72.6, 75.7, dark);
          for (const angle of [-128, -12, 104]) b.word("USA", angle, 79.2, 1.75, red);
          b.flag("us", 36, 80.6, 1.5);
        },
      }),
    );
  }

  private makeCover(m: Record<"white" | "line" | "inside", Paint>) {
    const [low, high] = [SEAMS.third, SEAMS.craft];
    for (let i = 0; i < 4; i++) {
      const petal = new Group();
      const start = (i * Math.PI) / 2;
      const wall = (out: number) =>
        new CylinderGeometry(
          1.95 + out,
          r3 + out,
          high - low,
          24,
          1,
          true,
          start + 0.006,
          Math.PI / 2 - 0.012,
        ).translate(0, (high - low) / 2, 0);
      const middle = start + Math.PI / 4;
      // Each panel turns around its own lower edge.
      const [x, z] = [Math.sin(middle) * r3 * 0.9, Math.cos(middle) * r3 * 0.9];
      petal.position.set(x, low, z);
      add(petal, m.white, wall(0).translate(-x, 0, -z));
      add(petal, m.inside, wall(-0.06).translate(-x, 0, -z));
      const seam = (angle: number) =>
        bar(
          [Math.sin(angle) * r3, 0, Math.cos(angle) * r3],
          [Math.sin(angle) * 1.95, high - low, Math.cos(angle) * 1.95],
          0.03,
          0.025,
          5,
        ).translate(-x, 0, -z);
      add(petal, m.line, seam(start + 0.01), seam(middle));
      petal.userData = { x, z, angle: middle };
      this.petals.push(petal);
      this.cover.add(petal);
    }
  }

  private makeCraft(
    m: Record<"white" | "line" | "black" | "engine" | "bright" | "silver", Paint>,
  ) {
    const { craft, tower } = this;
    const r = 1.95;
    // The part with the engine, fuel and power.
    add(craft, m.engine, bell(2.35, 2.6, 90.9, 0.2), hoop(1.17, 90.92, 0.03));
    add(
      craft,
      m.bright,
      lathe([
        [0.3, 93.4],
        [1.5, 93.42],
        [r, 93.5],
      ]),
    );
    add(craft, m.silver, tube(r, 93.5, 98.2));
    add(craft, m.white, tube(r - 0.02, 98.2, 98.55, r - 0.05));
    add(craft, m.line, hoop(r, 93.52, 0.03), hoop(r, 98.2, 0.03), hoop(r, 94.6, 0.015));
    for (let i = 0; i < 6; i++) {
      add(
        craft,
        m.line,
        bar([0, 93.55, r + 0.005], [0, 98.2, r + 0.005], 0.014, 0.014, 5).rotateY(
          (i * Math.PI) / 3,
        ),
      );
    }
    for (const angle of [0.35, 0.35 + Math.PI]) {
      // White panels that lose heat, with fine tubes.
      add(
        craft,
        m.white,
        new CylinderGeometry(r + 0.02, r + 0.02, 2.1, 20, 1, true, angle, 1.1).translate(
          0,
          95.9,
          0,
        ),
      );
      for (let k = 0; k < 7; k++) {
        add(
          craft,
          m.line,
          new CylinderGeometry(
            r + 0.028,
            r + 0.028,
            0.02,
            20,
            1,
            true,
            angle,
            1.1,
          ).translate(0, 95 + k * 0.3, 0),
        );
      }
    }
    for (let i = 0; i < 4; i++) {
      const turn = (g: BufferGeometry) => g.rotateY(0.15 + (i * Math.PI) / 2);
      add(
        craft,
        m.white,
        turn(new BoxGeometry(0.5, 0.75, 0.1).translate(0, 97.1, r + 0.04)),
      );
      const nozzle = (x: number, y: number, rx: number, rz: number) =>
        turn(
          bell(0.2, 0.3, -0.35, 0.25)
            .rotateX(rx)
            .rotateZ(rz)
            .translate(x, 97.1 + y, r + 0.18),
        );
      add(
        craft,
        m.engine,
        nozzle(0, -0.05, 0, 0),
        nozzle(0, 0.05, Math.PI, 0),
        nozzle(0.05, 0, 0, Math.PI / 2),
        nozzle(-0.05, 0, 0, -Math.PI / 2),
      );
    }
    // The antenna with four dishes that talks to Earth.
    add(craft, m.line, bar([1.2, 93.6, 1.5], [1.9, 92.7, 2.3], 0.04));
    for (const [dx, dy] of [
      [-0.3, -0.3],
      [0.3, -0.3],
      [-0.3, 0.3],
      [0.3, 0.3],
    ]) {
      add(
        craft,
        m.white,
        lathe(
          [
            [0, 0],
            [0.18, 0.03],
            [0.3, 0.12],
          ],
          20,
        )
          .rotateX(-1.2)
          .translate(1.9 + dx, 92.7 + dy, 2.3),
      );
    }
    // The cabin of the crew, wrapped in shiny foil, with five windows and the docking probe.
    add(
      craft,
      m.bright,
      lathe([
        [r - 0.06, 98.5],
        [r, 98.62],
        [r - 0.05, 98.8],
        [0.98, 100.75],
        [0.5, 101.4],
        [0.42, 101.5],
        [0, 101.52],
      ]),
    );
    for (let i = 0; i < 24; i++) {
      add(
        craft,
        m.line,
        bar([1.9, 98.85, 0], [1.0, 100.72, 0], 0.008, 0.008, 4).rotateY(
          (i * Math.PI) / 12,
        ),
      );
    }
    for (const angle of [-1.1, -0.42, 0, 0.42, 1.1]) {
      add(
        craft,
        m.black,
        new BoxGeometry(0.28, 0.3, 0.05)
          .rotateX(-0.45)
          .translate(0, 99.75, 1.52)
          .rotateY(angle),
      );
    }
    add(
      craft,
      m.line,
      lathe(
        [
          [0.4, 101.5],
          [0.36, 101.8],
          [0.3, 101.82],
        ],
        32,
      ),
    );
    add(craft, m.engine, bar([0, 101.4, 0], [0, 102.35, 0], 0.05, 0.035));

    // The white cover over the cabin leaves together with the escape tower.
    add(
      tower,
      m.white,
      lathe([
        [r + 0.03, 98.6],
        [r - 0.01, 98.8],
        [1.04, 100.76],
        [0.56, 101.9],
        [0.46, 102.05],
        [0, 102.1],
      ]),
    );
    add(
      tower,
      m.black,
      new CylinderGeometry(0.13, 0.13, 0.06, 20).rotateX(1.12).translate(0, 99.85, 1.6),
      new BoxGeometry(0.4, 0.4, 0.04)
        .rotateX(-0.45)
        .translate(0, 99.7, 1.62)
        .rotateY(1.0),
    );
    const post = (i: number, y: number): Point => {
      const size = mix(0.62, 0.36, (y - 101.7) / 3.2);
      const angle = Math.PI / 4 + (i * Math.PI) / 2;
      return [Math.cos(angle) * size, y, Math.sin(angle) * size];
    };
    const frame: BufferGeometry[] = [];
    for (let i = 0; i < 4; i++) {
      frame.push(bar(post(i, 101.7), post(i, 104.9), 0.045));
      for (const [a, b] of [
        [101.8, 102.8],
        [102.8, 103.8],
        [103.8, 104.8],
      ]) {
        frame.push(
          bar(post(i, a), post(i + 1, b), 0.024),
          bar(post(i + 1, a), post(i, b), 0.024),
          bar(post(i, b), post(i + 1, b), 0.024),
        );
      }
    }
    add(tower, m.white, merge(frame));
    add(
      tower,
      m.white,
      lathe([
        [0.4, 104.85],
        [0.42, 105.2],
        [0.33, 105.5],
        [0.33, 109.4],
        [0.2, 110.2],
        [0.06, 110.8],
        [0, 111],
      ]),
    );
    add(tower, m.black, tube(0.34, 108.9, 109.1), tube(0.343, 105.6, 105.8));
    for (let i = 0; i < 4; i++) {
      const angle = (i * Math.PI) / 2;
      add(
        tower,
        m.engine,
        bell(0.36, 0.5, 0, 0.3).rotateZ(0.6).translate(0.5, 104.75, 0).rotateY(angle),
      );
    }
  }

  /** The panels open like a flower, and then fly off. */
  open(share: number) {
    this.cover.visible = share < 0.995;
    for (const petal of this.petals) {
      const { x, z, angle } = petal.userData as { x: number; z: number; angle: number };
      const turn = Math.min(share * 2.4, 1) * 0.9 + share * 1.3;
      const away = Math.max(share - 0.25, 0) ** 1.4 * 60;
      petal.rotation.set(Math.cos(angle) * turn, 0, -Math.sin(angle) * turn);
      petal.position.set(
        x + Math.sin(angle) * away,
        SEAMS.third - away * 0.25,
        z + Math.cos(angle) * away,
      );
    }
  }
}

type Paint = ReturnType<Kit["paint"]>;
