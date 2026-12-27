import { Group, type Mesh, type MeshStandardMaterial } from "three";
import { makeCoat } from "../rockets/liveries";
import { ringOf } from "../rockets/rocket-model";
import { add, bar, bell, hoop, type Kit, lathe, lid, tube } from "./kit";

const R = 0.6;
/** Where the first stage ends. The second one stands on it. */
export const SPLIT = 12.1;

/** Electron as it flew on 3 May 2022, with a silver first stage. One unit is one metre. */
export class ElectronModel {
  readonly first = new Group();
  readonly upper = new Group();
  /** Black from the way back through the air. */
  readonly soot: Mesh;
  /** The heat shield around the engines. */
  readonly base: MeshStandardMaterial;

  constructor(kit: Kit) {
    const { first, upper } = this;
    const silver = kit.paint("#c9cfd3", { metal: 0.72, rough: 0.34, dents: 0.12 });
    const line = kit.paint("#8c9398", { metal: 0.6, rough: 0.45 });
    const carbon = kit.paint("#1a1d21", { rough: 0.36 });
    const dark = kit.paint("#101215", { rough: 0.8, plain: true });
    const red = kit.paint("#a9262d", { rough: 0.42 });
    const white = kit.paint("#e8eaec", { rough: 0.4 });
    const metal = kit.paint("#6c737a", { metal: 0.92, rough: 0.32, plain: true });

    // First stage: nine engines behind a heat shield, tanks, and the open ring on top.
    add(first, metal, ringOf(8, 0.41, 0.27, 0.42), bell(0.27, 0.42, 0));
    this.base = kit.paint("#1c1c1e", { rough: 0.7, glow: "#ff5a1c" }).clone();
    this.base.emissiveIntensity = 0;
    add(
      first,
      this.base,
      lathe([
        [0.05, 0.3],
        [0.5, 0.26],
        [0.58, 0.34],
        [R + 0.012, 0.5],
        [R + 0.012, 1.55],
        [R, 1.6],
      ]),
    );
    add(first, silver, tube(R, 1.55, 10.75));
    add(first, line, ...[1.58, 3.7, 5.4, 6.5, 8.95, 10.72].map((y) => hoop(R, y, 0.012)));
    add(
      first,
      carbon,
      // The cover over cables and pipes, and small doors.
      bar([-0.42, 1.6, 0.46], [-0.42, 10.7, 0.46], 0.055, 0.055, 6),
      bar([0.5, 1.6, -0.36], [0.5, 10.7, -0.36], 0.05, 0.05, 6),
    );
    add(first, red, tube(R + 0.004, 10.75, SPLIT));
    add(first, dark, tube(R - 0.03, 10.8, SPLIT - 0.002), lid(R - 0.03, 10.9));
    add(first, metal, hoop(R - 0.012, SPLIT, 0.02));
    // The boxes with the parachutes, seen once the ring is open.
    add(
      first,
      white,
      ...[0, 1, 2].map((i) =>
        lathe(
          [
            [0, 11.55],
            [0.17, 11.5],
            [0.18, 10.95],
          ],
          20,
        ).translate(
          Math.cos((i * Math.PI * 2) / 3) * 0.28,
          0,
          Math.sin((i * Math.PI * 2) / 3) * 0.28,
        ),
      ),
    );
    first.add(
      makeCoat({
        from: 1.6,
        to: 10.7,
        radius: R,
        paint: (b) => {
          b.word("ELECTRON", 8, 6.2, 0.62, "#2c323a", "up");
          b.word("ROCKET LAB", 180, 6.2, 0.62, "#2c323a", "up");
          b.flag("nz", 22, 10.1, 0.5);
          b.flag("us", -74, 10.1, 0.5);
          b.ribs(2.4, 2.55, 6, "rgb(30 34 40 / 0.4)");
        },
      }),
    );
    this.soot = makeCoat({
      from: 1.5,
      to: 12,
      radius: R + 0.004,
      paint: (b) => {
        b.soot(1.5, 8.2, 0.9, 57, 0.12);
        b.soot(1.5, 12, 0.55, 23, 0.16);
      },
    });
    first.add(this.soot);

    // Second stage: a long bell for thin air, a black band and the nose with the satellites.
    add(upper, metal, bell(0.98, 1.3, SPLIT - 0.95, 0.16));
    add(upper, dark, lid(R - 0.02, SPLIT + 0.35), bell(0.3, 0.4, SPLIT + 0.1, 0.8));
    add(upper, white, tube(R, SPLIT, 15.5));
    add(upper, carbon, tube(R + 0.004, 12.7, 13.8));
    add(upper, line, ...[12.4, 14.6, 15.48].map((y) => hoop(R, y, 0.012)));
    add(upper, carbon, bar([-0.42, 13.8, 0.46], [-0.42, 15.4, 0.46], 0.05, 0.05, 6));
    const nose = Array.from({ length: 26 }, (_, i) => {
      const share = i / 25;
      return [R * Math.sqrt(1 - share ** 1.75), 16 + 2 * share] as const;
    });
    add(upper, carbon, lathe([[R, 15.5], ...nose]));
    add(upper, line, hoop(R + 0.002, 15.5, 0.014));
    for (const side of [0, Math.PI]) {
      const seam = nose.map(([r, y]) => [r + 0.006, y] as const);
      for (let i = 1; i < seam.length; i++) {
        const [a, b] = [seam[i - 1], seam[i]];
        add(
          upper,
          line,
          bar([a[0], a[1], 0], [b[0], b[1], 0], 0.009).rotateY(side + 0.9),
        );
      }
    }
    upper.add(
      makeCoat({
        from: 13.8,
        to: 15.4,
        radius: R,
        paint: (b) => b.word("ELECTRON", 8, 14.62, 0.27, "#2c323a", "up"),
      }),
    );
  }
}
