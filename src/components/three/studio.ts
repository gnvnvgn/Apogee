import {
  ACESFilmicToneMapping,
  BackSide,
  CanvasTexture,
  Color,
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  MeshBasicMaterial,
  PCFShadowMap,
  PlaneGeometry,
  PMREMGenerator,
  RepeatWrapping,
  Scene,
  SphereGeometry,
  SRGBColorSpace,
  type Texture,
  WebGLRenderer,
} from "three";

/** The same "random" numbers on every visit. */
export function series(seed: number) {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}

/** A renderer with a see-through background, or nothing when the browser has no 3D. */
export function makeRenderer(canvas: HTMLCanvasElement) {
  try {
    const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true });
    renderer.toneMapping = ACESFilmicToneMapping;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = PCFShadowMap;
    return renderer;
  } catch {
    return undefined;
  }
}

export interface Lamp {
  colour: string;
  strength: number;
  at: [number, number, number];
  size: [number, number];
}

/** What shiny things reflect: a dark room with a few soft lamps. */
export function makeSurroundings(renderer: WebGLRenderer, floor: string, lamps: Lamp[]) {
  const scene = new Scene();
  scene.add(
    new Mesh(
      new SphereGeometry(20),
      new MeshBasicMaterial({ color: floor, side: BackSide }),
    ),
  );
  for (const { colour, strength, at, size } of lamps) {
    const lamp = new Mesh(
      new PlaneGeometry(...size),
      new MeshBasicMaterial({
        color: new Color(colour).multiplyScalar(strength),
        side: 2,
      }),
    );
    lamp.position.set(...at);
    lamp.lookAt(0, 0, 0);
    scene.add(lamp);
  }
  const generator = new PMREMGenerator(renderer);
  const { texture } = generator.fromScene(scene, 0.03);
  generator.dispose();
  return texture;
}

/** Crumpled foil: soft dents with finer ones on top. As a map of directions. */
export function makeFoil(size = 192, dents = 80) {
  const next = series(4711);
  const points = Array.from({ length: dents }, () => ({
    x: next() * size,
    y: next() * size,
    dx: next() * 2 - 1,
    dy: next() * 2 - 1,
  }));
  const coarse = new Float32Array(size * size * 2);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let [sum, sumX, sumY] = [0, 0, 0];
      for (const point of points) {
        let dx = Math.abs(point.x - x);
        let dy = Math.abs(point.y - y);
        // The pattern goes on at the other side, so it repeats without a seam.
        if (dx > size / 2) dx = size - dx;
        if (dy > size / 2) dy = size - dy;
        const near = 1 / (dx * dx + dy * dy + 6);
        const weight = near * near * near;
        sum += weight;
        sumX += weight * point.dx;
        sumY += weight * point.dy;
      }
      coarse[(y * size + x) * 2] = sumX / sum;
      coarse[(y * size + x) * 2 + 1] = sumY / sum;
    }
  }
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const at = y * size + x;
      const fine = ((y * 3 + 50) % size) * size + ((x * 3 + 20) % size);
      for (const axis of [0, 1]) {
        const lean = coarse[at * 2 + axis] * 0.6 + coarse[fine * 2 + axis] * 0.4;
        data[at * 4 + axis] = 128 + lean * 100;
      }
      data[at * 4 + 2] = 232;
      data[at * 4 + 3] = 255;
    }
  }
  const texture = new DataTexture(data, size, size);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

export function repeated<T extends Texture>(texture: T, x: number, y: number) {
  const copy = texture.clone() as T;
  copy.repeat.set(x, y);
  copy.needsUpdate = true;
  return copy;
}

/** A texture drawn with the ordinary canvas. */
export function paintTexture(
  width: number,
  height: number,
  paint: (c: CanvasRenderingContext2D, width: number, height: number) => void,
) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  paint(canvas.getContext("2d")!, width, height);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** Frees the memory of everything in a scene. */
export function clear(scene: Scene) {
  scene.traverse((thing) => {
    if (!(thing instanceof Mesh)) return;
    thing.geometry.dispose();
    for (const material of [thing.material].flat()) {
      for (const value of Object.values(material)) {
        if (value && typeof value === "object" && "isTexture" in value) {
          (value as Texture).dispose();
        }
      }
      material.dispose();
    }
  });
}
