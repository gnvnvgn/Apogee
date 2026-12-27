import {
  AmbientLight,
  Box3,
  BufferAttribute,
  BufferGeometry,
  DataTexture,
  DirectionalLight,
  Group,
  HemisphereLight,
  IcosahedronGeometry,
  InstancedMesh,
  LinearFilter,
  LinearMipmapLinearFilter,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  Quaternion,
  RepeatWrapping,
  Scene,
  SphereGeometry,
  SRGBColorSpace,
  TextureLoader,
  Vector2,
  Vector3,
} from "three";
import { MOON, type MoonState } from "@/lib/simulator/moon";
import { type Design, presets } from "@/lib/simulator/parts";
import { Astronaut } from "../stage/astronaut";
import { Burst } from "../stage/burst";
import { Flame } from "../stage/flame";
import { clamp, during, groupIn, Kit, mix } from "../stage/kit";
import { FOOT, Lander } from "../stage/lander";
import { moonHeight, MoonGround } from "../stage/moon";
import { clear, makeRenderer, makeSurroundings, series } from "../three/studio";
import { makePayload } from "./payload";
import type { View } from "./stage";

const RADIANS = Math.PI / 180;
const near = (seconds: number, pace: number) => 1 - Math.exp(-pace * seconds);

/** The sizes in metres of the crater pattern. Laid over each other they never repeat visibly. */
const TILES = [9, 74, 610, 5_300, 41_000, 330_000];
const TURNS = [0.3, 1.1, 2.3, 0.7, 1.9, 2.8];

/**
 * Craters of all sizes, new ones on top of old ones, as a map that repeats. Red and green
 * hold the slope, blue the brightness: young craters threw up lighter dust.
 */
function craterMap(size = 1024) {
  const random = series(1969);
  const heights = new Float32Array(size * size);
  const light = new Float32Array(size * size);
  const count = 460;
  for (let i = 0; i < count; i++) {
    // Old and large first, small and fresh last.
    const age = i / count;
    const r = 5 + (size / 10) * random() ** (2.4 + age * 3.4);
    const [cx, cy] = [random() * size, random() * size];
    const isYoung = random() < 0.12;
    const deep = r * (0.16 + 0.16 * random()) * (isYoung ? 1.3 : mix(0.45, 1, age));
    const glow = isYoung ? 0.5 : 0.08 * random();
    const lumps = [random() * 6, random() * 6, random() * 0.12];
    const reach = Math.ceil(r * (isYoung ? 3 : 1.7));
    for (let y = -reach; y <= reach; y++) {
      for (let x = -reach; x <= reach; x++) {
        const angle = Math.atan2(y, x);
        const wave =
          1 +
          lumps[2] * Math.sin(angle * 3 + lumps[0]) +
          0.05 * Math.sin(angle * 7 + lumps[1]);
        const d = Math.hypot(x, y) / (r * wave);
        if (d > 3) continue;
        const at =
          ((Math.floor(cy) + y + size * 4) % size) * size +
          ((Math.floor(cx) + x + size * 4) % size);
        if (d < 1) {
          // A bowl; the large ones have a flat floor.
          const bowl = r > 26 ? Math.max(-0.72, d ** 4 * 1.25 - 1) : d * d * 1.25 - 1;
          heights[at] = heights[at] * mix(1, 0.55, 1 - d) + deep * bowl;
        } else if (d < 1.7) heights[at] += deep * 0.25 * ((1.7 - d) / 0.7) ** 2;
        const rays = 0.6 + 0.4 * Math.sin(angle * 9 + lumps[0]) * Math.sin(angle * 4);
        light[at] += glow * clamp(1 - Math.abs(d - 0.9) / 2.1) ** 2 * (d < 1 ? 1 : rays);
      }
    }
  }
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const at = (dx: number, dy: number) =>
        heights[((y + dy + size) % size) * size + ((x + dx + size) % size)];
      const i = y * size + x;
      data[i * 4] = 127.5 + 127.5 * clamp((at(1, 0) - at(-1, 0)) * 0.8, -1, 1);
      data[i * 4 + 1] = 127.5 + 127.5 * clamp((at(0, 1) - at(0, -1)) * 0.8, -1, 1);
      data[i * 4 + 2] = 255 * clamp(0.36 + light[i] * 0.5 + heights[i] * 0.004);
      data[i * 4 + 3] = 255;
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

/** Moon dust. The same pattern lies on every piece of ground, so that pieces match. */
function makeDust(craters: DataTexture) {
  const paint = new MeshStandardMaterial({
    color: "#8f8b84",
    roughness: 1,
    envMapIntensity: 0.1,
  });
  const shifts = TILES.map(() => new Vector2());
  /** The largest craters show from high up. Down on the plain they would hide the Sun. */
  const high = { value: 1 };
  paint.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      craters: { value: craters },
      shifts: { value: shifts },
      high,
    });
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vGround;")
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvGround = position.xz;",
      );
    const looks = TILES.map((size, i) => {
      const [c, s] = [Math.cos(TURNS[i]), Math.sin(TURNS[i])].map((v) => v.toFixed(5));
      const strong = [0.26, 0.28, 0.26, 0.24, 0.36, 0.34][i].toFixed(2);
      return `{
        vec3 look = texture2D(craters, mat2(${c}, ${s}, -${s}, ${c}) * vGround / ${size.toFixed(1)} + shifts[${i}]).rgb;
        vec2 lean = (look.xy * 2.0 - 1.0) * ${strong}${i > 3 ? " * high" : ""};
        slope += vec2(${c} * lean.x + ${s} * lean.y, -${s} * lean.x + ${c} * lean.y);
        bright += (look.z - 0.36) * ${[0.35, 0.5, 0.7, 0.9, 1, 1.1][i].toFixed(2)};
      }`;
    }).join("\n");
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec2 vGround; uniform sampler2D craters; uniform vec2 shifts[${TILES.length}]; uniform float high;`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        vec2 slope = vec2(0.0); float bright = 0.0;
        ${looks}
        diffuseColor.rgb *= clamp(0.82 + bright, 0.45, 1.7);`,
      )
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
        normal = normalize(normal - (viewMatrix * vec4(slope.x, 0.0, slope.y, 0.0)).xyz);`,
      );
  };
  return {
    paint,
    /** Moves the pattern by this many metres. Done here, where numbers are precise. */
    shift(x: number, height: number) {
      high.value = mix(0.3, 1, clamp(height / 25_000));
      TILES.forEach((size, i) => {
        const [u, v] = [(Math.cos(TURNS[i]) * x) / size, (Math.sin(TURNS[i]) * x) / size];
        shifts[i].set(u - Math.floor(u), v - Math.floor(v));
      });
    },
  };
}

/** A round piece of the Moon, fine in the middle and reaching beyond the horizon. */
function roundGround() {
  const [count, around, first, last] = [150, 160, 4, 760_000];
  const places = new Float32Array((count * around + 1) * 3);
  const up = new Float32Array((count * around + 1) * 3);
  const index: number[] = [];
  const put = (at: number, x: number, z: number) => {
    const far = Math.hypot(x, z);
    const angle = far / MOON;
    const share = far ? (MOON * Math.sin(angle)) / far : 1;
    places.set([x * share, MOON * (Math.cos(angle) - 1), z * share], at * 3);
    const lean = far ? Math.sin(angle) / far : 0;
    up.set([x * lean, Math.cos(angle), z * lean], at * 3);
  };
  put(0, 0, 0);
  for (let i = 0; i < count; i++) {
    const r = first * (last / first) ** (i / (count - 1));
    for (let k = 0; k < around; k++) {
      const angle = (k / around) * Math.PI * 2;
      const at = 1 + i * around + k;
      put(at, Math.cos(angle) * r, Math.sin(angle) * r);
      const b = 1 + i * around + ((k + 1) % around);
      if (i === 0) index.push(0, b, at);
      else index.push(at - around, b, at, at - around, b - around, b);
    }
  }
  const shape = new BufferGeometry();
  shape.setAttribute("position", new BufferAttribute(places, 3));
  shape.setAttribute("normal", new BufferAttribute(up, 3));
  shape.setIndex(index);
  return shape;
}

/** Large stones on the ground where the computer wanted to land. */
function boulders(paint: MeshStandardMaterial) {
  const random = series(57);
  const stone = new IcosahedronGeometry(1, 2);
  const at = stone.getAttribute("position");
  for (let i = 0; i < at.count; i++) {
    const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)];
    const lump = 0.86 + 0.2 * Math.sin(x * 4.1 + y * 3.3) * Math.cos(z * 3.7 - x * 2);
    at.setXYZ(i, x * lump, y * lump, z * lump);
  }
  stone.computeVertexNormals();
  const mesh = new InstancedMesh(stone, paint, 260);
  const matrix = new Matrix4();
  for (let i = 0; i < 260; i++) {
    const x = -165 + (random() + random() - 1) * 130;
    const z = (random() + random() - 1) * 110;
    const size = 0.3 + random() ** 3 * 2.6;
    // The clear spot stays clear.
    const isFree = Math.hypot(x, z) > 30;
    matrix.compose(
      new Vector3(x, isFree ? moonHeight(x, z) + size * 0.2 : -30, z),
      new Quaternion(random(), random(), random(), random()).normalize(),
      new Vector3(size, size * (0.6 + random() * 0.4), size * (0.7 + random() * 0.5)),
    );
    mesh.setMatrixAt(i, matrix);
  }
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  return mesh;
}

export type MoonScene = NonNullable<ReturnType<typeof makeMoonStage>>;

/** The trip around and down to the Moon. The lander hangs still and the Moon moves past. */
export function makeMoonStage(
  canvas: HTMLCanvasElement,
  design: Design = presets.allround,
) {
  const renderer = makeRenderer(canvas);
  if (!renderer) return;
  renderer.autoClear = false;
  renderer.setClearColor("#000000", 1);
  const camera = new PerspectiveCamera(34, 1, 0.1, 40_000);
  /** What is far away has a picture of its own, drawn first. */
  const [far, scene] = [new Scene(), new Scene()];
  const sunWay = new Vector3(-0.62, 0.42, 0.66).normalize();
  const sun = new DirectionalLight("#fff6ea", 3.6);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(2048);
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  Object.assign(sun.shadow.camera, {
    left: -19,
    right: 19,
    top: 19,
    bottom: -19,
    near: 1,
    far: 160,
  });
  sun.position.copy(sunWay).multiplyScalar(70);
  const farSun = new DirectionalLight("#fff6ea", 3.6);
  farSun.position.copy(sunWay);
  // Light that the bright ground throws back up.
  scene.add(sun, sun.target, new HemisphereLight("#0c0d10", "#8d8a84", 0.75));
  scene.add(new AmbientLight("#aab4c4", 0.1));
  far.add(farSun, new AmbientLight("#aab4c4", 0.05));
  scene.environment = makeSurroundings(renderer, "#15171b", [
    { colour: "#fff4e4", strength: 8, at: [-10, 7, 11], size: [6, 6] },
    { colour: "#9b978f", strength: 0.8, at: [0, -14, 0], size: [26, 26] },
  ]);
  scene.environmentIntensity = 0.7;

  const craters = craterMap();
  const [wide, close] = [makeDust(craters), makeDust(craters)];
  const globe = new Mesh(roundGround(), wide.paint);
  globe.frustumCulled = false;
  far.add(globe);
  const site = groupIn(scene);
  const plain = new MoonGround();
  for (const [i, thing] of plain.group.children.entries()) {
    if (!(thing instanceof Mesh) || i > 0) continue;
    (thing.material as MeshStandardMaterial).normalMap?.dispose();
    (thing.material as MeshStandardMaterial).dispose();
    thing.material = close.paint;
  }
  const rock = new MeshStandardMaterial({
    color: "#8a867f",
    roughness: 1,
    envMapIntensity: 0.12,
  });
  site.add(plain.group, boulders(rock));

  // Earth stands still in the sky, seen from the Moon, and is almost four times as wide.
  const earth = new Mesh(
    new SphereGeometry(1, 64, 40),
    new MeshStandardMaterial({ color: "#c9d3dc", roughness: 0.9 }),
  );
  const earthWay = new Vector3(-0.72, 0.14, -0.68).normalize();
  earth.rotation.set(0.35, 2.4, 0.2);
  earth.position.copy(earthWay).multiplyScalar(5_000);
  earth.scale.setScalar(5_000 * Math.tan(0.95 * RADIANS));
  far.add(earth);
  const glow = new Mesh(
    new SphereGeometry(1, 48, 32),
    new MeshBasicMaterial({ color: "#5f9be0", transparent: true, opacity: 0.16 }),
  );
  glow.position.copy(earth.position);
  glow.scale.copy(earth.scale).multiplyScalar(1.03);
  far.add(glow);
  let onChange = () => {};
  new TextureLoader().load("/planets/earth-1024.webp", (map) => {
    map.colorSpace = SRGBColorSpace;
    earth.material.map = map;
    earth.material.emissiveMap = map;
    earth.material.emissive.set("#ffffff");
    earth.material.emissiveIntensity = 0.5;
    earth.material.color.set("#ffffff");
    earth.material.needsUpdate = true;
    onChange();
  });

  const kit = new Kit();
  const rig = groupIn(scene);
  const lander = new Lander(kit);
  // The side with the windows and the ladder looks the way it flies.
  lander.group.rotation.y = Math.PI / 2;
  rig.add(lander.group);
  const flame = new Flame({ fuel: "faint", radius: 0.75, long: 7 });
  flame.mesh.position.y = 0.52;
  lander.group.add(flame.mesh);
  const crew = new Astronaut(kit);
  crew.group.visible = false;
  lander.group.add(crew.group);

  // The ship that stays in orbit. It starts nose to nose with the lander.
  const payload = makePayload(
    kit,
    { ...design, width: "giant", cargo: "moonship" },
    0,
    1.95,
  );
  payload.open(30);
  const ship = new Group();
  ship.add(payload.free);
  rig.add(ship);
  const bounds = new Box3().setFromObject(payload.free);
  payload.free.position.y = -bounds.max.y;
  ship.rotation.x = Math.PI;
  const TOP = 6.4;

  const sheets = [0, 1].map((seed) => {
    const sheet = new Burst({
      count: 220,
      seed: 19 + seed,
      colour: "#c9c3b8",
      dark: "#6d6962",
      speed: (next) => [9 + next() * 26, 0.05 + next() * 0.7],
      size: (next) => [0.5 + next() * 1.4, 2.2],
      life: 3.4,
      gravity: 0.2,
      ring: 1.6,
      thick: 0.2,
    });
    scene.add(sheet.mesh);
    return sheet;
  });

  let [width, height] = [1, 1];
  let spin = { around: 0.5, up: 0.16 };
  let wish = { ...spin };
  let isHeld = false;
  let shift = { x: 0, y: 0, room: 1 };
  let shiftTo: typeof shift | undefined;
  let [zoom, zoomTo] = [1, 1];
  let clock = 0;
  let gap = 0;
  /** Face down on the way there. For the landing it turns, with the windows forward. */
  let roll = Math.PI;
  let after = 0;
  const eye = { at: new Vector3(), to: new Vector3(), isSet: false };

  /** Down the ladder with the face to it, a small jump, and out into the sunlight. */
  function walk(t: number) {
    const { group } = crew;
    group.visible = t > 0;
    if (t <= 0) return;
    const down = during(t, 1.5, 10.5);
    const lift = moonHeight(0, 0);
    if (t < 11) {
      const [, y, z] = Lander.ladderAt(mix(0.02, 0.94, down));
      const beat = Math.sin(down * 8 * Math.PI);
      group.position.set(0, Math.max(y - 0.02, FOOT.y), z + 0.16);
      group.rotation.set(-0.32, Math.PI, 0);
      crew.stand({
        hips: [0.5 + 0.4 * beat, 0.5 - 0.4 * beat],
        knees: [0.75 + 0.45 * beat, 0.75 - 0.45 * beat],
        arms: [1.75 - 0.35 * beat, 1.75 + 0.35 * beat],
        elbows: [0.75, 0.75],
        wide: 0.06,
        lean: 0.05,
      });
      return;
    }
    const turn = during(t, 11, 12.4);
    const go = clamp((t - 12.4) / 7.4);
    const wave = during(t, 21, 22) * (1 - during(t, 25.4, 26.4));
    // Long, slow hops: you weigh a sixth of what you weigh at home.
    const hops = go * 5;
    const isGoing = go > 0 && go < 1;
    const hop = isGoing ? Math.abs(Math.sin(hops * Math.PI)) : 0;
    const swing = isGoing ? Math.sin(hops * Math.PI) : 0;
    const x = 3.4 * during(go, 0, 1);
    const z = FOOT.r + 0.2 + 3.9 * go;
    const face = mix(0.72, 0.15, during(t, 19.4, 21));
    group.position.set(
      x,
      mix(FOOT.y, moonHeight(z, -x) - lift, during(go, 0, 0.1)) + hop * 0.2,
      z,
    );
    group.rotation.set(-0.32 * (1 - turn), Math.PI - (Math.PI - face) * turn, 0);
    crew.stand({
      hips: [mix(0.4, 0.08, turn) + 0.6 * swing, mix(0.4, 0.04, turn) - 0.6 * swing],
      knees: [mix(0.6, 0.14, turn) + 0.55 * hop, mix(0.6, 0.1, turn) + 0.55 * hop],
      arms: [
        mix(1.75, 0.35, turn) - 0.45 * swing,
        mix(mix(1.75, 0.3, turn) + 0.45 * swing, 2.5, wave),
      ],
      elbows: [0.65, mix(0.6, 0.55 + 0.35 * Math.sin(t * 5), wave)],
      wide: mix(0.24, 0.42, wave),
      lean: 0.08 + (isGoing ? 0.1 : 0),
    });
  }

  function look(state: MoonState, seconds: number, view: View, walked: number) {
    if (shiftTo) {
      const share = near(seconds, 2.6);
      shift.x += (shiftTo.x - shift.x) * share;
      shift.y += (shiftTo.y - shift.y) * share;
      shift.room += (shiftTo.room - shift.room) * share;
    }
    zoom *= (zoomTo / zoom) ** near(seconds, 7);
    if (isHeld) spin = { ...wish };
    else {
      const share = near(seconds, 3);
      spin.around += (wish.around - spin.around) * share;
      spin.up += (wish.up - spin.up) * share;
    }
    camera.fov = 34;
    camera.up.set(0, 1, 0);
    let side = shift.x;
    let down = shift.y;
    const half = Math.tan((camera.fov * RADIANS) / 2);
    const [at, to] = [new Vector3(), new Vector3(0, 3.2, 0)];
    let pace = 2.2;
    if (walked > 0) {
      // Along the ladder first, then a step back until lander, walker and Earth are in view.
      const back = during(walked, 11, 21);
      const person = crew.group.getWorldPosition(new Vector3());
      to.copy(person).add(new Vector3(0, 1.15, 0));
      to.lerp(new Vector3(6, 2.7, -3), back * 0.62);
      const away = mix(7.4, 15.5, back) * zoom * Math.max(1, 1.15 / camera.aspect);
      const around = mix(1.02, 0.86, back) + spin.around - 0.5;
      const up = mix(0.1, 0.05, back) + (spin.up - 0.16);
      at.set(
        Math.sin(around) * Math.cos(up) * away,
        Math.sin(up) * away,
        Math.cos(around) * Math.cos(up) * away,
      );
      at.add(to);
      side *= 0.4;
      down *= 0.4;
      pace = 1.6;
    } else if (view === "board" && !state.ending) {
      // Out of the window above the hatch.
      camera.fov = clamp(64 * zoom ** 0.5, 34, 92);
      const turn = rig.quaternion;
      const around = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), roll);
      const isHigh = state.part === "orbit" || state.part === "braking";
      at.set(2.05, 4.9, 0.5).applyQuaternion(around).applyQuaternion(turn);
      at.add(rig.position);
      to.set(14, isHigh ? 14 : -7, 0.5)
        .applyQuaternion(around)
        .applyQuaternion(turn);
      to.add(rig.position);
      camera.up.set(0, 1, 0).applyQuaternion(turn);
      side = down = 0;
      pace = 60;
    } else if (
      view === "ground" &&
      state.part !== "orbit" &&
      state.part !== "braking" &&
      !state.ending
    ) {
      // Beside the clear spot, looking up at what comes down.
      at.set(-state.distance + 16, 2.2 - state.height, 46);
      const away = at.distanceTo(to);
      camera.fov = clamp(
        (Math.atan(6 / shift.room / away) * 2 * zoom) / RADIANS,
        0.6,
        60,
      );
      pace = 60;
    } else {
      // With the other ship still close, both have to fit.
      const both = clamp(1 - gap / 60);
      const isLow = state.part !== "orbit";
      to.set(0, mix(3.2, 7.5, both), 0)
        .applyQuaternion(rig.quaternion)
        .add(rig.position);
      const tall = mix(9.5, 27, both) * (isLow ? 1.15 : 1);
      const across = Math.max(1, 1.35 / camera.aspect);
      const away = (tall / 2 / half / shift.room) * zoom * (both ? across : 1);
      const up = clamp(spin.up + (isLow ? 0.1 : 0.2), -0.35, 1.35);
      at.set(
        Math.sin(spin.around) * Math.cos(up) * away,
        Math.sin(up) * away,
        Math.cos(spin.around) * Math.cos(up) * away,
      ).add(to);
      at.y = Math.max(at.y, 1.2 - state.height);
      pace = isHeld ? 60 : 9;
    }
    if (!eye.isSet || pace > 50) {
      eye.at.copy(at);
      eye.to.copy(to);
      eye.isSet = true;
    } else {
      eye.at.lerp(at, near(seconds, pace));
      eye.to.lerp(to, near(seconds, pace));
    }
    camera.position.copy(eye.at);
    // Never through the ground.
    if (state.height < 60) {
      const ground =
        moonHeight(eye.at.x + state.distance, eye.at.z) -
        moonHeight(state.distance, 0) -
        state.height;
      camera.position.y = Math.max(camera.position.y, ground + 0.7);
    }
    camera.lookAt(eye.to);
    camera.aspect = width / height;
    camera.setViewOffset(width, height, -side * width, down * height, width, height);
  }

  return {
    set onChange(next: () => void) {
      onChange = next;
    },
    setRoom(x: number, y: number, room: number) {
      if (!shiftTo) shift = { x, y, room };
      shiftTo = { x, y, room };
    },
    zoom(by: number) {
      zoomTo = clamp(zoomTo * by, 0.35, 4);
      onChange();
    },
    turn(across: number, up: number) {
      isHeld = true;
      wish = { around: wish.around - across, up: clamp(wish.up + up, -0.3, 1.2) };
    },
    letGo() {
      isHeld = false;
    },
    /** Back to the first view, for a new part of the trip. */
    settle() {
      wish = { around: 0.5, up: 0.16 };
      zoomTo = 1;
      after = 0;
      gap = 0;
      roll = Math.PI;
      eye.isSet = false;
    },
    resize() {
      [width, height] = [canvas.clientWidth || 1, canvas.clientHeight || 1];
      const ratio = Math.min(
        window.devicePixelRatio || 1,
        1.75,
        Math.sqrt(3_000_000 / (width * height)),
      );
      renderer.setPixelRatio(ratio);
      renderer.setSize(width, height, false);
      eye.isSet = false;
    },
    /** `seconds` is the time of the flight that went by, `real` that of the visitor. */
    draw(state: MoonState, seconds: number, real: number, view: View, walked: number) {
      clock += seconds ? Math.min(real, 0.1) : 0;
      rig.rotation.z = -state.tilt * RADIANS;
      // It turns around its middle, and stands on its feet when it is upright.
      const middle = new Vector3(0, 3.2, 0);
      rig.position
        .copy(middle)
        .sub(middle.clone().applyQuaternion(rig.quaternion))
        .multiplyScalar(clamp(state.height / 12));
      if (state.ending) after += real;
      const fall = during(after, 0, 1.4);
      if (state.ending === "rocks") {
        rig.rotation.z = -(state.tilt * (1 - fall) + 13 * fall) * RADIANS;
        rig.position.y = -0.25 * fall;
      } else if (state.ending === "crash") {
        rig.rotation.z = -mix(state.tilt, 24, fall) * RADIANS;
        rig.position.y = -1.1 * fall;
      }
      lander.unfold(1, 1);
      const isTurned = state.step < 4 && state.part !== "hover";
      roll += ((isTurned ? Math.PI : 0) - roll) * near(seconds, 0.7);
      if (state.ending) roll = 0;
      lander.group.rotation.y = Math.PI / 2 + roll;

      // The other ship backs away along its own length.
      if (state.step > 0 && state.step < 2)
        gap += (0.35 + gap * 0.28) * real * (seconds ? 1 : 0);
      ship.visible = state.step < 2 && gap < 900;
      ship.position.set(0, TOP + gap, 0);

      const lift = moonHeight(state.distance, 0);
      globe.position.y = -state.height;
      wide.shift(state.track, state.height);
      close.shift(state.track - state.distance, state.height);
      site.visible = state.part !== "orbit" && Math.abs(state.distance) < 14_000;
      site.position.set(-state.distance, -state.height - lift, 0);

      const isOn = state.throttle > 0 && !state.ending;
      const room = clamp((state.height + 0.5) / 7, 0.06, 1);
      flame.burn(isOn ? 0.45 + 0.55 * state.throttle : 0, clock, 0.75, room);
      // The jet blows the dust away in flat sheets, from about 30 m up.
      const blown = state.ending
        ? 1 - during(after, 0, 2.2)
        : isOn && state.part === "hover"
          ? during(30 - state.height, 0, 24)
          : 0;
      sheets.forEach((sheet, i) => {
        const round = 3.4;
        const age = (((clock + (i * round) / 2) % round) + round) % round;
        const power = blown * Math.min(1, Math.sin((age / round) * Math.PI) * 1.6);
        sheet.mesh.position.set(0, -state.height + 0.15, 0);
        sheet.set(
          state.ending === "crash" && i === 0 ? 0.3 + after : age + 0.01,
          state.ending === "crash" && i === 0 ? 1.6 * (1 - during(after, 1.5, 4)) : power,
        );
      });
      walk(walked);
      scene.updateMatrixWorld();
      look(state, real, view, walked);

      renderer.clear();
      // First what is far away, seen from the same place, with its own idea of near and far.
      const low = Math.max(1, camera.position.y + state.height);
      camera.near = clamp(low * 0.05, 0.4, 2_000);
      camera.far = 1_500_000;
      camera.updateProjectionMatrix();
      earth.position.copy(camera.position).addScaledVector(earthWay, 600_000);
      earth.scale.setScalar(600_000 * Math.tan(1 * RADIANS));
      glow.position.copy(earth.position);
      glow.scale.copy(earth.scale).multiplyScalar(1.03);
      renderer.render(far, camera);
      renderer.clearDepth();
      const away = camera.position.distanceTo(eye.to);
      camera.near = clamp(away * 0.02, 0.08, 30);
      camera.far = 16_000;
      camera.updateProjectionMatrix();
      renderer.render(scene, camera);
    },
    stop() {
      clear(scene);
      clear(far);
      craters.dispose();
      scene.environment?.dispose();
      renderer.dispose();
    },
  };
}
