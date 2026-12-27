import {
  BoxGeometry,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  LatheGeometry,
  type Material,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  type Object3D,
  PlaneGeometry,
  Shape,
  ShapeGeometry,
  type Texture,
  TorusGeometry,
  Vector2,
  Vector3,
} from "three";
import { makeFoil, paintTexture, repeated, series } from "../three/studio";

/**
 * The Space Shuttle in metres, our own simplified model. The nose points up (y), the tail and
 * the cargo doors face the viewer (z) and the belly faces the tank. The engines of the
 * orbiter end near y = -5.6 and its nose is at y = 41, as in shuttle-drawing.tsx.
 */

/** The middle of the big tank, behind the orbiter. */
export const TANK_Z = -7.6;
const BOOSTER_X = 6.15;

/** From where to where the cargo bay runs. */
const BAY = [12.5, 30.625];

const smooth = (share: number) => share * share * (3 - 2 * share);
const clamp = (value: number) => Math.min(Math.max(value, 0), 1);

/** Half the width, the belly and the back of the hull at each height, from tail to nose. */
const hull: [y: number, half: number, belly: number, back: number][] = [
  [4.2, 2.7, -2.3, 2.7],
  [8, 2.75, -2.55, 2.75],
  [14, 2.7, -2.6, 2.75],
  [30, 2.68, -2.6, 2.75],
  [32.5, 2.62, -2.58, 2.8],
  [34, 2.5, -2.5, 2.62],
  [35.6, 2.28, -2.4, 1.72],
  [37.2, 1.92, -2.25, 0.95],
  [38.8, 1.42, -2.0, 0.28],
  [40, 0.9, -1.72, -0.28],
  [40.7, 0.48, -1.42, -0.62],
  [41, 0.02, -1.02, -1.0],
];

/** A round back on a flat belly. `at` runs from 0 at the middle of the belly, all around. */
function edgeOf(half: number, belly: number, back: number, at: number) {
  const angle = at * Math.PI * 2 - Math.PI / 2;
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  const middle = belly + (back - belly) * 0.45;
  // Low corners are nearly square, the back is a half circle.
  const power = s < 0 ? 0.42 : 0.82;
  return [
    Math.sign(c) * Math.abs(c) ** power * half,
    middle +
      Math.sign(s) * Math.abs(s) ** power * (s < 0 ? middle - belly : back - middle),
  ];
}

function makeHull() {
  const rows: typeof hull = [];
  for (let i = 0; i < hull.length - 1; i++) {
    for (let k = 0; k < 4; k++) {
      const share = k / 4;
      rows.push(
        hull[i].map(
          (value, j) => value + (hull[i + 1][j] - value) * share,
        ) as (typeof hull)[0],
      );
    }
  }
  rows.push(hull.at(-1)!);
  const around = 72;
  const places: number[] = [];
  const spots: number[] = [];
  const faces: number[] = [];
  /** The faces over the cargo bay, which make way for the doors. */
  const hatch: number[] = [];
  rows.forEach(([y, half, belly, back]) => {
    for (let i = 0; i <= around; i++) {
      const [x, z] = edgeOf(half, belly, back, i / around);
      places.push(x, y, z);
      spots.push(i / around, (y - 4.2) / 36.8);
    }
  });
  for (let row = 0; row < rows.length - 1; row++) {
    for (let i = 0; i < around; i++) {
      const a = row * (around + 1) + i;
      const b = a + around + 1;
      const isHatch =
        i >= 21 &&
        i < 51 &&
        rows[row][0] > BAY[0] - 0.1 &&
        rows[row + 1][0] < BAY[1] + 0.1;
      (isHatch ? hatch : faces).push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  const geometry = new BufferGeometry()
    .setAttribute("position", new Float32BufferAttribute(places, 3))
    .setAttribute("uv", new Float32BufferAttribute(spots, 2))
    .setIndex([...faces, ...hatch]);
  geometry.computeVertexNormals();
  return [geometry.clone().setIndex(faces), geometry.clone().setIndex(hatch)];
}

/** The whole hull cut through, as a wall at one end of the bay. */
function bulkhead(y: number) {
  const wall = new Shape(
    Array.from({ length: 48 }, (_, i) => new Vector2(...edgeOf(2.64, -2.5, 2.7, i / 48))),
  );
  return new ShapeGeometry(wall)
    .applyMatrix4(
      // Its sides are x and z.
      new Matrix4().makeBasis(
        new Vector3(1, 0, 0),
        new Vector3(0, 0, 1),
        new Vector3(0, -1, 0),
      ),
    )
    .translate(0, y, 0);
}

/** A thin wing through an outline: thick in the middle, sharp at its edges. */
function makeWing(outline: [x: number, y: number][], thick: number, inner: number) {
  const steps = 26;
  const across = 14;
  const [first, last] = [outline[0][0], outline.at(-1)![0]];
  /** The front and the back of the wing at a distance from the middle. */
  const edges = (x: number) => {
    const at = outline.findIndex(([ox], i) => i > 0 && x <= ox + 1e-6);
    const [[x0, y0], [x1, y1]] = [outline[at - 1], outline[at]];
    return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
  };
  const back = (x: number) => 5.3 + (x > 10.8 ? (x - 10.8) * 1.4 : (x - inner) * 0.06);
  const places: number[] = [];
  const spots: number[] = [];
  const faces: number[] = [];
  for (const side of [1, -1]) {
    const start = places.length / 3;
    for (let i = 0; i <= steps; i++) {
      const x = first + ((last - first) * i) / steps;
      const [front, rear] = [edges(x), back(x)];
      const high = thick * (1 - 0.72 * (i / steps));
      for (let k = 0; k <= across; k++) {
        const share = k / across;
        // Blunt in front and thin behind, like a real wing.
        const bulge = 2.4 * (Math.sqrt(share) - share) * (1.15 - 0.15 * share);
        places.push(x, front + (rear - front) * share, side * high * 0.5 * bulge);
        spots.push(x / 12, (front + (rear - front) * share - 4) / 24);
      }
    }
    for (let i = 0; i < steps; i++) {
      for (let k = 0; k < across; k++) {
        const a = start + i * (across + 1) + k;
        const b = a + across + 1;
        if (side > 0) faces.push(a, a + 1, b, a + 1, b + 1, b);
        else faces.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
  }
  const smoothed = new BufferGeometry()
    .setAttribute("position", new Float32BufferAttribute(places, 3))
    .setAttribute("uv", new Float32BufferAttribute(spots, 2))
    .setIndex(faces);
  smoothed.computeVertexNormals();
  // White on top, dark tiles below and a grey front edge. All of it is one skin: layers on
  // top of each other flicker when they are seen from far away.
  const geometry = smoothed.toNonIndexed();
  const count = geometry.getAttribute("position").count / 3;
  const colours: number[] = [];
  const [top, under, edge] = ["#eceeef", "#1d2025", "#33373c"].map((c) => new Color(c));
  for (let face = 0; face < count; face++) {
    const k = Math.floor(face / 2) % across;
    const isOut = geometry.getAttribute("position").getX(face * 3) > 3.4;
    const colour = face >= count / 2 ? under : k < 2 && isOut ? edge : top;
    for (let i = 0; i < 3; i++) colours.push(...colour.toArray());
  }
  return geometry.setAttribute("color", new Float32BufferAttribute(colours, 3));
}

const wingOutline: [number, number][] = [
  [2.2, 27.5],
  [3.2, 24.6],
  [4.6, 21.2],
  [11.3, 11.2],
  [11.9, 9.4],
];

/** Square tiles with small differences, as on the real belly. */
function tiles(base: [h: number, s: number, l: number], spread: number) {
  const next = series(314);
  return paintTexture(512, 512, (c, width, height) => {
    const size = 16;
    for (let y = 0; y < height; y += size) {
      for (let x = 0; x < width; x += size) {
        c.fillStyle = `hsl(${base[0]} ${base[1]}% ${base[2] + (next() - 0.5) * spread}%)`;
        c.fillRect(x, y, size, size);
      }
    }
    c.fillStyle = "rgb(0 0 0 / 0.16)";
    for (let i = 0; i < width; i += size) {
      c.fillRect(i, 0, 1, height);
      c.fillRect(0, i, width, 1);
    }
  });
}

/** The skin of the hull. It runs around from the middle of the belly, and up to the nose. */
function hullSkin() {
  const next = series(27);
  return paintTexture(2048, 2048, (c, width, height) => {
    const up = (metres: number) => height * (1 - (metres - 4.2) / 36.8);
    c.fillStyle = "#eceeef";
    c.fillRect(0, 0, width, height);
    // Blankets and white tiles.
    for (let y = 0; y < height; y += 32) {
      for (let x = 0; x < width; x += 32) {
        c.fillStyle = `rgb(40 50 62 / ${(next() * 0.045).toFixed(3)})`;
        c.fillRect(x, y, 32, 32);
      }
    }
    c.strokeStyle = "rgb(40 50 62 / 0.1)";
    c.lineWidth = 1;
    for (let i = 0; i < width; i += 32) {
      c.strokeRect(i, -2, 32, height + 4);
      c.strokeRect(-2, i, width + 4, 32);
    }
    // The dark belly climbs a little higher at the nose.
    c.fillStyle = "#1c1f24";
    for (const side of [0, 1]) {
      const at = (share: number) => (side ? 1 - share : share) * width;
      c.beginPath();
      c.moveTo(at(0), 0);
      c.lineTo(at(0.5), 0);
      c.lineTo(at(0.5), up(40.1));
      c.bezierCurveTo(at(0.4), up(39.7), at(0.34), up(37.5), at(0.24), up(34));
      c.lineTo(at(0.175), up(29));
      c.lineTo(at(0.165), height);
      c.lineTo(at(0), height);
      c.fill();
    }
    // Panels of the cargo doors.
    c.strokeStyle = "rgb(30 38 48 / 0.42)";
    c.lineWidth = 3;
    for (const metres of [12.6, 17.2, 21.8, 26.4, 31]) {
      c.beginPath();
      c.moveTo(width * 0.29, up(metres));
      c.lineTo(width * 0.71, up(metres));
      c.stroke();
    }
    for (const x of [0.29, 0.5, 0.71]) {
      c.beginPath();
      c.moveTo(width * x, up(12.6));
      c.lineTo(width * x, up(31));
      c.stroke();
    }
    // Windows: six in front and two that look up.
    c.fillStyle = "#06080b";
    for (const side of [-1, 1]) {
      for (const [from, to, low, high, slant] of [
        [0.006, 0.05, 34.55, 35.6, 0],
        [0.056, 0.098, 34.3, 35.4, 0.25],
        [0.103, 0.14, 33.8, 34.9, 0.5],
      ]) {
        const at = (share: number) => width * (0.5 + side * share);
        c.beginPath();
        c.moveTo(at(from), up(low));
        c.lineTo(at(to), up(low - slant));
        c.lineTo(at(to - 0.004), up(high - slant - 0.12));
        c.lineTo(at(from), up(high));
        c.fill();
      }
      c.fillRect(width * (0.5 + side * 0.035) - 24, up(32.9), 48, 26);
    }
    // The small steering engines in the nose.
    c.fillStyle = "#15181c";
    for (const [x, metres] of [
      [0.36, 37.6],
      [0.36, 37.1],
      [0.64, 37.6],
      [0.64, 37.1],
      [0.46, 38],
      [0.5, 38],
      [0.54, 38],
    ]) {
      c.beginPath();
      c.ellipse(width * x, up(metres), 15, 9, 0, 0, 7);
      c.fill();
    }
    // Names along the side read from the tail to the nose.
    c.fillStyle = "#1c2128";
    const write = (
      text: string,
      x: number,
      metres: number,
      size: number,
      turn: number,
    ) => {
      c.save();
      c.translate(width * x, up(metres));
      c.rotate(turn);
      c.scale(1, 0.44);
      c.font = `700 ${size}px Archivo, Arial, sans-serif`;
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillText(text, 0, 0);
      c.restore();
    };
    write("United States", 0.268, 20.5, 92, -Math.PI / 2);
    write("United States", 0.732, 20.5, 92, Math.PI / 2);
    write("Discovery", 0.275, 31.8, 56, -Math.PI / 2);
    write("Discovery", 0.725, 31.8, 56, Math.PI / 2);
    for (const [x, turn] of [
      [0.268, -Math.PI / 2],
      [0.732, Math.PI / 2],
    ]) {
      c.save();
      c.translate(width * x, up(13.6));
      c.rotate(turn);
      c.scale(1, 0.44);
      paintFlag(c, -52, -30, 104);
      c.restore();
    }
  });
}

function paintFlag(c: CanvasRenderingContext2D, x: number, y: number, wide: number) {
  const high = wide * 0.58;
  for (let i = 0; i < 13; i++) {
    c.fillStyle = i % 2 ? "#f3f4f5" : "#b22a38";
    c.fillRect(x, y + (high * i) / 13, wide, high / 13 + 0.5);
  }
  c.fillStyle = "#29386f";
  c.fillRect(x, y, wide * 0.42, (high * 7) / 13);
}

function decal(paint: (c: CanvasRenderingContext2D) => void, wide: number, high: number) {
  const texture = paintTexture(512, (512 * high) / wide, (c) => paint(c));
  return new Mesh(
    new PlaneGeometry(wide, high),
    new MeshStandardMaterial({
      map: texture,
      transparent: true,
      roughness: 0.7,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    }),
  );
}

/** An engine bell that hangs down from y = 0, with rings and a dark inside. */
function makeBell(wide: number, long: number, outside: Material, inside: Material) {
  const curve = Array.from({ length: 16 }, (_, i) => {
    const share = i / 15;
    return new Vector2((wide / 2) * (0.3 + 0.7 * share ** 0.55), -long * share);
  });
  const bell = new Group();
  bell.add(new Mesh(new LatheGeometry(curve, 40), outside));
  const inner = new Mesh(new LatheGeometry(curve, 40), inside);
  inner.scale.set(0.95, 0.99, 0.95);
  bell.add(inner);
  for (const share of [0.35, 0.6, 0.82, 0.99]) {
    const ring = new Mesh(
      new TorusGeometry((wide / 2) * (0.3 + 0.7 * share ** 0.55), 0.045, 6, 40),
      outside,
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = -long * share;
    bell.add(ring);
  }
  return bell;
}

/** Foam with the lines and stains of a sprayed tank. */
function foamSkin() {
  const next = series(8);
  return paintTexture(1024, 2048, (c, width, height) => {
    c.fillStyle = "#b25f2a";
    c.fillRect(0, 0, width, height);
    for (let i = 0; i < 900; i++) {
      const light = next() > 0.5;
      c.fillStyle = light
        ? `rgb(226 148 88 / ${(next() * 0.1).toFixed(3)})`
        : `rgb(92 38 10 / ${(next() * 0.12).toFixed(3)})`;
      c.fillRect(next() * width, next() * height, 20 + next() * 220, 2 + next() * 16);
    }
    c.fillStyle = "rgb(70 28 8 / 0.4)";
    for (const y of [0.24, 0.355, 0.62, 0.86]) c.fillRect(0, height * y, width, 4);
    // Ribs between the two tanks inside.
    c.fillStyle = "rgb(70 28 8 / 0.26)";
    for (let x = 0; x < width; x += 12) c.fillRect(x, height * 0.24, 4, height * 0.115);
  });
}

/** Everything the scenes need to move. */
export class ShuttleModel {
  readonly group = new Group();
  readonly orbiter = new Group();
  readonly tank = new Group();
  readonly boosters = [new Group(), new Group()] as const;
  /** Glows from dark to orange when the air heats it. */
  private belly: MeshStandardMaterial[] = [];
  private doors: Group[] = [];
  private bay = new Group();
  private hatch = new Mesh();
  private gear = new Group();

  constructor() {
    const foil = makeFoil(128, 60);
    const dents = repeated(foil as Texture, 3, 10);
    const paint = (color: string, more = {}) =>
      new MeshStandardMaterial({
        color,
        roughness: 0.5,
        metalness: 0.04,
        side: DoubleSide,
        normalMap: dents,
        normalScale: new Vector2(0.03, 0.03),
        ...more,
      });
    const white = paint("#e9ebed");
    const dark = paint("#1d2025", { roughness: 0.62 });
    const steel = paint("#8d949b", { metalness: 0.9, roughness: 0.36 });
    const soot = paint("#17130f", { roughness: 0.9 });
    this.makeOrbiter(white, dark, steel, soot);
    this.makeTank(steel);
    this.makeBoosters(white, dark, steel, soot);
    this.group.add(this.orbiter, this.tank, ...this.boosters);
    this.group.traverse((thing) => {
      if (thing instanceof Mesh) thing.castShadow = thing.receiveShadow = true;
    });
  }

  private makeOrbiter(white: Material, dark: Material, steel: Material, soot: Material) {
    const add = (thing: Object3D) => this.orbiter.add(thing);
    const skin = new MeshStandardMaterial({
      map: hullSkin(),
      roughness: 0.48,
      metalness: 0.02,
      side: DoubleSide,
    });
    // Only the belly glows: the dark part of the skin, worked out from the way it faces.
    const heated = (material: MeshStandardMaterial) => {
      material.emissive.set("#ff5a1c");
      material.emissiveIntensity = 0;
      material.onBeforeCompile = (shader) => {
        shader.vertexShader = shader.vertexShader
          .replace("#include <common>", "#include <common>\nvarying float vBelly;")
          .replace(
            "#include <beginnormal_vertex>",
            "#include <beginnormal_vertex>\nvBelly = clamp(-normal.z * 1.2 + 0.1, 0.0, 1.0) * (0.45 + 0.55 * smoothstep(10.0, 40.0, position.y)) + smoothstep(38.5, 41.0, position.y) * 0.9;",
          );
        shader.fragmentShader = shader.fragmentShader
          .replace("#include <common>", "#include <common>\nvarying float vBelly;")
          .replace(
            "#include <emissivemap_fragment>",
            "#include <emissivemap_fragment>\ntotalEmissiveRadiance *= vBelly;",
          );
      };
      this.belly.push(material);
      return material;
    };
    heated(skin);
    const [hull, hatch] = makeHull();
    this.hatch = new Mesh(hatch, skin);
    add(new Mesh(hull, skin));
    add(this.hatch);
    // The flat end behind, where the engines stand.
    const end = new Mesh(new BoxGeometry(5, 0.5, 4.6), dark);
    end.position.set(0, 4.3, 0.2);
    add(end);

    const wing = makeWing(wingOutline, 1.5, 2.2);
    const tiled = heated(
      paint2("#ffffff", tiles([210, 6, 94], 6), { vertexColors: true }),
    );
    for (const side of [-1, 1]) {
      const mesh = new Mesh(wing, tiled);
      mesh.scale.x = side;
      mesh.position.z = -1.75;
      add(mesh);
      // The flaps behind the wing.
      const seam = new Mesh(new BoxGeometry(8.4, 0.08, 0.08), dark);
      seam.position.set(side * 6.9, 7.6, -1.42);
      seam.rotation.z = side * 0.03;
      add(seam);

      // The round housings of the small engines beside the tail.
      const pod = new Mesh(
        new LatheGeometry(
          [
            [0.62, 0],
            [1.28, 0.5],
            [1.42, 2.2],
            [1.3, 4.6],
            [0.84, 6.6],
            [0.02, 7.9],
          ].map(([x, y]) => new Vector2(x, y)),
          32,
        ),
        white,
      );
      pod.scale.set(1, 1, 0.95);
      pod.position.set(side * 1.85, 4.2, 2.35);
      pod.rotation.x = 0.05;
      add(pod);
      const small = makeBell(1.1, 1.2, steel, soot);
      small.position.set(side * 1.85, 4.3, 2.4);
      add(small);
      const engine = makeBell(2.3, 3.1, steel, soot);
      engine.position.set(side * 1.36, 3.4, -0.65);
      engine.rotation.x = -0.12;
      add(engine);
    }
    const engine = makeBell(2.3, 3.1, steel, soot);
    engine.position.set(0, 3.4, 1.5);
    engine.rotation.x = -0.2;
    add(engine);
    const flap = new Mesh(new BoxGeometry(5, 2.3, 0.3), dark);
    flap.position.set(0, 3.1, -2.25);
    add(flap);

    const fin = new Shape([
      new Vector2(5.4, 0),
      new Vector2(13.2, 0),
      new Vector2(11.6, 0.9),
      new Vector2(5.9, 7.9),
      new Vector2(2.9, 7.9),
    ]);
    add(plateMesh(fin, 0.42, white));
    add(
      plateMesh(
        new Shape([
          new Vector2(5.4, 0.2),
          new Vector2(6.6, 0.2),
          new Vector2(4, 7.85),
          new Vector2(2.8, 7.85),
        ]),
        0.5,
        paint2("#cfd4d8", null),
      ),
    );

    const usa = decal(
      (c) => {
        c.fillStyle = "#1c2128";
        c.font = "700 190px Archivo, Arial, sans-serif";
        c.textAlign = "center";
        c.textBaseline = "middle";
        c.fillText("USA", 256, 128);
      },
      4.4,
      2.2,
    );
    usa.position.set(-6.8, 10.8, -1.18);
    usa.rotation.x = 0.03;
    add(usa);
    const flag = decal((c) => paintFlag(c, 0, 0, 512), 2.6, 1.5);
    flag.position.set(6.4, 10.8, -1.18);
    add(flag);

    this.makeBay(white, steel);
    this.makeGear(steel, dark);
  }

  /** The cargo bay. Its two doors swing out sideways. */
  private makeBay(white: Material, steel: Material) {
    const lining = paint2("#a9afb3", null);
    const [low, high] = BAY;
    const long = high - low;
    const middle = (low + high) / 2;
    const floor = new Mesh(
      new CylinderGeometry(2.35, 2.35, long, 32, 1, true, Math.PI / 2, Math.PI),
      lining,
    );
    floor.position.set(0, middle, 0.8);
    this.bay.add(floor);
    for (const y of [low, high]) this.bay.add(new Mesh(bulkhead(y), lining));
    for (let y = low + 1.6; y < high; y += 2.5) {
      const rib = new Mesh(new TorusGeometry(2.3, 0.09, 6, 30, Math.PI), steel);
      rib.position.set(0, y, 0.8);
      rib.rotation.x = -Math.PI / 2;
      this.bay.add(rib);
    }
    for (const side of [-1, 1]) {
      const sill = new Mesh(new BoxGeometry(0.42, long, 0.16), white);
      sill.position.set(side * 2.48, middle, 0.74);
      this.bay.add(sill);
      const hinge = new Group();
      hinge.position.set(side * 2.62, middle, 0.75);
      const door = new Mesh(
        new CylinderGeometry(2.68, 2.68, long, 32, 1, true, side > 0 ? 0 : -1.35, 1.35),
        white,
      );
      door.position.set(-side * 2.62, 0, -0.67);
      hinge.add(door);
      const inner = door.clone();
      inner.material = paint2("#aab4bd", null, { metalness: 0.75, roughness: 0.3 });
      inner.scale.set(0.985, 0.995, 0.985);
      hinge.add(inner);
      this.doors.push(hinge);
      this.bay.add(hinge);
    }
    this.bay.visible = false;
    this.orbiter.add(this.bay);
  }

  private makeGear(steel: Material, dark: Material) {
    for (const [x, y] of [
      [-3.4, 12.2],
      [3.4, 12.2],
      [0, 33.8],
    ]) {
      const leg = new Mesh(new CylinderGeometry(0.14, 0.18, 2.6, 12), steel);
      leg.rotation.x = Math.PI / 2;
      leg.position.set(x, y, -3.4);
      this.gear.add(leg);
      for (const side of [-0.34, 0.34]) {
        const wheel = new Mesh(new CylinderGeometry(0.56, 0.56, 0.34, 28), dark);
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(x + side, y, -4.7);
        this.gear.add(wheel);
      }
    }
    this.gear.visible = false;
    this.orbiter.add(this.gear);
  }

  private makeTank(steel: Material) {
    const foam = new MeshStandardMaterial({
      map: foamSkin(),
      roughness: 0.86,
      normalMap: repeated(makeFoil(128, 90) as Texture, 6, 14),
      normalScale: new Vector2(0.13, 0.13),
    });
    const curve: Vector2[] = [new Vector2(0.01, 8.6)];
    for (let i = 0; i <= 10; i++) {
      const angle = (i / 10) * (Math.PI / 2);
      curve.push(new Vector2(Math.sin(angle) * 4.2, 10.9 - Math.cos(angle) * 2.3));
    }
    for (let i = 1; i <= 14; i++) curve.push(new Vector2(4.2, 10.9 + (32.1 * i) / 14));
    for (let i = 1; i <= 24; i++) {
      const share = i / 24;
      curve.push(new Vector2(4.2 * (1 - share ** 1.9) ** 0.86 + 0.03, 43 + 12 * share));
    }
    const body = new Mesh(new LatheGeometry(curve, 80), foam);
    this.tank.add(body);
    const tip = new Mesh(new CylinderGeometry(0.06, 0.4, 1.4, 20), steel);
    tip.position.y = 55.4;
    this.tank.add(tip);
    for (const [x, z, wide] of [
      [1.6, 3.98, 0.42],
      [2.3, 3.62, 0.12],
      [-1.6, 3.98, 0.12],
    ]) {
      const pipe = new Mesh(
        new CylinderGeometry(wide / 2, wide / 2, 32, 14),
        wide > 0.3 ? foam : steel,
      );
      pipe.position.set(x, 26.5, z);
      this.tank.add(pipe);
    }
    // The struts that hold the orbiter.
    for (const [x, y] of [
      [-1.8, 11.5],
      [1.8, 11.5],
      [0, 33.4],
    ]) {
      const strut = new Mesh(new CylinderGeometry(0.16, 0.16, 1.5, 10), steel);
      strut.rotation.x = Math.PI / 2;
      strut.position.set(x, y, 4.5);
      this.tank.add(strut);
    }
    this.tank.position.z = TANK_Z;
  }

  private makeBoosters(white: Material, dark: Material, steel: Material, soot: Material) {
    this.boosters.forEach((booster, i) => {
      const side = i ? 1 : -1;
      const add = (thing: Object3D) => booster.add(thing);
      const curve = [
        [2.45, 1.7],
        [1.86, 4.6],
        [1.86, 40.8],
        [1.7, 42],
        [1.24, 43.7],
        [0.5, 45.2],
        [0.01, 45.5],
      ].map(([x, y]) => new Vector2(x, y));
      add(new Mesh(new LatheGeometry(curve, 48), white));
      const bell = makeBell(3.6, 2.6, steel, soot);
      bell.position.y = 2.4;
      add(bell);
      for (const y of [4.6, 8.2, 13, 17.6, 22, 26.6, 31, 35.4, 38.4, 41]) {
        const ring = new Mesh(
          new TorusGeometry(1.87, y > 38 ? 0.05 : 0.075, 8, 48),
          steel,
        );
        ring.rotation.x = Math.PI / 2;
        ring.position.y = y;
        add(ring);
      }
      const band = new Mesh(new CylinderGeometry(1.885, 1.885, 0.5, 48, 1, true), dark);
      band.position.y = 39.4;
      add(band);
      const duct = new Mesh(new BoxGeometry(0.4, 33, 0.22), white);
      duct.position.set(side * 0.7, 22, 1.78);
      add(duct);
      booster.position.set(side * BOOSTER_X, 0, TANK_Z);
    });
  }

  /** How far the cargo doors are open, from 0 to 1. */
  openBay(share: number) {
    this.bay.visible = share > 0.001;
    this.hatch.visible = !this.bay.visible;
    this.doors.forEach((door, i) => {
      door.rotation.y = (i ? 1 : -1) * 2.45 * smooth(clamp(share));
    });
  }

  heat(share: number) {
    for (const material of this.belly) material.emissiveIntensity = share * 1.7;
  }

  lowerGear(share: number) {
    this.gear.visible = share > 0.01;
    this.gear.position.z = 2.6 * (1 - share);
  }
}

function paint2(color: string, map: Texture | null, more = {}) {
  return new MeshStandardMaterial({
    color,
    map,
    roughness: 0.55,
    metalness: 0.03,
    side: DoubleSide,
    ...more,
  });
}

/** An upright plate through the middle of the ship: the outline is (along, up). */
function plateMesh(shape: Shape, thick: number, material: Material) {
  const points = shape.getPoints();
  const places: number[] = [];
  const middle = points
    .reduce((sum, point) => sum.add(point), new Vector2())
    .divideScalar(points.length);
  // Thick in the middle and thin at the edges, so light runs over it.
  for (const side of [-1, 1]) {
    points.forEach((point, i) => {
      const next = points[(i + 1) % points.length];
      const corner = (p: Vector2, deep: number) => [side * deep, p.x, p.y + 2.45];
      const triangle = [
        corner(point, 0.04),
        corner(next, 0.04),
        corner(middle, thick / 2),
      ];
      if (side < 0) triangle.reverse();
      places.push(...triangle.flat());
    });
  }
  const geometry = new BufferGeometry().setAttribute(
    "position",
    new Float32BufferAttribute(places, 3),
  );
  geometry.setAttribute(
    "uv",
    new Float32BufferAttribute(new Float32Array((places.length / 3) * 2), 2),
  );
  geometry.computeVertexNormals();
  return new Mesh(geometry, material);
}
