import {
  AdditiveBlending,
  BoxGeometry,
  BufferGeometry,
  CylinderGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  LatheGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  type Object3D,
  TorusGeometry,
  Vector2,
  Vector3,
} from "three";
import { makeFoil, repeated } from "../three/studio";
import { bar, cells, makePart, type TelescopeModel } from "./model-parts";

const RADIUS = 1.12;

/** The cover: a sheet that bends round the opening and is highest at the back. */
function sheet(radius: number, height: number, half: number) {
  const [across, up] = [48, 14];
  const points: number[] = [];
  const uv: number[] = [];
  const faces: number[] = [];
  for (let i = 0; i <= across; i++) {
    const angle = -half + (2 * half * i) / across;
    const top = height * (0.42 + 0.58 * Math.cos((angle / half) * 1.45) ** 0.8);
    for (let j = 0; j <= up; j++) {
      const share = j / up;
      const wide = radius * (1 + 0.1 * share);
      points.push(Math.sin(angle) * wide, top * share, -Math.cos(angle) * wide);
      uv.push((i / across) * 3, share * 1.6);
      if (i < across && j < up) {
        const at = i * (up + 1) + j;
        faces.push(at, at + 1, at + up + 1, at + 1, at + up + 2, at + up + 1);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(points, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * The Roman telescope in three dimensions, simplified. The tube points up. The panels stand
 * behind it, with their cells towards the Sun. One unit is about 1.27 metres.
 */
export class RomanModel implements TelescopeModel {
  readonly group = new Group();
  /** From the top of the cover to the dish. */
  readonly length = 9.3;
  readonly breadth = 0.62;
  readonly metre = 1 / 1.27;
  private barrel: MeshStandardMaterial[] = [];
  private rays: MeshBasicMaterial;
  private wings: { hinge: Group; closed: number; open: number }[] = [];
  private visor = new Group();
  private antenna = new Group();

  constructor() {
    const foil = makeFoil();
    const silver = new MeshStandardMaterial({
      color: "#c9ced3",
      metalness: 0.92,
      roughness: 0.34,
      normalMap: repeated(foil, 7, 5),
      normalScale: new Vector2(0.2, 0.2),
      transparent: true,
    });
    const gold = new MeshStandardMaterial({
      color: "#c98f3c",
      metalness: 0.95,
      roughness: 0.3,
      normalMap: repeated(foil, 4, 2),
      normalScale: new Vector2(0.85, 0.85),
    });
    const copper = new MeshStandardMaterial({
      color: "#a8653f",
      metalness: 0.9,
      roughness: 0.36,
      normalMap: repeated(foil, 1, 1),
      normalScale: new Vector2(0.7, 0.7),
    });
    const white = new MeshStandardMaterial({ color: "#dfe3e6", roughness: 0.55 });
    const metal = new MeshStandardMaterial({
      color: "#8d959d",
      metalness: 0.85,
      roughness: 0.38,
    });
    const carbon = new MeshStandardMaterial({ color: "#15181d", roughness: 0.6 });
    const black = new MeshStandardMaterial({
      color: "#07090c",
      roughness: 0.95,
      side: DoubleSide,
      transparent: true,
    });

    // The tube, with rings and thin ribs over its length.
    const barrel = this.part("barrel");
    this.barrel = [silver, black];
    barrel.add(
      this.at(
        new Mesh(new CylinderGeometry(RADIUS, RADIUS, 4.4, 96, 1, true), silver),
        0.8,
      ),
      this.at(
        new Mesh(
          new CylinderGeometry(RADIUS - 0.03, RADIUS - 0.03, 4.38, 96, 1, true),
          black,
        ),
        0.8,
      ),
    );
    for (const y of [-1.4, -0.3, 0.8, 1.9, 3]) {
      const ring = this.at(new Mesh(new TorusGeometry(RADIUS, 0.028, 10, 96), silver), y);
      ring.rotation.x = Math.PI / 2;
      barrel.add(ring);
    }
    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * Math.PI * 2;
      const rib = new Mesh(new BoxGeometry(0.035, 4.36, 0.02), silver);
      rib.position.set(Math.sin(angle) * RADIUS, 0.8, Math.cos(angle) * RADIUS);
      rib.rotation.y = angle;
      barrel.add(rib);
    }
    const back = new Mesh(new CylinderGeometry(RADIUS + 0.03, 0.98, 0.2, 64), metal);
    this.group.add(this.at(back, -1.5));

    // The mirrors and the light that they catch.
    const mirror = this.part("mirror");
    const glass = new MeshStandardMaterial({
      color: "#f2f6fa",
      metalness: 1,
      roughness: 0.04,
      side: DoubleSide,
    });
    const curve = Array.from({ length: 25 }, (_, i) => {
      const r = 0.16 + (0.945 - 0.16) * (i / 24);
      return new Vector2(r, 0.13 * r * r);
    });
    mirror.add(this.at(new Mesh(new LatheGeometry(curve, 96), glass), -1.25));
    const small = this.at(
      new Mesh(new CylinderGeometry(0.26, 0.26, 0.08, 48), glass),
      1.9,
    );
    mirror.add(small);
    for (let i = 0; i < 3; i++) {
      const angle = (i / 3) * Math.PI * 2 + 0.5;
      const [x, z] = [Math.sin(angle), Math.cos(angle)];
      mirror.add(
        bar(
          new Vector3(x * 0.24, 1.9, z * 0.24),
          new Vector3(x * 1.06, 2.05, z * 1.06),
          0.022,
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
    const beam = (top: number, bottom: number, height: number, y: number) => {
      const mesh = this.at(
        new Mesh(new CylinderGeometry(top, bottom, height, 64, 1, true), this.rays),
        y,
      );
      mesh.castShadow = false;
      mirror.add(mesh);
    };
    beam(0.92, 0.92, 5.4, 1.5);
    beam(0.2, 0.9, 2.98, 0.35);
    beam(0.2, 0.05, 3.1, 0.35);

    // The cover above the opening, with its three arms.
    const visor = this.part("visor");
    const cloth = new MeshStandardMaterial({
      color: "#3d434b",
      metalness: 0.55,
      roughness: 0.5,
      normalMap: repeated(foil, 1.6, 1.2),
      normalScale: new Vector2(0.4, 0.4),
      side: DoubleSide,
    });
    this.visor.position.y = 3.02;
    this.visor.add(new Mesh(sheet(RADIUS + 0.02, 1.72, 1.9), cloth));
    this.visor.add(new Mesh(sheet(RADIUS - 0.06, 1.64, 1.86), carbon));
    (this.visor.children[1] as Mesh).material = new MeshStandardMaterial({
      color: "#0c0e12",
      roughness: 0.9,
      side: DoubleSide,
    });
    for (const angle of [-1.1, 0, 1.1]) {
      const [x, z] = [Math.sin(angle), -Math.cos(angle)];
      const top = 1.72 * (0.42 + 0.58 * Math.cos((angle / 1.9) * 1.45) ** 0.8);
      this.visor.add(
        bar(
          new Vector3(x * 1.17, 0, z * 1.17),
          new Vector3(x * 1.27, top, z * 1.27),
          0.03,
          metal,
        ),
      );
    }
    visor.add(this.visor);

    // Six panels in a row. The outer ones turn in towards the tube when they are folded.
    const panels = this.part("panels");
    const face = new MeshStandardMaterial({
      map: cells(),
      metalness: 0.35,
      roughness: 0.22,
    });
    const rear = new MeshStandardMaterial({
      color: "#9aa2aa",
      metalness: 0.7,
      roughness: 0.42,
      normalMap: repeated(foil, 1, 5),
      normalScale: new Vector2(0.14, 0.14),
    });
    const WIDE = 0.78;
    const panel = (x: number) => {
      const board = new Mesh(new BoxGeometry(WIDE - 0.04, 4.5, 0.05), [
        metal,
        metal,
        metal,
        metal,
        rear,
        face,
      ]);
      board.position.x = x;
      const all = new Group();
      all.add(board);
      for (const y of [-1.5, 0, 1.5]) {
        const beam = new Mesh(new BoxGeometry(WIDE - 0.1, 0.05, 0.06), carbon);
        beam.position.set(x, y, 0.05);
        all.add(beam);
      }
      return all;
    };
    const row = new Group();
    row.position.set(0, 0.3, -RADIUS - 0.24);
    row.add(panel(-WIDE / 2), panel(WIDE / 2));
    for (const side of [-1, 1]) {
      const inner = new Group();
      inner.position.x = side * WIDE;
      inner.add(panel((side * WIDE) / 2));
      const outer = new Group();
      outer.position.x = side * WIDE;
      outer.add(panel((side * WIDE) / 2));
      inner.add(outer);
      row.add(inner);
      this.wings.push(
        { hinge: inner, closed: -side * 1.45, open: -side * 0.14 },
        { hinge: outer, closed: -side * 0.75, open: -side * 0.1 },
      );
    }
    panels.add(row);
    for (const x of [-0.55, 0.55]) {
      for (const y of [-0.9, 1.6]) {
        this.group.add(
          bar(new Vector3(x, y, -0.95), new Vector3(x, y, -RADIUS - 0.2), 0.04, metal),
        );
      }
    }

    // The frame that carries the instruments.
    for (let i = 0; i < 6; i++) {
      const [a, b] = [(i / 6) * Math.PI * 2, ((i + 0.5) / 6) * Math.PI * 2];
      const top = new Vector3(Math.sin(a) * 0.95, -1.55, Math.cos(a) * 0.95);
      for (const angle of [b, b - Math.PI / 3]) {
        this.group.add(
          bar(
            top,
            new Vector3(Math.sin(angle) * 1.05, -2.5, Math.cos(angle) * 1.05),
            0.045,
            carbon,
          ),
        );
      }
    }
    const core = new Mesh(new CylinderGeometry(0.55, 0.62, 0.95, 32), gold);
    this.group.add(this.at(core, -2.02));

    const camera = this.part("camera");
    const box = new Mesh(new BoxGeometry(1.05, 0.82, 0.8), white);
    box.position.set(0.72, -2.02, 0.55);
    camera.add(box);
    for (let i = 0; i < 7; i++) {
      const fin = new Mesh(new BoxGeometry(0.98, 0.018, 0.05), metal);
      fin.position.set(0.72, -2.33 + i * 0.105, 0.97);
      camera.add(fin);
    }
    const coronagraph = this.part("coronagraph");
    const chest = new Mesh(new BoxGeometry(0.78, 0.6, 0.66), copper);
    chest.position.set(-0.68, -2.08, 0.6);
    const lid = new Mesh(new BoxGeometry(0.6, 0.12, 0.5), white);
    lid.position.set(-0.68, -1.72, 0.6);
    const lens = new Mesh(new CylinderGeometry(0.13, 0.13, 0.1, 32), carbon);
    lens.position.set(-0.68, -2.08, 0.95);
    lens.rotation.x = Math.PI / 2;
    coronagraph.add(chest, lid, lens);

    // The spacecraft below: computers, fuel and small engines.
    const craft = new Mesh(new CylinderGeometry(1.28, 1.28, 1.15, 6), gold);
    craft.rotation.y = Math.PI / 6;
    this.group.add(this.at(craft, -3.1));
    for (const y of [-2.52, -3.68]) {
      const plate = new Mesh(new CylinderGeometry(1.33, 1.33, 0.05, 6), metal);
      plate.rotation.y = Math.PI / 6;
      this.group.add(this.at(plate, y));
    }
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2;
      const box = new Mesh(new BoxGeometry(0.62, 0.62, 0.06), i % 2 ? carbon : white);
      box.position.set(Math.sin(angle) * 1.12, -3.1, Math.cos(angle) * 1.12);
      box.rotation.y = angle;
      this.group.add(box);
      const nozzle = new Mesh(new CylinderGeometry(0.05, 0.12, 0.2, 20, 1, true), metal);
      nozzle.position.set(Math.sin(angle) * 0.85, -3.8, Math.cos(angle) * 0.85);
      this.group.add(nozzle);
    }

    // The dish on its arm.
    const antenna = this.part("antenna");
    this.antenna.position.set(-0.6, -3.7, 0.3);
    const joint = new Vector3(-0.55, -0.75, 0);
    this.antenna.add(bar(new Vector3(), joint, 0.05, metal));
    const dish = new Group();
    dish.position.copy(joint);
    dish.rotation.z = 2.35;
    const bowl = Array.from({ length: 21 }, (_, i) => {
      const r = (0.67 * i) / 20;
      return new Vector2(r, 0.42 * r * r);
    });
    dish.add(
      new Mesh(
        new LatheGeometry(bowl, 64),
        new MeshStandardMaterial({ color: "#e4e7ea", roughness: 0.42, side: DoubleSide }),
      ),
    );
    for (let i = 0; i < 3; i++) {
      const angle = (i / 3) * Math.PI * 2;
      dish.add(
        bar(
          new Vector3(Math.sin(angle) * 0.4, 0.07, Math.cos(angle) * 0.4),
          new Vector3(0, 0.55, 0),
          0.012,
          metal,
        ),
      );
    }
    dish.add(this.at(new Mesh(new CylinderGeometry(0.07, 0.04, 0.1, 20), metal), 0.55));
    this.antenna.add(dish);
    antenna.add(this.antenna);

    this.group.traverse((thing) => {
      if (thing instanceof Mesh && thing.material !== this.rays) {
        thing.castShadow = thing.receiveShadow = true;
      }
    });
    this.fold({ panels: 1, antenna: 1, visor: 1 });
  }

  private part(name: string) {
    return makePart(this.group, name);
  }

  private at<T extends Object3D>(thing: T, y: number) {
    thing.position.y = y;
    return thing;
  }

  fold({ panels = 1, antenna = 1, visor = 1 }: Record<string, number>) {
    for (const { hinge, closed, open } of this.wings) {
      hinge.rotation.y = closed + (open - closed) * panels;
    }
    this.visor.scale.y = 0.03 + 0.97 * visor;
    this.antenna.rotation.z = (1 - antenna) * 1.25;
    this.antenna.scale.setScalar(0.45 + 0.55 * antenna);
  }

  /** Makes the tube see-through, so the mirrors show, with the light that they catch. */
  open(share: number) {
    for (const material of this.barrel) {
      material.opacity = 1 - 0.9 * share;
      material.depthWrite = share < 0.05;
    }
    this.rays.opacity = 0.1 * share;
    this.rays.visible = share > 0.01;
    for (const thing of this.group.children) {
      if (thing.userData.part !== "barrel") continue;
      for (const mesh of thing.children) mesh.castShadow = share < 0.3;
    }
  }
}
