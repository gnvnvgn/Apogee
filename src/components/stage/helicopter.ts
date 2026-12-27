import {
  BoxGeometry,
  CircleGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  Shape,
  ExtrudeGeometry,
  SphereGeometry,
  CylinderGeometry,
  TorusGeometry,
  Vector3,
} from "three";
import { add, bar, groupIn, Hull, type Kit, lathe } from "./kit";

/**
 * A large transport helicopter of the size of a Sikorsky S-92, the type that caught the stage.
 * The nose points to the right (x). The origin is under the belly, below the rotor.
 */
export class Helicopter {
  readonly group = new Group();
  private rotor: Group;
  private tail: Group;
  /** Where the long line hangs from. */
  readonly hook = new Vector3(0, 0.1, 0);

  constructor(kit: Kit) {
    const { group } = this;
    const white = kit.paint("#e9ecee", { rough: 0.34 });
    const navy = kit.paint("#1d3557", { rough: 0.34 });
    const dark = kit.paint("#15181c", { rough: 0.6, plain: true });
    const glass = kit.paint("#0c141c", {
      rough: 0.06,
      metal: 0.55,
      dents: 0,
      plain: true,
    });
    const metal = kit.paint("#8a9198", { metal: 0.85, rough: 0.38, plain: true });
    const grey = kit.paint("#5a6169", { rough: 0.55, plain: true });

    const body = new Hull([
      { at: -9.6, width: 0.42, top: 2.75, bottom: 1.95, square: 2.2 },
      { at: -6, width: 0.95, top: 2.72, bottom: 1.35, square: 2.4 },
      { at: -3.4, width: 1.9, top: 2.75, bottom: 0.45, square: 3.4 },
      { at: -2, width: 2.3, top: 2.8, bottom: 0.1, square: 4.4 },
      { at: 3.2, width: 2.3, top: 2.8, bottom: 0.08, square: 4.4 },
      { at: 4.7, width: 2.2, top: 2.55, bottom: 0.14, square: 3.6 },
      { at: 5.9, width: 1.8, top: 1.75, bottom: 0.32, square: 2.8 },
      { at: 6.7, width: 1.15, top: 1.3, bottom: 0.5, square: 2.3 },
      { at: 7.1, width: 0.12, top: 0.98, bottom: 0.84, square: 2 },
    ]);
    add(group, white, body.patch([-9.6, 7.1]));
    // The darker belly, and the window of the cockpit.
    add(group, navy, body.patch([-9, 7.05], [0.52, 0.98], 0.012));
    add(group, white, body.patch([-9, 7.05], [0.5, 0.525], 0.02, [60, 2]));
    add(
      group,
      glass,
      body.patch([4.42, 5.85], [0.055, 0.235], 0.02, [14, 10]),
      body.patch([4.42, 5.85], [0.265, 0.445], 0.02, [14, 10]),
      body.patch([3.5, 4.25], [0.035, 0.115], 0.02, [6, 5]),
      body.patch([3.5, 4.25], [0.385, 0.465], 0.02, [6, 5]),
    );
    for (const x of [-1.9, -0.85, 0.2, 1.25]) {
      add(
        group,
        glass,
        body.patch([x, x + 0.62], [0.03, 0.105], 0.018, [4, 5]),
        body.patch([x, x + 0.62], [0.395, 0.47], 0.018, [4, 5]),
      );
    }
    // The sliding door.
    add(
      group,
      grey,
      body.patch([2.35, 2.38], [0, 0.13], 0.02, [1, 8]),
      body.patch([3.4, 3.43], [0, 0.13], 0.02, [1, 8]),
      body.patch([1.1, 3.4], [0.13, 0.136], 0.03, [8, 1]),
    );
    // Engines on the roof, with round inlets, and the cover of the gearbox.
    const roof = new Hull([
      { at: -4.4, width: 0.5, top: 2.85, bottom: 2.5 },
      { at: -2.8, width: 1.6, top: 3.5, bottom: 2.5, square: 2.8 },
      { at: -0.6, width: 1.9, top: 3.75, bottom: 2.5, square: 3 },
      { at: 1.3, width: 1.75, top: 3.6, bottom: 2.5, square: 3 },
      { at: 2.7, width: 1.5, top: 3.2, bottom: 2.5, square: 2.6 },
      { at: 3.5, width: 0.9, top: 2.8, bottom: 2.5 },
    ]);
    add(group, white, roof.patch([-4.4, 3.5]));
    for (const side of [-1, 1]) {
      const engine = new Hull([
        { at: -2.4, width: 0.5, top: 3.42, bottom: 2.9 },
        { at: -1.4, width: 0.72, top: 3.52, bottom: 2.72 },
        { at: 1.7, width: 0.72, top: 3.46, bottom: 2.7 },
        { at: 2.1, width: 0.62, top: 3.4, bottom: 2.78 },
      ]);
      add(group, white, engine.patch([-2.4, 2.1]).translate(0, 0, side * 0.86));
      add(
        group,
        dark,
        new CylinderGeometry(0.25, 0.25, 0.1, 24)
          .rotateZ(Math.PI / 2)
          .translate(2.08, 3.09, side * 0.86),
        new CylinderGeometry(0.2, 0.24, 0.55, 20, 1, true)
          .rotateZ(Math.PI / 2 - 0.3)
          .rotateY(side * 0.35)
          .translate(-2.55, 3.18, side * 0.95),
      );
      // The bulges on both sides hold the wheels and the fuel.
      const pod = new Hull([
        { at: -2.9, width: 0.2, top: 1.0, bottom: 0.5 },
        { at: -1.7, width: 1.15, top: 1.15, bottom: 0.08, square: 2.6 },
        { at: 1.1, width: 1.2, top: 1.15, bottom: 0.05, square: 2.6 },
        { at: 2.5, width: 0.3, top: 0.85, bottom: 0.4 },
      ]);
      add(group, navy, pod.patch([-2.9, 2.5]).translate(0, 0, side * 1.35));
      for (const [x, z] of [
        [-0.9, side * 1.5],
        [4.5, side * 0.2],
      ]) {
        add(group, dark, new TorusGeometry(0.22, 0.12, 10, 24).translate(x, -0.28, z));
        add(group, metal, bar([x, -0.28, z], [x, 0.4, z], 0.06));
      }
    }
    // The tail: a fin that leans back, with a small wing on one side.
    const fin = new Shape();
    fin.moveTo(-8.4, 2.5);
    fin.lineTo(-10.6, 5.2);
    fin.lineTo(-11.6, 5.2);
    fin.lineTo(-10.4, 2.2);
    fin.lineTo(-9.3, 1.9);
    add(
      group,
      navy,
      new ExtrudeGeometry(fin, {
        depth: 0.16,
        bevelSize: 0.09,
        bevelThickness: 0.09,
        bevelSegments: 3,
      }).translate(0, 0, -0.08),
    );
    add(group, white, new BoxGeometry(1, 0.1, 2.3).translate(-10.5, 4.5, 1.15));
    this.tail = groupIn(group);
    this.tail.position.set(-10.9, 4.9, -0.42);
    add(this.tail, metal, new SphereGeometry(0.2, 16, 12));
    const blur = (radius: number, strength: number) =>
      new Mesh(
        new CircleGeometry(radius, 64),
        new MeshBasicMaterial({
          color: "#aab4be",
          transparent: true,
          opacity: strength,
          side: DoubleSide,
          depthWrite: false,
        }),
      );
    for (let i = 0; i < 4; i++) {
      add(
        this.tail,
        grey,
        new BoxGeometry(0.2, 1.6, 0.04).translate(0, 0.86, 0).rotateZ((i * Math.PI) / 2),
      );
    }
    this.tail.add(blur(1.7, 0.16));

    // The main rotor: four long blades that bend up a little while they carry.
    add(group, metal, bar([0, 3.4, 0], [0, 4.5, 0], 0.17));
    this.rotor = groupIn(group);
    this.rotor.position.y = 4.55;
    add(
      this.rotor,
      metal,
      lathe([
        [0.42, -0.2],
        [0.5, 0],
        [0.32, 0.2],
        [0, 0.26],
      ]),
    );
    for (let i = 0; i < 4; i++) {
      const angle = (i * Math.PI) / 2;
      add(
        this.rotor,
        dark,
        bar([0.3, 0, 0], [1.5, 0.05, 0], 0.09).rotateY(angle),
        new BoxGeometry(7.1, 0.045, 0.5)
          .rotateX(0.12)
          .rotateZ(0.055)
          .translate(5.05, 0.24, 0)
          .rotateY(angle),
      );
    }
    const disc = blur(8.55, 0.13);
    disc.rotation.x = Math.PI / 2;
    disc.position.y = 0.3;
    this.rotor.add(disc);
  }

  spin(seconds: number) {
    // Filmed blades seem to turn slowly; this shows them clearly without flashing.
    this.rotor.rotation.y = seconds * 7.3;
    this.tail.rotation.z = -seconds * 11;
  }
}
