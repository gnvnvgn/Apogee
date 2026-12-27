import {
  BufferAttribute,
  BufferGeometry,
  DataTexture,
  IcosahedronGeometry,
  InstancedMesh,
  LinearFilter,
  LinearMipmapLinearFilter,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Group,
  Quaternion,
  RepeatWrapping,
  Vector2,
  Vector3,
} from "three";
import { series } from "../three/studio";

interface Crater {
  x: number;
  z: number;
  r: number;
  deep: number;
}

const next = series(1969);
/** Pits of all sizes. None is where the lander stands or where people walk. */
const craters: Crater[] = Array.from({ length: 210 }, () => {
  const away = 9 + 330 * next() ** 2;
  const angle = next() * Math.PI * 2;
  const r = Math.min(away * 0.3, 0.7 + (next() ** 4 * 34 * away) / 170 + next() * 1.6);
  return {
    x: Math.cos(angle) * away,
    z: Math.sin(angle) * away,
    r,
    deep: r * (0.13 + 0.1 * next()),
  };
});

const hash = (x: number, z: number) => {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
function noise(x: number, z: number) {
  const [i, k] = [Math.floor(x), Math.floor(z)];
  const [a, b] = [x - i, z - k];
  const [u, v] = [a * a * (3 - 2 * a), b * b * (3 - 2 * b)];
  const low = hash(i, k) + (hash(i + 1, k) - hash(i, k)) * u;
  const high = hash(i, k + 1) + (hash(i + 1, k + 1) - hash(i, k + 1)) * u;
  return low + (high - low) * v - 0.5;
}

/** Height of the ground. Flat enough around the lander to stand on. */
export function moonHeight(x: number, z: number) {
  const away = Math.hypot(x, z);
  const calm = Math.min(Math.max((away - 6) / 12, 0), 1);
  let y =
    noise(x * 0.9, z * 0.9) * 0.05 +
    noise(x * 0.23 + 9, z * 0.23) * 0.3 * calm +
    noise(x * 0.035, z * 0.035 + 4) * 2.6 * calm +
    noise(x * 0.006 + 2, z * 0.006) * 11 * calm * Math.min(away / 160, 1);
  for (const crater of craters) {
    const d = Math.hypot(x - crater.x, z - crater.z) / crater.r;
    if (d > 1.9) continue;
    y +=
      d < 1
        ? crater.deep * (d * d * 1.25 - 1)
        : crater.deep * 0.25 * ((1.9 - d) / 0.9) ** 2;
  }
  return y;
}

/** Fine dust with tiny pits, as a map of directions that repeats. */
function dustMap(size = 512) {
  const random = series(77);
  const heights = new Float32Array(size * size);
  for (let i = 0; i < 1500; i++) {
    const r = 1.6 + random() ** 5 * 26;
    const [cx, cy] = [random() * size, random() * size];
    const deep = r * (0.5 + random() * 0.7) * (random() < 0.24 ? -0.75 : 1);
    const reach = Math.ceil(r * 1.5);
    for (let y = -reach; y <= reach; y++) {
      for (let x = -reach; x <= reach; x++) {
        const d = Math.hypot(x, y) / r;
        if (d > 1.5) continue;
        const px = (Math.floor(cx) + x + size * 2) % size;
        const py = (Math.floor(cy) + y + size * 2) % size;
        heights[py * size + px] +=
          d < 1 ? deep * (d * d - 1) * 0.55 : deep * 0.18 * ((1.5 - d) / 0.5) ** 2;
      }
    }
  }
  for (let i = 0; i < heights.length; i++) heights[i] += random() * 1.5;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const at = (dx: number, dy: number) =>
        heights[((y + dy + size) % size) * size + ((x + dx + size) % size)];
      const normal = new Vector3(
        at(-1, 0) - at(1, 0),
        at(0, -1) - at(0, 1),
        3.2,
      ).normalize();
      data.set(
        [normal.x, normal.y, normal.z, 1].map((v) => Math.round((v * 0.5 + 0.5) * 255)),
        (y * size + x) * 4,
      );
    }
  }
  const texture = new DataTexture(data, size, size);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}

/** The grey plain where Apollo 11 came down, as a made-up piece of ground. */
export class MoonGround {
  readonly group = new Group();

  constructor() {
    const [count, around, near, far] = [170, 240, 0.35, 900];
    const places = new Float32Array((count * around + 1) * 3);
    const uv = new Float32Array((count * around + 1) * 2);
    const colours = new Float32Array((count * around + 1) * 3);
    const index: number[] = [];
    const put = (at: number, x: number, z: number) => {
      places.set([x, moonHeight(x, z), z], at * 3);
      uv.set([x / 7, z / 7], at * 2);
      const light =
        0.9 + noise(x * 0.05, z * 0.05) * 0.26 + noise(x * 0.6, z * 0.6) * 0.14;
      colours.set([light, light * 0.985, light * 0.96], at * 3);
    };
    put(0, 0, 0);
    for (let i = 0; i < count; i++) {
      const r = near * (far / near) ** (i / (count - 1));
      for (let k = 0; k < around; k++) {
        const angle = (k / around) * Math.PI * 2;
        const at = 1 + i * around + k;
        put(at, Math.cos(angle) * r, Math.sin(angle) * r);
        const b = 1 + i * around + ((k + 1) % around);
        if (i === 0) index.push(0, b, at);
        else index.push(at - around, b, at, at - around, b - around, b);
      }
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new BufferAttribute(places, 3));
    geometry.setAttribute("uv", new BufferAttribute(uv, 2));
    geometry.setAttribute("color", new BufferAttribute(colours, 3));
    geometry.setIndex(index);
    geometry.computeVertexNormals();
    const ground = new Mesh(
      geometry,
      new MeshStandardMaterial({
        color: "#8b8780",
        vertexColors: true,
        roughness: 1,
        normalMap: dustMap(),
        normalScale: new Vector2(0.75, 0.75),
        envMapIntensity: 0.12,
      }),
    );
    ground.receiveShadow = true;

    const random = series(311);
    const stone = new IcosahedronGeometry(1, 2);
    const corners = stone.getAttribute("position");
    for (let i = 0; i < corners.count; i++) {
      const point = new Vector3().fromBufferAttribute(corners, i);
      const bump =
        0.78 +
        0.5 * noise(point.x * 2.1 + 5, point.y * 2.1 + point.z * 1.7) +
        0.16 * noise(point.x * 6, point.z * 6 + point.y * 5);
      point.multiplyScalar(bump);
      corners.setXYZ(i, point.x, point.y, point.z);
    }
    stone.computeVertexNormals();
    const stones = new InstancedMesh(
      stone,
      new MeshStandardMaterial({ color: "#8f8a82", roughness: 1, envMapIntensity: 0.12 }),
      420,
    );
    const matrix = new Matrix4();
    for (let i = 0; i < 420; i++) {
      const away = 5.8 + 130 * random() ** 2.2;
      const angle = random() * Math.PI * 2;
      const size = 0.035 + random() ** 5 * 0.55 * Math.min(1, away / 22);
      const [x, z] = [Math.cos(angle) * away, Math.sin(angle) * away];
      matrix.compose(
        new Vector3(x, moonHeight(x, z) + size * 0.25, z),
        new Quaternion(random(), random(), random(), random()).normalize(),
        new Vector3(size, size * (0.55 + 0.4 * random()), size * (0.7 + 0.5 * random())),
      );
      stones.setMatrixAt(i, matrix);
    }
    stones.castShadow = stones.receiveShadow = true;
    stones.frustumCulled = false;
    this.group.add(ground, stones);
  }
}
