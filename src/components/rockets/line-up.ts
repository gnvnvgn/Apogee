import {
  CircleGeometry,
  Color,
  DirectionalLight,
  Group,
  LineBasicMaterial,
  LineSegments,
  BufferGeometry,
  Float32BufferAttribute,
  Fog,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  Shape,
  ShapeGeometry,
  SpotLight,
  Vector3,
  type WebGLRenderer,
} from "three";
import {
  clear,
  makeFoil,
  makeRenderer,
  makeSurroundings,
  repeated,
} from "../three/studio";
import { RocketBuilder } from "./rocket-model";

const FOV = 24;
const DEEP = 1 / 2 / Math.tan((FOV * Math.PI) / 360);
const GAP = 13;
const mix = (a: number, b: number, share: number) => a + (b - a) * share;
const clamp = (value: number) => Math.min(Math.max(value, 0), 1);

/** Lamps as in a photo studio: long soft ones on both sides. */
export const lampsFor = (renderer: WebGLRenderer) =>
  makeSurroundings(renderer, "#05080e", [
    { colour: "#fff2e2", strength: 15, at: [-10, 3, 5], size: [3, 16] },
    { colour: "#dbe8f8", strength: 5, at: [10, 3, 3], size: [2, 16] },
    { colour: "#9dbde6", strength: 3, at: [7, 4, -9], size: [5, 12] },
  ]);

/** Someone of 1.7 metres. */
export function makePerson() {
  const body = new Shape();
  body.moveTo(-0.14, 0);
  body.lineTo(-0.02, 0);
  body.lineTo(0, 0.7);
  body.lineTo(0.02, 0);
  body.lineTo(0.14, 0);
  body.lineTo(0.17, 0.85);
  body.lineTo(0.27, 0.8);
  body.lineTo(0.22, 1.38);
  body.lineTo(-0.22, 1.38);
  body.lineTo(-0.27, 0.8);
  body.lineTo(-0.17, 0.85);
  const person = new Group();
  const material = new MeshBasicMaterial({ color: "#ffc79a" });
  const head = new Mesh(new CircleGeometry(0.14, 20), material);
  head.position.y = 1.56;
  person.add(new Mesh(new ShapeGeometry(body), material), head);
  return person;
}

export interface LineUp {
  /** Shows the place `at`: -1 is the whole row, 0 the first rocket, 1 the second. */
  show: (at: number) => void;
  /** How many pixels the row moves on the screen from this place to the next. */
  pace: (at: number) => number;
  /** The rocket at a point on the screen, and where its top and middle are. */
  find: (x: number, y: number) => { index: number; x: number; y: number } | undefined;
  resize: () => void;
  stop: () => void;
}

/** All rockets in a row on a dark, shiny floor. The camera moves along them. */
export function makeLineUp(
  canvas: HTMLCanvasElement,
  rockets: readonly { id: string; height: number }[],
  /** The numbers beside the lines behind the rockets. */
  marks: readonly HTMLElement[],
): LineUp | undefined {
  const renderer = makeRenderer(canvas);
  if (!renderer) return;
  const scene = new Scene();
  scene.environment = lampsFor(renderer);
  const camera = new PerspectiveCamera(FOV, 1, 1, 3000);
  const builder = new RocketBuilder(repeated(makeFoil(128, 60), 6, 14));

  let edge = 0;
  const row = rockets.map(({ id, height }) => {
    const { rocket, width } = builder.build(id);
    const x = edge + width / 2;
    edge += width + GAP;
    const place = new Group();
    place.position.x = x;
    place.add(rocket);
    const person = makePerson();
    person.position.set(width / 2 + 2.4, 0, 3);
    place.add(person);
    // The same rocket upside down, seen through the floor, looks like a reflection.
    const mirrored = place.clone();
    mirrored.scale.y = -1;
    mirrored.traverse((thing) => {
      thing.castShadow = false;
    });
    scene.add(place, mirrored);
    return { x, height, width, place, mirrored };
  });
  const long = edge - GAP;

  const floor = new Mesh(
    new PlaneGeometry(long + 3000, 1400),
    new MeshStandardMaterial({
      color: "#05090f",
      roughness: 0.62,
      metalness: 0.2,
      transparent: true,
      opacity: 0.9,
      envMapIntensity: 0.2,
    }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.x = long / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  // Lines behind the rockets, one every 25 metres.
  const points: number[] = [];
  marks.forEach((mark) => {
    const y = Number(mark.dataset.metres);
    points.push(-1500, y, -14, long + 1500, y, -14);
  });
  const lines = new LineSegments(
    new BufferGeometry().setAttribute("position", new Float32BufferAttribute(points, 3)),
    new LineBasicMaterial({
      color: new Color("#8fb0cc"),
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
    }),
  );
  scene.add(lines);

  const spot = new SpotLight("#fff3e4", 0, 0, 0.3, 0.85, 0);
  spot.castShadow = true;
  spot.shadow.mapSize.set(1024, 1024);
  spot.shadow.bias = -0.0006;
  spot.shadow.normalBias = 0.06;
  const wide = new DirectionalLight("#fff0df", 0);
  wide.position.set(-0.7, 0.8, 1);
  const rim = new DirectionalLight("#a9c8f0", 1.1);
  rim.position.set(1, 0.35, -0.8);
  scene.add(spot, spot.target, wide, rim);
  // The far end of the floor melts into the dark.
  const fog = new Fog("#03060d");
  scene.fog = fog;

  let [width, height] = [1, 1];
  let shown = -1;
  const point = new Vector3();

  /** Where the camera is for one place in the row. */
  function frame(index: number) {
    const isWide = width >= 960;
    const aspect = width / height;
    if (index < 0) {
      return isWide
        ? { x: long / 2, size: (long * 1.03) / aspect, gx: 0.5, gy: 0.82 }
        : { x: long * 0.7, size: 280, gx: 0.5, gy: 0.86 };
    }
    const { x, height: tall, width: across } = row[index];
    // Nearly the same distance for all, so walking along the row stays calm.
    return isWide
      ? { x, size: Math.max(tall / 0.63, 178), gx: 0.5, gy: 0.71 }
      : {
          x,
          size: Math.max(tall / 0.47, 215, (across * 1.25) / aspect),
          gx: 0.5,
          gy: 0.55,
        };
  }

  function show(at: number) {
    shown = at;
    const low = Math.floor(at);
    const share = at - low;
    const [from, to] = [frame(low), frame(Math.min(low + 1, row.length - 1))];
    const x = mix(from.x, to.x, share);
    const size = from.size * (to.size / from.size) ** share;
    const [gx, gy] = [mix(from.gx, to.gx, share), mix(from.gy, to.gy, share)];
    const near = clamp(at + 1);
    camera.position.set(
      x - (gx - 0.5) * size * camera.aspect,
      (gy - 0.5) * size,
      size * DEEP,
    );
    // A small range of depths keeps thin lines on a hull from flickering.
    camera.near = size * DEEP * 0.4;
    camera.far = size * DEEP + 1200;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    fog.near = size * DEEP + 25;
    fog.far = size * DEEP + 60 + size * 1.6;
    // One lamp follows. The others stand in the dark.
    scene.environmentIntensity = mix(0.75, 0.56, near);
    wide.intensity = mix(1.5, 0.62, near);
    spot.intensity = 3.4 * near;
    spot.position.set(x - size * 0.7, size * 1.15, size * 1.1);
    spot.target.position.set(x, size * 0.2, 0);
    spot.angle = Math.atan(0.24);
    spot.shadow.camera.near = size * 0.5;
    spot.shadow.camera.far = size * 4;
    spot.shadow.camera.updateProjectionMatrix();
    const reach = (size * camera.aspect) / 2 + 30;
    row.forEach(({ x: rx, place, mirrored }, i) => {
      const isSeen = Math.abs(rx - camera.position.x) < reach;
      place.visible = mirrored.visible = isSeen;
      // Each rocket turns a little while the camera passes.
      const turn = Math.max(-1.6, Math.min(1.6, i - at)) * 0.42 * near - 0.12;
      place.children[0].rotation.y = mirrored.children[0].rotation.y = turn;
    });
    renderer!.render(scene, camera);
    for (const mark of marks) {
      point.set(camera.position.x, Number(mark.dataset.metres), -14).project(camera);
      mark.style.transform = `translateY(${(((1 - point.y) / 2) * height).toFixed(1)}px)`;
    }
  }

  function resize() {
    [width, height] = [canvas.clientWidth, canvas.clientHeight];
    if (!width || !height) return;
    renderer!.setPixelRatio(
      Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(3_800_000 / (width * height))),
    );
    renderer!.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    show(shown);
  }

  function find(x: number, y: number) {
    const metre = (height * DEEP) / camera.position.z;
    const middle = (at: number) => width / 2 + (at - camera.position.x) * metre;
    const heightOf = (at: number) => height / 2 - (at - camera.position.y) * metre;
    const ground = heightOf(0);
    if (y > ground + 14) return;
    // Thin rockets get a little extra room around them.
    const found = row
      .map((one, index) => ({ index, ...one, middle: middle(one.x) }))
      .filter((one) => {
        const half = Math.max((one.width / 2) * metre + 8, 16);
        return Math.abs(x - one.middle) < half && y > heightOf(one.height) - 16;
      })
      .sort((a, b) => Math.abs(x - a.middle) - Math.abs(x - b.middle))
      .at(0);
    if (!found) return;
    return { index: found.index, x: found.middle, y: heightOf(found.height) };
  }

  resize();
  return {
    show,
    find,
    pace: (at) => {
      const low = Math.min(Math.max(Math.floor(at), 0), row.length - 2);
      return ((row[low + 1].x - row[low].x) * height) / frame(low).size;
    },
    resize,
    stop: () => {
      clear(scene);
      scene.environment?.dispose();
      renderer.dispose();
    },
  };
}
