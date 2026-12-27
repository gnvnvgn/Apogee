import {
  AdditiveBlending,
  BoxGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  LatheGeometry,
  type Material,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  type Object3D,
  TorusGeometry,
  Vector2,
  Vector3,
} from "three";
import {
  bar,
  box,
  makeDish,
  makeMaterials,
  makePart,
  type TelescopeModel,
} from "./model-parts";

/**
 * The Hubble telescope in three dimensions, simplified. The tube points up, with its door
 * open at the top and the instruments at the bottom. One unit is one metre.
 */
export class HubbleModel implements TelescopeModel {
  readonly group = new Group();
  readonly length = 13.2;
  readonly breadth = 0.66;
  readonly metre = 1;
  private shells: { material: MeshStandardMaterial; opacity: number }[] = [];
  private skins: Object3D[] = [];
  private rays: MeshBasicMaterial;
  private door = new Group();
  private wings: { hinge: Group; closed: number }[] = [];
  private dishes: { arm: Group; closed: number }[] = [];

  constructor() {
    const { metal, white, carbon, cells, rear, foiled } = makeMaterials();
    const shell = (material: MeshStandardMaterial) => {
      material.transparent = true;
      this.shells.push({ material, opacity: 1 });
      return material;
    };
    const silver = shell(foiled("#ccd1d6", [5, 3], 0.2, 0.33));
    const dull = shell(foiled("#b4bbc2", [5, 2], 0.2, 0.4));
    const trim = shell(foiled("#e3e6e9", [8, 1], 0.12, 0.28));
    const inside = shell(
      new MeshStandardMaterial({ color: "#07090c", roughness: 0.95, side: DoubleSide }),
    );
    const rail = new MeshStandardMaterial({ color: "#d9a13a", roughness: 0.45 });

    const tube = new Group();
    this.group.add(tube);
    const drum = (r: number, from: number, to: number, material: Material, low = r) => {
      const mesh = new Mesh(
        new CylinderGeometry(r, low, to - from, 96, 1, true),
        material,
      );
      mesh.position.y = (from + to) / 2;
      tube.add(mesh);
      return mesh;
    };
    const ring = (r: number, y: number, thick: number, material: Material = trim) => {
      const mesh = new Mesh(new TorusGeometry(r, thick, 10, 96), material);
      mesh.rotation.x = Math.PI / 2;
      mesh.position.y = y;
      tube.add(mesh);
    };
    // The narrow front part, the ring with equipment, and the wide back part.
    drum(1.55, 2.7, 6.4, silver);
    drum(1.6, -1.5, 2.7, dull);
    drum(1.5, 0, 6.38, inside);
    drum(2.13, -3, -1.5, silver);
    drum(2.13, -6.35, -3, silver);
    const shoulder = drum(1.6, -1.52, -1.28, trim, 2.13);
    shoulder.castShadow = false;
    const back = new Mesh(new CylinderGeometry(2.13, 1.9, 0.22, 96), trim);
    back.position.y = -6.46;
    tube.add(back);
    for (const y of [6.38, 5.2, 3.95, 2.7]) ring(1.56, y, 0.045);
    for (const y of [1.3, -0.1]) ring(1.61, y, 0.035);
    for (const y of [-1.5, -3, -6.35]) ring(2.14, y, 0.05);

    // Doors all around, with a thin gap between them.
    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * Math.PI * 2 + 0.13;
      const plate = new Mesh(
        new BoxGeometry(0.94, 1.22, 0.05),
        i % 4 === 1 ? trim : i % 3 === 0 ? dull : silver,
      );
      plate.position.set(Math.sin(angle) * 2.12, -2.25, Math.cos(angle) * 2.12);
      plate.rotation.y = angle;
      tube.add(plate);
    }
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2;
      const strip = new Mesh(new BoxGeometry(0.06, 3.2, 0.05), trim);
      strip.position.set(Math.sin(angle) * 2.13, -4.68, Math.cos(angle) * 2.13);
      strip.rotation.y = angle;
      tube.add(strip);
      // Yellow rails, for astronauts to hold on to.
      for (const y of [-3.35, -6]) {
        const grip = new Mesh(new TorusGeometry(2.24, 0.028, 8, 16, 0.42), rail);
        grip.rotation.set(Math.PI / 2, 0, angle + 0.18);
        grip.position.y = y;
        this.group.add(grip);
      }
    }
    for (const angle of [0.75, 3.9]) {
      const [x, z] = [Math.sin(angle), Math.cos(angle)];
      for (const y of [-0.9, 0.7, 2.3, 4.4]) {
        this.group.add(
          bar(
            new Vector3(x * 1.72, y, z * 1.72),
            new Vector3(x * 1.72, y + 1, z * 1.72),
            0.026,
            rail,
          ),
        );
      }
    }
    this.skins = [...tube.children];

    // The door that can close over the opening.
    const door = makePart(this.group, "door");
    this.door.position.set(0, 6.42, -1.52);
    const lid = new Mesh(new CylinderGeometry(1.56, 1.56, 0.09, 72), [
      foiled("#cfd4d9", [4, 1], 0.2),
      foiled("#c6ccd2", [1.4, 1.4], 0.42),
      new MeshStandardMaterial({ color: "#15181c", roughness: 0.8 }),
    ]);
    lid.position.set(0, 0.05, 1.52);
    this.door.add(lid, box([0.7, 0.1, 0.16], [0, 0, -0.02], metal));
    door.add(this.door);

    // The mirrors and the light that they catch.
    const mirror = makePart(this.group, "mirror");
    const glass = new MeshStandardMaterial({
      color: "#f2f6fa",
      metalness: 1,
      roughness: 0.04,
      side: DoubleSide,
    });
    const curve = Array.from({ length: 25 }, (_, i) => {
      const r = 0.3 + 0.9 * (i / 24);
      return new Vector2(r, 0.1 * r * r);
    });
    const main = new Mesh(new LatheGeometry(curve, 96), glass);
    main.position.y = -2.2;
    const small = new Mesh(new CylinderGeometry(0.16, 0.16, 0.08, 40), glass);
    small.position.y = 2.7;
    mirror.add(main, small);
    for (let i = 0; i < 4; i++) {
      const angle = (i / 4) * Math.PI * 2 + 0.4;
      const [x, z] = [Math.sin(angle), Math.cos(angle)];
      mirror.add(
        bar(
          new Vector3(x * 0.15, 2.75, z * 0.15),
          new Vector3(x * 1.46, 2.9, z * 1.46),
          0.02,
          metal,
        ),
      );
    }
    this.rays = new MeshBasicMaterial({
      color: "#ffdfa0",
      transparent: true,
      opacity: 0,
      blending: AdditiveBlending,
      depthWrite: false,
      side: DoubleSide,
    });
    const beam = (top: number, bottom: number, from: number, to: number) => {
      const mesh = new Mesh(
        new CylinderGeometry(top, bottom, to - from, 64, 1, true),
        this.rays,
      );
      mesh.position.y = (from + to) / 2;
      mirror.add(mesh);
    };
    beam(1.18, 1.18, -2.1, 7.4);
    beam(0.14, 1.15, -2.1, 2.66);
    beam(0.14, 0.05, -4, 2.66);

    // Two wings with solar cells.
    const panels = makePart(this.group, "panels");
    for (const side of [-1, 1]) {
      const hinge = new Group();
      hinge.position.set(side * 1.6, 0.6, 0);
      hinge.add(bar(new Vector3(), new Vector3(side * 0.85, 0, 0), 0.075, metal));
      for (const y of [-1.82, 1.82]) {
        const board = new Mesh(new BoxGeometry(2.6, 3.46, 0.05), [
          metal,
          metal,
          metal,
          metal,
          cells,
          rear,
        ]);
        board.position.set(side * 2.1, y, 0);
        hinge.add(board);
      }
      hinge.add(box([0.1, 7.1, 0.1], [side * 0.82, 0, 0], metal));
      hinge.add(box([0.06, 7.1, 0.08], [side * 3.4, 0, 0], metal));
      hinge.add(box([2.6, 0.12, 0.09], [side * 2.1, 0, 0], metal));
      this.wings.push({ hinge, closed: side * 1.5 });
      panels.add(hinge);
    }

    // Two dishes on arms.
    const antennas = makePart(this.group, "antennas");
    for (const side of [-1, 1]) {
      const arm = new Group();
      arm.rotation.y = side > 0 ? 0.5 : Math.PI + 0.5;
      const swing = new Group();
      swing.position.set(0, -0.9, 1.62);
      swing.add(bar(new Vector3(), new Vector3(0, 0, 1.9), 0.05, metal));
      const dish = makeDish(0.66, white, metal);
      dish.position.set(0, 0, 1.95);
      dish.rotation.x = Math.PI / 2 - 0.5;
      swing.add(dish);
      arm.add(swing);
      this.dishes.push({ arm: swing, closed: -1.4 });
      antennas.add(arm);
    }

    // The newest camera sits in the side, with a white plate that gives off its heat.
    const camera = makePart(this.group, "camera");
    const wedge = new Mesh(
      new CylinderGeometry(2.2, 2.2, 1.15, 40, 1, true, -0.42, 0.84),
      white,
    );
    wedge.position.y = -4;
    camera.add(wedge);
    for (const x of [-0.6, 0.6]) {
      camera.add(box([0.05, 1.05, 0.05], [x, -4, 2.13], metal));
    }

    // Inside: the spinning wheels that feel every turn.
    const gyros = makePart(this.group, "gyros");
    for (let i = 0; i < 3; i++) {
      const angle = (i / 3) * Math.PI * 2 + 0.3;
      const unit = new Group();
      unit.position.set(Math.sin(angle) * 1.1, -3.3, Math.cos(angle) * 1.1);
      unit.rotation.y = angle;
      unit.add(box([0.62, 0.44, 0.4], [0, 0, 0], carbon));
      for (const x of [-0.16, 0.16]) {
        const wheel = new Mesh(new CylinderGeometry(0.12, 0.12, 0.1, 28), rail);
        wheel.rotation.x = Math.PI / 2;
        wheel.position.set(x, 0, 0.23);
        unit.add(wheel);
      }
      gyros.add(unit);
    }

    this.group.traverse((thing) => {
      if (thing instanceof Mesh && thing.material !== this.rays) {
        thing.castShadow = thing.receiveShadow = true;
      }
    });
    this.fold({});
  }

  fold({ door = 1, panels = 1, dishes = 1 }: Record<string, number>) {
    this.door.rotation.x = -door * 1.92;
    for (const { hinge, closed } of this.wings) hinge.rotation.y = closed * (1 - panels);
    for (const { arm, closed } of this.dishes) arm.rotation.x = closed * (1 - dishes);
  }

  open(share: number) {
    for (const { material } of this.shells) {
      material.opacity = 1 - 0.9 * share;
      material.depthWrite = share < 0.05;
    }
    this.rays.opacity = 0.09 * share;
    this.rays.visible = share > 0.01;
    for (const skin of this.skins) skin.castShadow = share < 0.3;
  }
}
