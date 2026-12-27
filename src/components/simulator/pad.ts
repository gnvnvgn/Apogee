import {
  BoxGeometry,
  type BufferGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Path,
  PlaneGeometry,
  RepeatWrapping,
  ShaderMaterial,
  ShadowMaterial,
  Shape,
  ShapeGeometry,
  SphereGeometry,
  TorusGeometry,
} from "three";
import { bar, merge, pipe, type Point } from "../stage/kit";
import { paintTexture, series } from "../three/studio";
import type { Ship } from "./ship";
import { makeSite } from "./site";

const mix = (from: number, to: number, share: number) => from + (to - from) * share;

/** Poured concrete: fine grain, faint stains and the joints between the slabs. */
function concrete(ground: string, joint: number) {
  const next = series(31);
  const texture = paintTexture(1024, 1024, (c, w, h) => {
    c.fillStyle = ground;
    c.fillRect(0, 0, w, h);
    // Large, very soft stains. They wrap around, so that the edges fit together.
    for (let i = 0; i < 70; i++) {
      const [x, y, size] = [next() * w, next() * h, 60 + next() * 190];
      const tone = next() < 0.6 ? "52 50 47" : "214 210 202";
      for (const [dx, dy] of [
        [0, 0],
        [w, 0],
        [-w, 0],
        [0, h],
        [0, -h],
      ]) {
        const soft = c.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, size);
        soft.addColorStop(0, `rgb(${tone} / 0.09)`);
        soft.addColorStop(1, `rgb(${tone} / 0)`);
        c.fillStyle = soft;
        c.fillRect(0, 0, w, h);
      }
    }
    for (let i = 0; i < 26_000; i++) {
      c.fillStyle = `rgb(${next() < 0.5 ? "30 29 27" : "235 232 224"} / ${(next() * 0.1).toFixed(3)})`;
      c.fillRect(next() * w, next() * h, 1 + next() * 2, 1 + next() * 2);
    }
    if (!joint) return;
    c.fillStyle = "rgb(38 37 35 / 0.5)";
    for (let at = 0; at < w; at += joint) {
      c.fillRect(at, 0, 2, h);
      c.fillRect(0, at, w, 2);
    }
  });
  texture.wrapS = texture.wrapT = RepeatWrapping;
  return texture;
}

/** Lays a texture over a shape by its place in the world, so that nothing is stretched. */
function lay(geometry: BufferGeometry, size: number) {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  const at = flat.getAttribute("position");
  const out = flat.getAttribute("normal");
  const uv = flat.getAttribute("uv");
  for (let i = 0; i < at.count; i++) {
    const [nx, ny, nz] = [out.getX(i), out.getY(i), out.getZ(i)].map(Math.abs);
    const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)];
    if (ny > nx && ny > nz) uv.setXY(i, x / size, z / size);
    else if (nx > nz) uv.setXY(i, z / size, y / size);
    else uv.setXY(i, x / size, y / size);
  }
  return flat;
}

const waterVertex = /* glsl */ `
  varying vec2 vUv;
  varying float vFacing;
  void main() {
    vUv = uv;
    vec4 at = modelViewMatrix * vec4(position, 1.0);
    vFacing = abs(dot(normalize(normalMatrix * normal), normalize(-at.xyz)));
    gl_Position = projectionMatrix * at;
  }
`;
const waterFragment = /* glsl */ `
  varying vec2 vUv;
  varying float vFacing;
  uniform float uTime;
  uniform float uPower;
  uniform vec3 uLight;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x),
      mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  void main() {
    // It starts as one hard jet and falls apart into drops along the way.
    float along = vUv.x;
    vec2 flow = vec2(along * 16.0 - uTime * 7.0, vUv.y * 9.0);
    float strands = noise(flow) * 0.6 + noise(flow * vec2(2.3, 3.1)) * 0.4;
    float apart = smoothstep(mix(0.05, 0.52, along), mix(0.4, 0.86, along), strands);
    float edge = pow(vFacing, mix(0.5, 1.7, along));
    float front = smoothstep(uPower * 1.15, uPower * 1.15 - 0.16, along);
    float a = apart * edge * front * mix(0.8, 0.2, along);
    if (a < 0.01) discard;
    gl_FragColor = vec4(uLight * (0.78 + 0.3 * strands), a);
    #include <colorspace_fragment>
  }
`;

/** Water that sprays over the deck and into the trench. It softens the roar of the engines. */
class Deluge {
  readonly mesh: Mesh<BufferGeometry, ShaderMaterial>;

  constructor(jets: { from: Point; to: Point; high: number; thick: number }[]) {
    const parts = jets.map(({ from, to, high, thick }) => {
      const way = Array.from({ length: 9 }, (_, i): Point => {
        const t = i / 8;
        return [
          mix(from[0], to[0], t),
          mix(from[1], to[1], t) + 4 * high * t * (1 - t),
          mix(from[2], to[2], t),
        ];
      });
      const tube = pipe(way, 1, 10);
      // Pipes are equally thick everywhere; this one widens like a real jet.
      const at = tube.getAttribute("position");
      const uv = tube.getAttribute("uv");
      const out = tube.getAttribute("normal");
      for (let i = 0; i < at.count; i++) {
        const wide = thick * (0.35 + 3.4 * uv.getX(i) ** 1.3) - 1;
        at.setXYZ(
          i,
          at.getX(i) + out.getX(i) * wide,
          at.getY(i) + out.getY(i) * wide,
          at.getZ(i) + out.getZ(i) * wide,
        );
      }
      return tube;
    });
    this.mesh = new Mesh(
      merge(parts),
      new ShaderMaterial({
        vertexShader: waterVertex,
        fragmentShader: waterFragment,
        transparent: true,
        depthWrite: false,
        side: DoubleSide,
        uniforms: {
          uTime: { value: 0 },
          uPower: { value: 0 },
          uLight: { value: new Color("#f2f7fb") },
        },
      }),
    );
    this.mesh.visible = false;
    this.mesh.renderOrder = 3;
  }

  /** `power` from 0 to 1 is how far the jets reach. */
  run(power: number, seconds: number, light: number) {
    this.mesh.visible = power > 0.02;
    const { uniforms } = this.mesh.material;
    uniforms.uPower.value = power;
    uniforms.uTime.value = seconds % 600;
    uniforms.uLight.value.set("#f2f7fb").multiplyScalar(light);
  }
}

/**
 * The launch site. A steel table carries the rocket over a trench that leads the fire away.
 * The size of the site follows that of the rocket.
 */
export function makePad(ship: Ship, hasCrew: boolean) {
  const { tall, reach } = ship;
  const s = Math.min(1.5, Math.max(0.42, tall / 68, reach / 6.4));
  /** How high the rocket stands above the ground. */
  const deck = 9 * s;
  const depth = 7.5 * s;
  const pad = new Group();

  const slabs = concrete("#a19e97", 256);
  const plain = concrete("#96938c", 0);
  const paint = (color: string, roughness: number, metalness = 0, map = false) =>
    new MeshStandardMaterial({ color, roughness, metalness, map: map ? plain : null });
  const paints = {
    apron: new MeshStandardMaterial({ map: slabs, roughness: 0.93 }),
    wall: new MeshStandardMaterial({ map: plain, roughness: 0.95 }),
    burnt: paint("#5a5450", 1, 0, true),
    steel: paint("#70747a", 0.6, 0.5),
    dark: paint("#3a3d42", 0.7, 0.45),
    pale: paint("#d5d8da", 0.5, 0.08),
    yellow: paint("#c99a2c", 0.6, 0.1),
    red: paint("#a83c2c", 0.6, 0.1),
    lamp: new MeshStandardMaterial({ color: "#f4efe2", emissive: "#ffe6b8" }),
  };
  type Name = keyof typeof paints;
  const parts = new Map<Name, BufferGeometry[]>();
  const put = (name: Name, ...shapes: BufferGeometry[]) => {
    const list = parts.get(name) ?? [];
    list.push(...shapes);
    parts.set(name, list);
  };
  const box = (w: number, h: number, d: number, x: number, y: number, z: number) =>
    new BoxGeometry(w, h, d).translate(x, y, z);
  const can = (r: number, h: number, x: number, y: number, z: number, above = r) =>
    new CylinderGeometry(above, r, h, 32).translate(x, y + h / 2, z);

  // 1. The ground: a concrete apron with the trench cut out of it.
  const gap = Math.max(4.6 * s, reach * 0.95 + 1.2 * s);
  const run = 46 * s;
  const [ax, az] = [Math.max(66, 78 * s), Math.max(60, 70 * s)];
  const hole = () =>
    new Path()
      .moveTo(-gap, -run)
      .lineTo(-gap, run)
      .lineTo(gap, run)
      .lineTo(gap, -run)
      .closePath();
  const plate = (w: number, d: number, cut: number) => {
    const shape = new Shape()
      .moveTo(-w + cut, -d)
      .lineTo(w - cut, -d)
      .lineTo(w, -d + cut)
      .lineTo(w, d - cut)
      .lineTo(w - cut, d)
      .lineTo(-w + cut, d)
      .lineTo(-w, d - cut)
      .lineTo(-w, -d + cut)
      .closePath();
    shape.holes.push(hole());
    return shape;
  };
  // The sky paints the grass, which has no depth. This invisible sheet hides what is below it.
  const earth = new ShapeGeometry(plate(5_000, 5_000, 1)).rotateX(-Math.PI / 2);
  const cover = new Mesh(
    earth,
    new MeshBasicMaterial({
      colorWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 6,
    }),
  );
  cover.position.y = -0.05;
  cover.renderOrder = -10;
  const shade = new Mesh(
    new ShapeGeometry(plate(620, 620, 1)).rotateX(-Math.PI / 2),
    new ShadowMaterial({ opacity: 0.46, depthWrite: false }),
  );
  shade.receiveShadow = true;
  pad.add(cover, shade);

  const top = 0.42;
  const slab = new ExtrudeGeometry(plate(ax, az, 24 * s), {
    depth: top,
    bevelEnabled: false,
  }).rotateX(-Math.PI / 2);
  put("apron", lay(slab, 44));

  // 2. The trench: deep walls, a floor that rises at both ends, and a wedge that splits the fire.
  const tilt = Math.atan2(depth, 18 * s);
  for (const side of [-1, 1]) {
    put(
      "burnt",
      lay(box(0.8, depth, run * 2, side * (gap + 0.38), -depth / 2 + 0.05, 0), 18),
      lay(
        new BoxGeometry(gap * 2, 0.5, Math.hypot(18 * s, depth))
          .rotateX(side * tilt)
          .translate(0, -depth / 2 - 0.25, side * (run - 9 * s)),
        18,
      ),
    );
    put("yellow", box(0.3, 0.16, run * 2, side * (gap + 0.4), top + 0.08, 0));
  }
  put("burnt", lay(box(gap * 2, 0.5, (run - 17 * s) * 2, 0, -depth - 0.25, 0), 18));
  const wedge = new Shape()
    .moveTo(-12 * s, 0)
    .quadraticCurveTo(-3 * s, 0.6 * s, -0.5 * s, depth + 1.5 * s)
    .lineTo(0.5 * s, depth + 1.5 * s)
    .quadraticCurveTo(3 * s, 0.6 * s, 12 * s, 0)
    .closePath();
  put(
    "dark",
    new ExtrudeGeometry(wedge, { depth: gap * 2 - 0.1, bevelEnabled: false })
      .translate(0, 0, -gap + 0.05)
      .rotateY(Math.PI / 2)
      .translate(0, -depth, 0),
  );

  // 3. The table: two thick walls with ribs, and a steel deck with a round opening.
  const size = Math.max(15 * s, reach + 7 * s);
  const deep = 14 * s;
  const plateThick = 1.5 * s;
  const under = deck - plateThick;
  const wallWide = size - gap - 1.4 * s;
  for (const side of [-1, 1]) {
    const middle = side * (gap + 0.9 * s + wallWide / 2);
    put(
      "wall",
      lay(box(wallWide, under - top, deep * 1.7, middle, (under + top) / 2, 0), 16),
    );
    for (let i = -2; i <= 2; i++) {
      const rib = new Shape()
        .moveTo(0, 0)
        .lineTo(2.6 * s, 0)
        .lineTo(0.5 * s, under - top)
        .lineTo(0, under - top)
        .closePath();
      const solid = new ExtrudeGeometry(rib, { depth: 0.9 * s, bevelEnabled: false });
      if (side < 0) solid.rotateY(Math.PI).translate(0, 0, 0.9 * s);
      put(
        "wall",
        lay(
          solid.translate(
            middle + side * (wallWide / 2 - 0.02),
            top,
            i * deep * 0.39 - 0.45 * s,
          ),
          16,
        ),
      );
    }
  }
  const mouth = Math.min(gap * 0.94, reach + 0.75 * s);
  const table = new Shape()
    .moveTo(-size, -deep)
    .lineTo(size, -deep)
    .lineTo(size, deep)
    .lineTo(-size, deep)
    .closePath();
  table.holes.push(new Path().absarc(0, 0, mouth, 0, Math.PI * 2, true));
  put(
    "steel",
    new ExtrudeGeometry(table, {
      depth: plateThick,
      bevelEnabled: false,
      curveSegments: 40,
    })
      .rotateX(-Math.PI / 2)
      .translate(0, under, 0),
  );
  // Beams under the deck, a yellow edge around the opening, and a rail along the sides.
  for (const z of [-0.82, -0.42, 0.42, 0.82]) {
    if (Math.abs(z * deep) < mouth) continue;
    put("dark", box(size * 2 - 0.5, 1.1 * s, 0.6 * s, 0, under - 0.55 * s, z * deep));
  }
  put(
    "yellow",
    new TorusGeometry(mouth + 0.12 * s, 0.13 * s, 8, 64)
      .rotateX(Math.PI / 2)
      .translate(0, deck + 0.05, 0),
  );
  const rail = (a: Point, b: Point) => {
    const long = Math.hypot(b[0] - a[0], b[2] - a[2]);
    const posts = Math.max(2, Math.round(long / 2.4));
    for (let i = 0; i <= posts; i++) {
      const t = i / posts;
      put(
        "yellow",
        box(0.07, 1.1, 0.07, mix(a[0], b[0], t), a[1] + 0.55, mix(a[2], b[2], t)),
      );
    }
    for (const h of [0.55, 1.1]) {
      put("yellow", bar([a[0], a[1] + h, a[2]], [b[0], b[1] + h, b[2]], 0.035, 0.035, 5));
    }
  };
  const [ex, ez] = [size - 0.2, deep - 0.2];
  rail([-ex, deck, ez], [ex, deck, ez]);
  rail([ex, deck, ez], [ex, deck, -ez]);
  rail([-ex, deck, -ez], [ex, deck, -ez]);

  // Clamps that hold the rocket until the engines run at full power.
  const hold = ship.half;
  for (let i = 0; i < 4; i++) {
    const angle = Math.PI / 4 + (i * Math.PI) / 2;
    const turn = (shape: BufferGeometry) => shape.rotateY(-angle);
    put(
      "dark",
      turn(box(1.5 * s, 1.2 * s, 1.1 * s, mouth + 0.75 * s, deck + 0.6 * s, 0)),
      turn(
        bar(
          [mouth + 0.5 * s, deck + 1.1 * s, 0],
          [hold + 0.12 * s, deck + 2.5 * s, 0],
          0.24 * s,
        ),
      ),
    );
    put("pale", turn(box(0.3 * s, 0.7 * s, 0.7 * s, hold + 0.16 * s, deck + 2.5 * s, 0)));
  }

  // 4. The tower: four posts with crossed bars, floors, a lift shaft and a crane on top.
  const high = tall + deck + 11 * s;
  const half = 3.3 * s;
  const [tx, tz] = [-size - half + 1.6 * s, -4 * s];
  const corners = [
    [-half, -half],
    [half, -half],
    [half, half],
    [-half, half],
  ];
  const levels = Math.ceil(high / (5 * s));
  for (let i = 0; i < 4; i++) {
    const [x1, z1] = corners[i];
    const [x2, z2] = corners[(i + 1) % 4];
    put("steel", box(0.46 * s, high, 0.46 * s, tx + x1, high / 2, tz + z1));
    for (let level = 0; level < levels; level++) {
      const [low, up] = [(level * high) / levels, ((level + 1) * high) / levels];
      put(
        "steel",
        bar([tx + x1, low, tz + z1], [tx + x2, up, tz + z2], 0.1 * s, 0.1 * s, 5),
        bar([tx + x2, low, tz + z2], [tx + x1, up, tz + z1], 0.1 * s, 0.1 * s, 5),
        bar([tx + x1, up, tz + z1], [tx + x2, up, tz + z2], 0.14 * s, 0.14 * s, 5),
      );
    }
  }
  // Stairs zigzag up the side, and pipes and cables run along a corner.
  for (let level = 0; level < levels; level++) {
    const [low, up] = [(level * high) / levels, ((level + 1) * high) / levels];
    const flip = level % 2 ? -1 : 1;
    const z = tz + half * 1.42;
    const [x1, x2] = [tx - flip * half * 0.8, tx + flip * half * 0.8];
    for (const dz of [0, 0.9 * s]) {
      put("steel", bar([x1, low, z + dz], [x2, up, z + dz], 0.09 * s, 0.09 * s, 5));
    }
    put(
      "yellow",
      bar([x1, low + s, z + 0.9 * s], [x2, up + s, z + 0.9 * s], 0.04 * s, 0.04 * s, 4),
    );
    for (let i = 1; i < 12; i++) {
      const t = i / 12;
      put(
        "dark",
        box(0.42 * s, 0.05 * s, 0.9 * s, mix(x1, x2, t), mix(low, up, t), z + 0.45 * s),
      );
    }
    put("dark", box(half * 2, 0.12 * s, 1.3 * s, tx, up, z + 0.4 * s));
  }
  for (const [i, thick] of [0.2, 0.14, 0.14, 0.24, 0.1].entries()) {
    const z = tz + (i - 2) * 0.55 * s;
    put(
      i % 2 ? "dark" : "pale",
      box(thick * s, high * 0.96, thick * s, tx - half * 1.1, high * 0.48, z),
    );
  }
  for (let level = 1; level <= levels; level++) {
    const y = (level * high) / levels;
    // Boxes with valves and electronics on every other floor.
    if (level % 2) {
      put(
        "pale",
        box(1.5 * s, 1.7 * s, 1.1 * s, tx + half * 0.5, y + 0.9 * s, tz - half * 0.7),
      );
    }
    put("dark", box(half * 2.3, 0.16 * s, half * 2.3, tx, y, tz));
    const r = half * 1.13;
    for (const [a, b] of [
      [
        [-r, r],
        [r, r],
      ],
      [
        [r, r],
        [r, -r],
      ],
      [
        [r, -r],
        [-r, -r],
      ],
    ]) {
      put(
        "yellow",
        bar(
          [tx + a[0], y + s, tz + a[1]],
          [tx + b[0], y + s, tz + b[1]],
          0.035 * s,
          0.035 * s,
          4,
        ),
      );
    }
    put(
      "lamp",
      box(0.5 * s, 0.14 * s, 0.14 * s, tx + half, y - 0.3 * s, tz + half * 0.5),
    );
  }
  put("pale", box(1.9 * s, high, 1.9 * s, tx - half * 0.35, high / 2, tz - half * 0.3));
  put(
    "red",
    box(13 * s, 0.7 * s, 0.8 * s, tx + 2.5 * s, high + 2.2 * s, tz),
    box(1.6 * s, 2 * s, 1.6 * s, tx, high + 1 * s, tz),
    bar([tx, high + 5 * s, tz], [tx + 8.6 * s, high + 2.5 * s, tz], 0.07 * s),
    bar([tx, high + 2 * s, tz], [tx, high + 5 * s, tz], 0.16 * s),
  );
  put("pale", bar([tx, high + 5 * s, tz], [tx, high + 13 * s, tz], 0.16 * s, 0.05 * s));

  // Arms with cables and fuel lines. They swing away at lift-off.
  const arms = new Group();
  arms.position.set(tx + half, 0, tz);
  const armLong = Math.hypot(tx + half, tz) - hold - 0.2 * s;
  const armTurn = Math.atan2(tz, -(tx + half));
  const addArm = (y: number, isWalkway: boolean) => {
    const arm = new Group();
    const [w, h] = isWalkway ? [1.5 * s, 2.3 * s] : [0.9 * s, 1.1 * s];
    const bars: BufferGeometry[] = [];
    for (const [a, b] of [
      [0, -1],
      [0, 1],
      [1, -1],
      [1, 1],
    ]) {
      const z = (b * w) / 2;
      bars.push(bar([0, a * h, z], [armLong, a * h, z], 0.07 * s, 0.07 * s, 5));
    }
    const bays = Math.max(3, Math.round(armLong / (1.6 * s)));
    for (let i = 0; i < bays; i++) {
      const [a, b] = [(i * armLong) / bays, ((i + 1) * armLong) / bays];
      for (const z of [-w / 2, w / 2]) {
        const [from, to] = i % 2 ? [h, 0] : [0, h];
        bars.push(bar([a, from, z], [b, to, z], 0.045 * s, 0.045 * s, 4));
      }
    }
    if (isWalkway) bars.push(box(armLong, 0.08 * s, w, armLong / 2, 0.02, 0));
    const frame = new Mesh(merge(bars), paints.steel);
    const extra: BufferGeometry[] = isWalkway
      ? [box(2.4 * s, 2.7 * s, 2.4 * s, armLong - 0.9 * s, h / 2, 0)]
      : [
          box(0.9 * s, 1.5 * s, 1.2 * s, armLong - 0.3 * s, h / 2, 0),
          pipe(
            [
              [0, h * 0.2, w * 0.7],
              [armLong * 0.5, -h * 0.9, w * 0.7],
              [armLong, h * 0.3, w * 0.3],
            ],
            0.15 * s,
          ),
          pipe(
            [
              [0, h * 0.4, -w * 0.7],
              [armLong * 0.5, -h * 0.5, -w * 0.7],
              [armLong, h * 0.5, -w * 0.3],
            ],
            0.1 * s,
          ),
        ];
    const lines = new Mesh(merge(extra), paints.pale);
    frame.castShadow = lines.castShadow = true;
    arm.add(frame, lines);
    arm.position.y = y;
    arms.add(arm);
  };
  const [main, upper] = ship.stages;
  addArm(deck + main.top - 2.2 * s, false);
  addArm(deck + upper.top - 1.8 * s, false);
  if (hasCrew) addArm(deck + ship.cargo.bottom + (ship.tower ? 15.6 : 4.4), true);
  arms.rotation.y = armTurn;
  pad.add(arms);

  // 5. Three lightning masts, joined by wires above the rocket.
  const mast = high + 20 * s;
  const masts: Point[] = [
    [-50 * s, mast, -46 * s],
    [52 * s, mast, -42 * s],
    [6 * s, mast, 58 * s],
  ];
  for (const [x, , z] of masts) {
    if (z > 0) continue;
    put("wall", lay(can(2.2 * s, 1.4 * s, x, 0, z), 16));
    put("steel", can(1.05 * s, mast * 0.86, x, 0, z, 0.4 * s));
    put("pale", can(0.36 * s, mast * 0.14, x, mast * 0.86, z, 0.16 * s));
    put("lamp", new SphereGeometry(0.32 * s, 10, 8).translate(x, mast * 0.86, z));
  }
  const sag = (a: Point, b: Point, drop: number) =>
    pipe(
      [0, 0.25, 0.5, 0.75, 1].map((t): Point => [
        mix(a[0], b[0], t),
        mix(a[1], b[1], t) - 4 * drop * t * (1 - t),
        mix(a[2], b[2], t),
      ]),
      0.05 * s,
      4,
    );
  put("dark", sag(masts[0], masts[1], 6 * s));
  put(
    "dark",
    sag(masts[0], [-120 * s, 0, -92 * s], 5 * s),
    sag(masts[1], [122 * s, 0, -86 * s], 5 * s),
  );

  // 6. The water tower: a tank on legs, and the thick pipe that empties it within a minute.
  const [wx, wz, wh] = [-62 * s, -26 * s, 27 * s];
  put(
    "pale",
    can(6.2 * s, 7.5 * s, wx, wh, wz),
    can(1.4 * s, 4 * s, wx, wh - 4 * s, wz, 6.2 * s),
    can(6.2 * s, 1.9 * s, wx, wh + 7.5 * s, wz, 0.5 * s),
    can(1.05 * s, wh - 3 * s, wx, 0, wz),
  );
  put(
    "steel",
    new TorusGeometry(6.35 * s, 0.14 * s, 6, 48)
      .rotateX(Math.PI / 2)
      .translate(wx, wh + 0.4 * s, wz),
  );
  for (let i = 0; i < 6; i++) {
    const [a, b] = [(i * Math.PI) / 3, ((i + 1) * Math.PI) / 3];
    const foot = (angle: number, y: number): Point => {
      const r = mix(7.4, 6, y / wh) * s;
      return [wx + Math.cos(angle) * r, y, wz + Math.sin(angle) * r];
    };
    put("pale", bar(foot(a, 0), foot(a, wh + s), 0.36 * s, 0.32 * s));
    for (const [low, up] of [
      [0, 0.5],
      [0.5, 1],
    ]) {
      put("steel", bar(foot(a, low * wh), foot(b, up * wh), 0.07 * s, 0.07 * s, 5));
      put("steel", bar(foot(b, low * wh), foot(a, up * wh), 0.07 * s, 0.07 * s, 5));
    }
    put("pale", bar(foot(a, wh / 2), foot(b, wh / 2), 0.14 * s, 0.14 * s, 6));
  }
  const pipeHigh = top + 0.95 * s;
  put(
    "pale",
    pipe(
      [
        [wx, 1.2 * s, wz],
        [wx + 6 * s, pipeHigh, wz],
        [wx + 14 * s, pipeHigh, wz + 4 * s],
        [-size - 9 * s, pipeHigh, 8 * s],
        [-size - 3.5 * s, pipeHigh, 8 * s],
        [-size - 1.2 * s, pipeHigh + 1.6 * s, 8 * s],
        [-size - 0.8 * s, deck - s, 8 * s],
      ],
      0.72 * s,
      14,
    ),
  );

  // 7. Fuel: a ball for liquid oxygen, long tanks for the fuel, and pipes to the tower.
  const ball = 6.4 * s;
  const [bx, bz] = [58 * s, -52 * s];
  put("pale", new SphereGeometry(ball, 48, 32).translate(bx, ball + 2.6 * s, bz));
  put(
    "steel",
    new TorusGeometry(ball * 1.02, 0.12 * s, 6, 48)
      .rotateX(Math.PI / 2)
      .translate(bx, ball + 2.6 * s, bz),
  );
  for (let i = 0; i < 10; i++) {
    const angle = (i * Math.PI) / 5;
    const at = (r: number, y: number): Point => [
      bx + Math.cos(angle) * r,
      y,
      bz + Math.sin(angle) * r,
    ];
    put("pale", bar(at(ball * 0.98, 0), at(ball * 0.98, ball + 2.6 * s), 0.24 * s));
  }
  // The stairs climb around the ball.
  const stairs = Array.from({ length: 15 }, (_, i): Point => {
    const t = i / 14;
    const lean = -0.35 + t * 1.75;
    const r = ball * 1.07;
    const turn = 0.2 + t * 2.6;
    return [
      bx + Math.cos(turn) * Math.cos(lean) * r,
      ball + 2.6 * s + Math.sin(lean) * r,
      bz + Math.sin(turn) * Math.cos(lean) * r,
    ];
  });
  put("yellow", pipe(stairs, 0.12 * s, 5));
  for (let i = 0; i < 4; i++) {
    const [x, z, r, long] = [(34 + i * 7) * s, 48 * s, 2.3 * s, 19 * s];
    const y = r + 1.5 * s;
    put(
      "pale",
      new CylinderGeometry(r, r, long, 32).rotateX(Math.PI / 2).translate(x, y, z),
      new SphereGeometry(r, 28, 18).scale(1, 1, 0.5).translate(x, y, z - long / 2),
      new SphereGeometry(r, 28, 18).scale(1, 1, 0.5).translate(x, y, z + long / 2),
    );
    for (const dz of [-0.32, 0.32]) {
      put("wall", lay(box(r * 1.7, 2.2 * s, 1.1 * s, x, 1.1 * s, z + dz * long), 16));
    }
    put("steel", bar([x, y + r, z], [x, y + r + 0.9 * s, z], 0.22 * s));
  }
  const rack: Point[] = [
    [bx - ball, top + 2.4 * s, bz + 2 * s],
    [size + 9 * s, top + 2.4 * s, bz + 2 * s],
    [size + 7 * s, top + 2.4 * s, bz + 10 * s],
    [size + 7 * s, top + 2.4 * s, -deep * 0.5],
    [size + 1.5 * s, top + 2.6 * s, -deep * 0.5],
  ];
  for (const shift of [0, 0.75]) {
    const line = rack.map(([x, y, z]): Point => [x + shift * s, y, z + shift * s]);
    for (let i = 1; i < line.length; i++) {
      put("pale", bar(line[i - 1], line[i], 0.2 * s, 0.2 * s, 10));
      put(
        "pale",
        new SphereGeometry(0.22 * s, 10, 8).translate(
          ...(line[i] as [number, number, number]),
        ),
      );
    }
  }
  for (let i = 1; i < rack.length - 1; i++) {
    const [a, b] = [rack[i - 1], rack[i]];
    const count = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / (7 * s)));
    for (let j = 0; j < count; j++) {
      const t = (j + 0.5) / count;
      const [x, z] = [mix(a[0], b[0], t) + 0.35 * s, mix(a[2], b[2], t) + 0.35 * s];
      put(
        "steel",
        box(1.6 * s, 0.16 * s, 1.6 * s, x, 2.5 * s, z),
        can(0.14 * s, 2.5 * s, x, 0, z),
      );
    }
  }

  // 8. Lamps at the corners, and everything around the concrete.
  const around = makeSite(ax, az, 14 * s, gap);
  pad.add(around.site);
  for (const [x, z] of [
    [-ax + 9, az - 14],
    [ax - 9, az - 14],
    [ax - 9, -az + 14],
    [-ax + 9, -az + 14],
  ]) {
    const y = 26 * s;
    put("steel", can(0.4 * s, y, x, 0, z, 0.22 * s));
    const angle = Math.atan2(-x, -z);
    put(
      "dark",
      new BoxGeometry(4.2 * s, 2 * s, 0.5 * s).rotateY(angle).translate(x, y, z),
    );
    const face = new BoxGeometry(3.8 * s, 1.6 * s, 0.12)
      .translate(0, 0, 0.3 * s)
      .rotateY(angle)
      .translate(x, y, z);
    put("lamp", face);
  }
  // 9. Nozzles on the deck, shaped like mushrooms, and pipes that feed the trench.
  const jets: { from: Point; to: Point; high: number; thick: number }[] = [];
  const spots: [number, number][] = [
    [-0.72, 0.72],
    [0.72, 0.72],
    [0.72, -0.72],
    [-0.42, -0.78],
    [0.3, 0.86],
    [-0.3, 0.86],
  ];
  for (const [px, pz] of spots) {
    const [x, z] = [px * size, pz * deep];
    put(
      "pale",
      can(0.42 * s, 1.9 * s, x, deck, z),
      can(0.42 * s, 0.6 * s, x, deck + 1.9 * s, z, 0.95 * s),
      can(0.95 * s, 0.25 * s, x, deck + 2.5 * s, z, 0.7 * s),
    );
    const away = Math.atan2(z, x);
    for (const turn of [-0.95, -0.5, 0, 0.5, 0.95]) {
      const aim = away + Math.PI + turn;
      const far = (Math.abs(turn) > 0.7 ? 7.5 : 6) * s;
      jets.push({
        from: [x, deck + 2.3 * s, z],
        to: [x + Math.cos(aim) * far, deck, z + Math.sin(aim) * far],
        high: 1.1 * s,
        thick: 0.24 * s,
      });
    }
    for (const turn of [-0.6, 0, 0.6]) {
      const aim = away + turn;
      jets.push({
        from: [x, deck + 2.3 * s, z],
        to: [x + Math.cos(aim) * 8 * s, 0.4, z + Math.sin(aim) * 8 * s],
        high: 1.4 * s,
        thick: 0.24 * s,
      });
    }
  }
  for (const side of [-1, 1]) {
    put(
      "pale",
      bar(
        [side * (gap - 0.4 * s), under - 1.4 * s, -deep],
        [side * (gap - 0.4 * s), under - 1.4 * s, deep],
        0.4 * s,
      ),
    );
    for (let i = 0; i < 7; i++) {
      const z = ((i - 3) / 3) * deep * 0.9;
      jets.push({
        from: [side * (gap - 0.5 * s), under - 1.6 * s, z],
        to: [side * gap * 0.12, -depth * 0.8, z * 1.15],
        high: 0,
        thick: 0.34 * s,
      });
    }
  }
  const deluge = new Deluge(jets);
  pad.add(deluge.mesh);

  // Scorch marks around the trench, from earlier launches.
  const burn = paintTexture(512, 512, (c, w, h) => {
    const next = series(5);
    for (let i = 0; i < 150; i++) {
      const x = w / 2 + (next() - 0.5) * w * 0.34;
      const y = next() * h;
      const r = 24 + next() * 74;
      const soft = c.createRadialGradient(x, y, 0, x, y, r);
      soft.addColorStop(0, "rgb(22 20 19 / 0.12)");
      soft.addColorStop(1, "rgb(22 20 19 / 0)");
      c.fillStyle = soft;
      c.fillRect(x - r, y - r, r * 2, r * 2);
    }
    c.globalCompositeOperation = "destination-in";
    const ends = c.createLinearGradient(0, 0, 0, h);
    ends.addColorStop(0, "rgb(0 0 0 / 0)");
    ends.addColorStop(0.25, "#000");
    ends.addColorStop(0.75, "#000");
    ends.addColorStop(1, "rgb(0 0 0 / 0)");
    c.fillStyle = ends;
    c.fillRect(0, 0, w, h);
  });
  for (const side of [-1, 1]) {
    const wide = 24 * s;
    const mark = new Mesh(
      new PlaneGeometry(wide, run * 2.6).rotateX(-Math.PI / 2),
      new MeshStandardMaterial({
        map: burn,
        transparent: true,
        depthWrite: false,
        roughness: 1,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
    );
    mark.position.set(side * (gap + 0.8 + wide / 2), top + 0.015, 0);
    mark.receiveShadow = true;
    pad.add(mark);
  }

  for (const [name, shapes] of parts) {
    const mesh = new Mesh(
      merge(shapes.map((shape) => (shape.index ? shape.toNonIndexed() : shape))),
      paints[name],
    );
    mesh.castShadow = name !== "apron" && name !== "lamp";
    mesh.receiveShadow = true;
    pad.add(mesh);
  }

  return {
    pad,
    arms,
    /** Where the arms stand when they touch the rocket. */
    armTurn,
    deluge,
    deck,
    /** From the engines down to the floor of the trench. */
    room: deck + depth,
    /** Half the width of the trench, and how far it runs to each side. */
    gap,
    run,
    size: s,
    /** Where pipes let off cold vapour. */
    vents: [
      [bx, ball * 2 + 2.8 * s, bz],
      [48 * s, 7.4 * s, 48 * s],
    ] as Point[],
    lamps: paints.lamp,
    /** Lights and windows further away. */
    glows: [around.lamp, around.glass],
  };
}

export type Pad = ReturnType<typeof makePad>;
