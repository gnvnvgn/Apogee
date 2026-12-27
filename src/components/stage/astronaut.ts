import { BoxGeometry, CapsuleGeometry, Group, SphereGeometry } from "three";
import { add, bar, groupIn, hoop, type Kit, lathe, pipe } from "./kit";

export interface Stance {
  /** Angles in radians: legs forwards and knees backwards are positive. */
  hips: readonly [number, number];
  knees: readonly [number, number];
  arms: readonly [number, number];
  /** Arms away from the body. */
  wide: number;
  elbows: readonly [number, number];
  lean: number;
}

/** Someone in a Moon suit, 1.9 metres tall. The origin is between the feet; it looks to z. */
export class Astronaut {
  readonly group = new Group();
  private body: Group;
  private legs: { hip: Group; knee: Group }[] = [];
  private arms: { shoulder: Group; elbow: Group }[] = [];

  constructor(kit: Kit) {
    const suit = kit.paint("#dfe0de", { rough: 0.82, dents: 0.9, plain: true });
    const shade = kit.paint("#b9bbb9", { rough: 0.85, dents: 0.9, plain: true });
    const grey = kit.paint("#5f6468", { rough: 0.7, dents: 0.4, plain: true });
    const visor = kit.paint("#c98f28", { metal: 1, rough: 0.07, dents: 0, plain: true });
    const metal = kit.paint("#a8adb1", { metal: 0.85, rough: 0.35, plain: true });
    const red = kit.paint("#a92d2f", { rough: 0.5, plain: true });
    const blue = kit.paint("#2b579b", { rough: 0.5, plain: true });

    this.body = groupIn(this.group);
    this.body.position.y = 0.94;
    const torso = groupIn(this.body);
    add(
      torso,
      suit,
      lathe(
        [
          [0, -0.12],
          [0.17, -0.1],
          [0.235, 0.02],
          [0.225, 0.18],
          [0.25, 0.38],
          [0.245, 0.5],
          [0.17, 0.6],
          [0.12, 0.62],
        ],
        32,
      ).scale(1.05, 1, 0.8),
    );
    add(torso, shade, hoop(0.225, 0.1, 0.018).scale(1.05, 1, 0.82));
    // Helmet with a gold visor that keeps out the sunlight.
    add(torso, metal, hoop(0.15, 0.63, 0.022));
    add(torso, suit, new SphereGeometry(0.178, 32, 24).translate(0, 0.79, -0.012));
    add(
      torso,
      visor,
      new SphereGeometry(0.183, 32, 20, 0.35, Math.PI - 0.7, 0.85, 1.25).translate(
        0,
        0.79,
        0,
      ),
    );
    // The backpack with air, water and the radio.
    add(torso, suit, new BoxGeometry(0.46, 0.62, 0.24).translate(0, 0.32, -0.33));
    add(torso, shade, new BoxGeometry(0.48, 0.17, 0.25).translate(0, 0.72, -0.33));
    add(torso, metal, bar([0.16, 0.8, -0.33], [0.16, 1.16, -0.33], 0.007, 0.004));
    // The box and the hoses on the chest.
    add(torso, shade, new BoxGeometry(0.24, 0.16, 0.1).translate(0, 0.36, 0.235));
    for (const side of [-1, 1]) {
      add(
        torso,
        grey,
        pipe(
          [
            [side * 0.12, 0.42, 0.2],
            [side * 0.27, 0.3, 0.16],
            [side * 0.29, 0.26, -0.05],
            [side * 0.21, 0.2, -0.24],
          ],
          0.018,
        ),
      );
      add(
        torso,
        side > 0 ? red : blue,
        new SphereGeometry(0.032, 12, 10).translate(side * 0.12, 0.43, 0.205),
      );
    }

    const limb = (thick: number, long: number) =>
      new CapsuleGeometry(thick, long, 6, 18).translate(0, -long / 2, 0);
    for (const side of [-1, 1]) {
      const hip = groupIn(this.body);
      hip.position.set(side * 0.115, -0.06, 0);
      add(hip, suit, limb(0.112, 0.34));
      const knee = groupIn(hip);
      knee.position.y = -0.39;
      add(knee, suit, limb(0.094, 0.3));
      add(
        knee,
        shade,
        hoop(0.1, 0, 0.014),
        hoop(0.096, -0.12, 0.01),
        hoop(0.094, -0.24, 0.01),
      );
      add(
        knee,
        grey,
        new BoxGeometry(0.15, 0.05, 0.33).translate(0, -0.462, 0.045),
        new CapsuleGeometry(0.076, 0.14, 6, 14)
          .rotateX(Math.PI / 2)
          .translate(0, -0.395, 0.05),
      );
      this.legs.push({ hip, knee });

      const shoulder = groupIn(this.body);
      shoulder.position.set(side * 0.27, 0.5, 0);
      add(shoulder, suit, limb(0.082, 0.23));
      const elbow = groupIn(shoulder);
      elbow.position.y = -0.28;
      add(elbow, suit, limb(0.07, 0.2));
      add(elbow, shade, hoop(0.074, -0.02, 0.012));
      add(
        elbow,
        grey,
        new SphereGeometry(0.066, 14, 12).scale(1, 1.25, 0.8).translate(0, -0.3, 0),
      );
      add(elbow, side > 0 ? red : blue, hoop(0.07, -0.225, 0.012));
      this.arms.push({ shoulder, elbow });
    }
  }

  stand({ hips, knees, arms, elbows, wide, lean }: Stance) {
    this.body.rotation.x = lean;
    this.legs.forEach(({ hip, knee }, i) => {
      hip.rotation.x = -hips[i] - lean;
      knee.rotation.x = knees[i];
    });
    // Bent knees bring the body down, so that the lower foot stays where it is.
    const low = Math.max(
      ...this.legs.map(
        (_, i) => 0.39 * Math.cos(hips[i]) + 0.49 * Math.cos(hips[i] - knees[i]),
      ),
    );
    this.body.position.y = low + 0.06;
    this.arms.forEach(({ shoulder, elbow }, i) => {
      const side = i ? 1 : -1;
      shoulder.rotation.set(-arms[i], 0, side * wide);
      elbow.rotation.x = -elbows[i];
    });
  }
}
