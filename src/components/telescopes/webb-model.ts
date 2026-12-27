import {
  BackSide,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Float32BufferAttribute,
  FrontSide,
  Group,
  LatheGeometry,
  Mesh,
  MeshStandardMaterial,
  Shape,
  Vector2,
  Vector3,
} from "three";
import { repeated, series } from "../three/studio";
import {
  bar,
  box,
  makeDish,
  makeMaterials,
  makePart,
  type TelescopeModel,
} from "./model-parts";

/** The width of one piece of the mirror, from flat side to flat side, in metres. */
const PIECE = 1.32;
const SIDE = PIECE / Math.sqrt(3);
/** The middle of the main mirror. */
const EYE = { y: 5.5, z: -0.4 };
/** The corners of the sunshield, seen from above, in metres: x and z. */
const CORNERS: [number, number][] = [
  [1.7, 10.6],
  [7.08, 1.1],
  [1.9, -10.6],
  [-1.9, -10.6],
  [-7.08, 1.1],
  [-1.7, 10.6],
];

/** How far the edge of the sunshield is in one direction. The sides bend in a little. */
function edgeAt(angle: number) {
  const [dx, dz] = [Math.sin(angle), Math.cos(angle)];
  for (let i = 0; i < CORNERS.length; i++) {
    const [ax, az] = CORNERS[i];
    const [bx, bz] = CORNERS[(i + 1) % CORNERS.length];
    const [ex, ez] = [bx - ax, bz - az];
    const cross = dx * ez - dz * ex;
    if (Math.abs(cross) < 1e-9) continue;
    const far = (ax * ez - az * ex) / cross;
    const along = (ax * dz - az * dx) / cross;
    if (far > 0 && along >= -1e-6 && along <= 1 + 1e-6) {
      const long = Math.hypot(ex, ez);
      return {
        far: far - 0.075 * long * Math.sin(Math.PI * along) ** 1.2,
        along,
        side: i,
      };
    }
  }
  return { far: 1, along: 0, side: 0 };
}

/** One layer: a thin sheet with creases that run from the middle to the corners. */
function makeSheet(size: number, seed: number) {
  const [across, round] = [26, 264];
  const next = series(seed);
  const waves = Array.from({ length: 5 }, () => ({
    count: 6 + Math.floor(next() * 22),
    turn: next() * 7,
    high: 0.003 + next() * 0.007,
  }));
  const points: number[] = [];
  const uv: number[] = [];
  const faces: number[] = [];
  for (let i = 0; i <= round; i++) {
    const angle = ((i % round) / round) * Math.PI * 2;
    const { far, along, side } = edgeAt(angle);
    for (let j = 0; j <= across; j++) {
      const share = j / across;
      const r = far * size * share;
      // The sheet is tightest towards the corners and hangs a little in between.
      const slack = Math.sin(Math.PI * along);
      let y = 0.62 * share ** 1.7 - 0.1 * slack * share;
      for (const { count, turn, high } of waves) {
        y += Math.sin(angle * count + turn + side) * high * share * (0.5 + slack);
      }
      const [x, z] = [Math.sin(angle) * r, Math.cos(angle) * r];
      points.push(x, y, z);
      uv.push(x / 7, z / 7);
      if (i < round && j < across) {
        const at = i * (across + 1) + j;
        faces.push(at, at + 1, at + across + 1, at + 1, at + across + 2, at + across + 1);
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

function makeHexagon() {
  const shape = new Shape();
  const r = SIDE - 0.035;
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    const [x, y] = [Math.cos(angle) * r, Math.sin(angle) * r];
    if (i) shape.lineTo(x, y);
    else shape.moveTo(x, y);
  }
  return new ExtrudeGeometry(shape, {
    depth: 0.05,
    bevelEnabled: true,
    bevelSize: 0.018,
    bevelThickness: 0.018,
    bevelSegments: 2,
  });
}

/** From the hot side to the cold side. */
const heats = ["#ff4a14", "#f08a2a", "#a08a86", "#3f7fc0", "#1647a8"];

/**
 * The Webb telescope in three dimensions, simplified. The sunshield lies flat, the mirror
 * stands on it and looks forward. One unit is one metre.
 */
export class WebbModel implements TelescopeModel {
  readonly group = new Group();
  readonly length = 21.2;
  readonly breadth = 1.05;
  readonly metre = 1;
  private layers: Group[] = [];
  private skins: { material: MeshStandardMaterial; heat: Color }[] = [];
  private sheets = new Group();
  private booms: Mesh[] = [];
  private pallets: { hinge: Group; closed: number }[] = [];
  private wings: { hinge: Group; closed: number }[] = [];
  private helper = new Group();
  private panel = new Group();
  private dish = new Group();

  constructor() {
    const { foil, metal, white, carbon, cells, rear, foiled } = makeMaterials();
    const gold = new MeshStandardMaterial({
      color: "#ffb93f",
      metalness: 0.7,
      roughness: 0.24,
      envMapIntensity: 1.7,
      emissive: "#b06a10",
      emissiveIntensity: 0.3,
    });
    const silver = foiled("#c4cad0", [2, 2], 0.2, 0.36);
    const black = foiled("#23262c", [2, 2], 0.2, 0.5, 0.6);

    // The sunshield: five layers with room between them.
    const shield = makePart(this.group, "shield");
    const wrinkles = repeated(foil, 1.6, 1.6);
    for (let i = 0; i < 5; i++) {
      const layer = new Group();
      const sheet = makeSheet(1 - i * 0.022, 300 + i * 17);
      const skin = (color: string, side: typeof FrontSide | typeof BackSide) => {
        const material = new MeshStandardMaterial({
          color,
          metalness: 0.86,
          roughness: 0.4,
          normalMap: wrinkles,
          normalScale: new Vector2(0.11, 0.11),
          side,
        });
        this.skins.push({ material, heat: new Color(heats[i]) });
        const mesh = new Mesh(sheet, material);
        mesh.renderOrder = i;
        layer.add(mesh);
      };
      skin("#8f969e", FrontSide);
      // The two layers nearest the Sun have a coating that looks pink.
      skin(i < 2 ? "#94727f" : "#8b929a", BackSide);
      this.layers.push(layer);
      this.sheets.add(layer);
    }
    shield.add(this.sheets);
    for (const side of [-1, 1]) {
      const boom = bar(new Vector3(), new Vector3(side * 7, 0.05, 1.1), 0.07, carbon);
      this.booms.push(boom);
      shield.add(boom);
    }
    for (const side of [-1, 1]) {
      const hinge = new Group();
      hinge.position.set(0, -0.12, side * 1.5);
      hinge.add(
        box([2.3, 0.16, 8.9], [0, 0, side * 4.45], black),
        box([2.5, 0.07, 0.3], [0, 0.03, side * 8.8], metal),
        box([0.12, 0.22, 8.9], [-1.15, 0, side * 4.45], metal),
        box([0.12, 0.22, 8.9], [1.15, 0, side * 4.45], metal),
      );
      this.pallets.push({ hinge, closed: -side * (Math.PI / 2 - 0.05) });
      shield.add(hinge);
    }

    // The spacecraft on the hot side: computers, fuel and small engines.
    this.group.add(
      box([2.7, 1.25, 2.7], [0, -0.95, 0], foiled("#b9bec4", [2, 1], 0.2)),
      box([2.9, 0.08, 2.9], [0, -0.32, 0], metal),
      box([1.1, 0.9, 0.06], [-0.5, -0.95, 1.37], black),
      box([0.8, 0.7, 0.06], [0.75, -0.95, 1.37], white),
      box([0.06, 0.9, 1.2], [1.37, -0.95, 0.2], black),
    );
    const panels = makePart(this.group, "panels");
    this.panel.position.set(0, -1.5, -1.35);
    for (let i = 0; i < 5; i++) {
      this.panel.add(
        new Mesh(box([2.1, 0.05, 1.14], [0, 0, 0], metal).geometry, [
          metal,
          metal,
          rear,
          cells,
          metal,
          metal,
        ]).translateZ(-0.7 - i * 1.18),
      );
    }
    this.panel.add(box([0.08, 0.09, 5.8], [0, 0.05, -3], carbon));
    panels.add(this.panel);
    const antenna = makePart(this.group, "antenna");
    this.dish.position.set(0.75, -1.6, 0.7);
    this.dish.add(bar(new Vector3(), new Vector3(0, -0.55, 0), 0.05, metal));
    const bowl = makeDish(0.52, white, metal);
    bowl.position.y = -0.58;
    bowl.rotation.set(Math.PI - 0.35, 0, 0.3);
    this.dish.add(bowl);
    antenna.add(this.dish);

    // The tower that keeps the telescope away from the warm spacecraft.
    const tower = new Mesh(new CylinderGeometry(0.42, 0.55, 2, 24), black);
    tower.position.set(0, 1, -0.8);
    this.group.add(tower);

    // The box with the instruments, behind the mirror.
    const instruments = makePart(this.group, "instruments");
    instruments.add(
      box([2.9, 3, 1.9], [0, EYE.y - 0.7, EYE.z - 2.05], silver),
      box([2.4, 1.1, 1.5], [0, EYE.y + 1.35, EYE.z - 1.95], black),
      box([3.02, 0.08, 2.02], [0, EYE.y + 0.82, EYE.z - 2.05], metal),
      box([3.02, 0.08, 2.02], [0, EYE.y - 2.2, EYE.z - 2.05], metal),
      box([1.2, 1.3, 0.06], [-0.7, EYE.y - 0.8, EYE.z - 3.02], black),
      box([1, 0.8, 0.06], [0.75, EYE.y - 0.4, EYE.z - 3.02], white),
      box([0.06, 1.9, 1.3], [1.47, EYE.y - 0.8, EYE.z - 2.05], black),
      box([0.06, 1.9, 1.3], [-1.47, EYE.y - 0.8, EYE.z - 2.05], black),
    );

    // Eighteen golden pieces. The outer three on both sides fold back.
    const mirror = makePart(this.group, "mirror");
    const eye = new Group();
    eye.position.set(0, EYE.y, EYE.z);
    mirror.add(eye);
    const hexagon = makeHexagon();
    const next = series(12);
    const homes = new Map<number, Group>([[0, eye]]);
    for (const side of [-1, 1]) {
      const hinge = new Group();
      hinge.position.set(side * SIDE * 2.25, 0, -0.1);
      this.wings.push({ hinge, closed: side * 1.75 });
      eye.add(hinge);
      homes.set(side, hinge);
    }
    for (let column = -2; column <= 2; column++) {
      const count = 5 - Math.abs(column);
      for (let i = 0; i < count; i++) {
        const y = (i - (count - 1) / 2) * PIECE;
        const x = column * SIDE * 1.5;
        if (Math.hypot(x, y) < 0.1) continue;
        const home = homes.get(Math.abs(column) === 2 ? Math.sign(column) : 0)!;
        const piece = new Group();
        const face = new Mesh(hexagon, gold);
        const back = new Mesh(
          new CylinderGeometry(SIDE * 0.86, SIDE * 0.6, 0.2, 6),
          carbon,
        );
        back.rotation.set(Math.PI / 2, Math.PI / 6, 0);
        back.position.z = -0.14;
        piece.add(face, back);
        // Together they form a hollow mirror, so each piece leans to the middle.
        piece.position.set(
          x - home.position.x,
          y,
          (x * x + y * y) / 31 - home.position.z,
        );
        if (home === eye) piece.position.setZ((x * x + y * y) / 31);
        piece.rotation.set(
          y / 15.6 + (next() - 0.5) * 0.012,
          -x / 15.6 + (next() - 0.5) * 0.012,
          0,
        );
        home.add(piece);
      }
    }
    const frame = (x: number, height: number) =>
      box([0.09, height, 0.14], [x, 0, -0.42], carbon);
    eye.add(frame(-1.5, 5.2), frame(1.5, 5.2), frame(0, 6), frame(-0.75, 5.8));
    eye.add(frame(0.75, 5.8), box([3.6, 0.1, 0.16], [0, 1.4, -0.42], carbon));
    eye.add(box([3.6, 0.1, 0.16], [0, -1.4, -0.42], carbon));
    // The dark cone in the middle lets the light through to the instruments.
    const cone = new Mesh(
      new LatheGeometry(
        [new Vector2(0.6, 0), new Vector2(0.36, 1.15), new Vector2(0.3, 1.15)],
        6,
      ),
      new MeshStandardMaterial({ color: "#101216", roughness: 0.7, side: DoubleSide }),
    );
    cone.rotation.x = Math.PI / 2;
    eye.add(cone);

    // The small round mirror on its three legs.
    const helper = makePart(this.group, "helper");
    this.helper.position.set(0, EYE.y + 3.1, EYE.z + 0.2);
    const small = new Vector3(0, -3.1, 7);
    const plate = new Mesh(new CylinderGeometry(0.42, 0.42, 0.12, 40), carbon);
    plate.rotation.x = Math.PI / 2;
    plate.position.copy(small);
    const glass = new Mesh(new CylinderGeometry(0.37, 0.37, 0.06, 48), gold);
    glass.rotation.x = Math.PI / 2;
    glass.position.copy(small).add(new Vector3(0, 0, -0.09));
    this.helper.add(plate, glass);
    for (const from of [
      new Vector3(0, 0.15, -0.1),
      new Vector3(-2.3, -4.9, -0.1),
      new Vector3(2.3, -4.9, -0.1),
    ]) {
      this.helper.add(bar(from, small, 0.055, carbon));
    }
    helper.add(this.helper);

    this.group.traverse((thing) => {
      if (thing instanceof Mesh) thing.castShadow = thing.receiveShadow = true;
    });
    // Only the top and bottom layer throw shadows: the others lie between them.
    this.layers.slice(1, 4).forEach((layer) => {
      for (const mesh of layer.children) mesh.castShadow = false;
    });
    this.fold({});
  }

  fold({
    panel = 1,
    pallets = 1,
    booms = 1,
    tight = 1,
    helper = 1,
    wings = 1,
    heat = 0,
    gap = 0,
  }: Record<string, number>) {
    for (const { hinge, closed } of this.pallets)
      hinge.rotation.x = closed * (1 - pallets);
    for (const { hinge, closed } of this.wings) hinge.rotation.y = closed * (1 - wings);
    this.booms.forEach((boom, i) => {
      const share = 0.1 + 0.9 * booms;
      boom.scale.y = share;
      boom.position.set((i ? 3.5 : -3.5) * share, 0.02, 0.55 * share);
      boom.visible = pallets > 0.5;
    });
    this.sheets.visible = pallets > 0.8;
    this.sheets.scale.x = 0.15 + 0.85 * booms;
    this.layers.forEach((layer, i) => {
      const between = (0.03 + 0.09 * tight) * (1 + 5 * gap);
      layer.position.y = i * between;
      layer.scale.y = (0.25 + 0.75 * tight) * (0.35 + i * 0.27) * (1 + 0.5 * gap);
    });
    for (const { material, heat: colour } of this.skins) {
      material.emissive.copy(colour);
      material.emissiveIntensity = heat * 0.75;
    }
    this.helper.rotation.x = -(1 - helper) * 1.5;
    this.helper.scale.setScalar(0.42 + 0.58 * helper);
    this.panel.rotation.x = -0.38 * panel + (1 - panel) * 1.35;
    this.dish.scale.setScalar(0.5 + 0.5 * panel);
  }

  open() {}
}
