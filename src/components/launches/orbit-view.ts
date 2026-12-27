import {
  AdditiveBlending,
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshBasicMaterial,
  OrthographicCamera,
  PlaneGeometry,
  RingGeometry,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
} from "three";
import { makeOrbit, onGround, viewOf, type Vec } from "@/lib/orbit-path";
import { sunDirection } from "../home/earth";
import { PlanetModel } from "../planets/planet-model";
import { clear, makeRenderer } from "../three/studio";

const RADIANS = Math.PI / 180;
const clamp = (value: number, low = 0, high = 1) => Math.min(Math.max(value, low), high);
const ease = (share: number) => share * share * (3 - 2 * share);
const mix = (from: number, to: number, share: number) => from + (to - from) * share;
const vector = ([x, y, z]: Vec) => new Vector3(x, y, z);

/** Where in the canvas the Earth belongs, in pixels. */
export interface Room {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Marks {
  site?: HTMLElement | null;
  goal?: HTMLElement | null;
}

/** Seconds: the globe turns to the launch site, the rocket climbs, and one round. */
const TURN = 2.6;
const CLIMB = 4.2;
const ROUND = 16;
const TRIP = 13;

const cordVertex = /* glsl */ `
  attribute float along;
  uniform float uThick;
  varying float vAlong;
  void main() {
    vAlong = along;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position + normal * uThick, 1.0);
  }
`;
const cordFragment = /* glsl */ `
  uniform vec3 uColour;
  uniform float uHead;
  uniform float uShown;
  uniform float uBase;
  uniform float uTail;
  uniform float uLoops;
  uniform float uClear;
  varying float vAlong;
  void main() {
    if (vAlong > uShown) discard;
    float behind = uHead - vAlong;
    if (uLoops > 0.5) behind = fract(behind);
    float glow = behind < 0.0 ? 0.0 : pow(clamp(1.0 - behind / uTail, 0.0, 1.0), 1.6);
    vec3 colour = mix(uColour, vec3(1.0, 0.97, 0.92), glow * 0.8);
    gl_FragColor = vec4(colour, (uBase + (1.0 - uBase) * glow) * uClear);
    #include <colorspace_fragment>
  }
`;

/** A thin round line whose thickness is set in pixels, bright behind what moves along it. */
function makeCord(points: readonly Vec[], up: Vector3, loops: boolean) {
  const SIDES = 7;
  const [places, normals, along, index] = [[], [], [], []] as number[][];
  points.forEach((point, i) => {
    const before = vector(points[Math.max(i - 1, 0)]);
    const after = vector(points[Math.min(i + 1, points.length - 1)]);
    const flat = after.sub(before).normalize().cross(up).normalize();
    for (let side = 0; side <= SIDES; side++) {
      const angle = (side / SIDES) * 2 * Math.PI;
      const out = flat
        .clone()
        .multiplyScalar(Math.cos(angle))
        .addScaledVector(up, Math.sin(angle));
      places.push(...point);
      normals.push(out.x, out.y, out.z);
      along.push(i / (points.length - 1));
      if (i === 0 || side === SIDES) continue;
      const at = i * (SIDES + 1) + side;
      const back = at - SIDES - 1;
      index.push(back, at, back + 1, at, at + 1, back + 1);
    }
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(places, 3));
  geometry.setAttribute("normal", new Float32BufferAttribute(normals, 3));
  geometry.setAttribute("along", new Float32BufferAttribute(along, 1));
  geometry.setIndex(index);
  const uniforms = {
    uThick: { value: 0.01 },
    uColour: { value: new Color("#ffb27a") },
    uHead: { value: 1 },
    uShown: { value: 1 },
    uBase: { value: 0.55 },
    uTail: { value: 0.4 },
    uLoops: { value: loops ? 1 : 0 },
    uClear: { value: 1 },
  };
  const material = new ShaderMaterial({
    vertexShader: cordVertex,
    fragmentShader: cordFragment,
    uniforms,
    transparent: true,
    depthWrite: false,
    side: 2,
  });
  const cord = new Mesh(geometry, material);
  cord.frustumCulled = false;
  cord.renderOrder = 3;
  return { cord, uniforms };
}

/** A soft round light that always faces us. */
function makeGlow(colour: string, strength: number) {
  const glow = new Mesh(
    new PlaneGeometry(2, 2),
    new ShaderMaterial({
      vertexShader: /* glsl */ `
        varying vec2 vAt;
        void main() {
          vAt = position.xy;
          vec4 middle = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          float size = length(modelMatrix[0].xyz);
          gl_Position = projectionMatrix * (middle + vec4(position.xy * size, 0.0, 0.0));
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColour;
        uniform float uStrength;
        varying vec2 vAt;
        void main() {
          float far = length(vAt);
          float light = exp(-far * far * 7.0) * uStrength + smoothstep(0.2, 0.12, far);
          gl_FragColor = vec4(mix(uColour, vec3(1.0), smoothstep(0.24, 0.1, far)), light * smoothstep(1.0, 0.7, far));
          #include <colorspace_fragment>
        }
      `,
      uniforms: { uColour: { value: new Color(colour) }, uStrength: { value: strength } },
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    }),
  );
  glow.renderOrder = 4;
  return glow;
}

export interface OrbitScene {
  latitude: number;
  longitude: number;
  orbit?: string;
  /** The moment of lift-off, when that is known to the hour. */
  time?: number;
}

/** Earth as it is lit at lift-off, with the path of this launch around it. */
export function makeOrbitView(
  canvas: HTMLCanvasElement,
  { latitude, longitude, orbit, time }: OrbitScene,
  marks: Marks,
) {
  const renderer = makeRenderer(canvas);
  if (!renderer) return;
  renderer.shadowMap.enabled = false;
  const scene = new Scene();
  const camera = new OrthographicCamera(0, 1, 0, -1, 1, 40_000);
  camera.position.z = 20_000;
  const earth = new PlanetModel("earth", () => schedule());
  scene.add(earth.group);

  const site = { latitude, longitude };
  const path = orbit ? makeOrbit(orbit, site) : undefined;
  // Without a moment, the light falls as on a morning at the launch site.
  const real = time === undefined ? undefined : sunDirection(time);
  const sun: Vec = real
    ? [real[0], real[2], -real[1]]
    : onGround(longitude + 48, latitude * 0.3 + 6);
  const goal = viewOf(path, site, sun);

  /** Everything that is fixed to the ground of the Earth. */
  const world = new Group();
  earth.addUpright(world);
  const up = path ? vector(path.normal) : new Vector3(0, 1, 0);
  const climb = path && makeCord(path.climb, up, false);
  const way = path && makeCord(path.way, up, path.isRound);
  const satellite = makeGlow("#ffc79a", 0.75);
  if (climb && way) {
    climb.uniforms.uTail.value = 1;
    way.uniforms.uTail.value = path.isRound ? 0.45 : 0.5;
    world.add(climb.cord, way.cord, satellite);
  }

  const pad = new Group();
  const ground = vector(onGround(longitude, latitude));
  const paint = (opacity: number) =>
    new MeshBasicMaterial({
      color: "#ffd9b8",
      transparent: true,
      opacity,
      depthWrite: false,
      side: 2,
      toneMapped: false,
    });
  const ring = new Mesh(new RingGeometry(0.82, 1, 48), paint(1));
  const wave = new Mesh(new RingGeometry(0.9, 1, 48), paint(0.5));
  const spot = new Mesh(new RingGeometry(0, 0.34, 32), paint(1));
  pad.add(ring, wave, spot);
  pad.position.copy(ground).multiplyScalar(1.004);
  pad.lookAt(ground.clone().multiplyScalar(2));
  pad.traverse((thing) => (thing.renderOrder = 2));
  world.add(pad);

  let moon: Mesh | undefined;
  if (path?.goal) {
    moon =
      path.goal.name === "Moon"
        ? new Mesh(new SphereGeometry(0.2727, 64, 48), moonPaint())
        : makeGlow("#a9d2ff", 0.6);
    moon.position.copy(vector(path.goal.at));
    world.add(moon);
  }

  let frame = 0;
  let before = 0;
  let clock = 0;
  let moves = false;
  let isSeen = false;
  let isHeld = false;
  let room: Room = { x: 0, y: 0, width: 1, height: 1 };
  let [lon, lat] = [goal.longitude, goal.latitude];
  /** What a hand or a button still wants to turn. */
  let [more, push] = [0, 0];
  const point = new Vector3();
  const middle = new Vector3();

  function draw(now: number) {
    frame = 0;
    const seconds = clamp((now - before) / 1000, 0, 0.05);
    before = now;
    if (moves) clock += seconds;
    const step = more * (1 - Math.exp(-6 * seconds));
    more -= step;
    lon += step;
    if (!isHeld) {
      lon += push * seconds;
      push *= Math.exp(-2.4 * seconds);
      if (moves && clock > TURN) lon -= 1.1 * seconds;
    }
    const hasStarted = clock > 0;
    // Standing still, everything is there at once.
    const t = hasStarted ? clock : 1e4;
    const arrived = 1 - (1 - clamp(t / TURN)) ** 3;
    const risen = clamp((t - TURN * 0.8) / CLIMB);
    const since = t - TURN * 0.8 - CLIMB;
    const long = path?.isRound === false ? TRIP : ROUND;
    const around = hasStarted ? Math.max(since, 0) / long : 1.62;

    // It begins close to the Earth and moves back until the whole path fits.
    const whole = Math.min(room.width, room.height) / 2;
    const reach = path?.reach ?? 1;
    const back = path && reach > 1.5 ? ease(clamp((t - TURN - 0.5) / 3.2)) : 1;
    const close = whole * 0.86;
    const far = (whole * (reach > 1.5 ? 0.97 : 0.88)) / reach;
    const radius = Math.exp(mix(Math.log(close), Math.log(far), back));
    const view = {
      longitude: lon - (1 - arrived) * 120,
      latitude: lat * (0.4 + 0.6 * arrived),
    };
    // Turns the same way as the model does with its longitude and latitude.
    const turn = -Math.PI / 2 - view.longitude * RADIANS;
    const place = (at: Vector3) =>
      at
        .applyAxisAngle(new Vector3(0, 1, 0), turn)
        .applyAxisAngle(new Vector3(1, 0, 0), view.latitude * RADIANS);
    middle.set(0, 0, 0);
    if (path) place(middle.copy(vector(path.middle)));
    const light = place(vector(sun)).toArray() as [number, number, number];
    const x = room.x + room.width / 2 - middle.x * radius * back;
    const y = -(room.y + room.height / 2) - middle.y * radius * back;
    earth.pose({ x, y, radius, ...view, tilt: 0, sun: light });
    earth.dress(1, 0.9, -0.0006 * clock);
    world.rotation.y = turn;

    if (path && climb && way) {
      const thick = 1.35 / radius;
      climb.uniforms.uThick.value = way.uniforms.uThick.value = thick;
      climb.uniforms.uShown.value = climb.uniforms.uHead.value = risen;
      climb.uniforms.uBase.value = mix(0.9, 0.5, clamp(since / 3));
      const laps = path.isRound ? around : around % 1.25;
      way.uniforms.uShown.value = path.isRound ? Math.min(around, 1) : 1;
      way.uniforms.uHead.value = Math.min(laps, path.isRound ? 1e9 : 1);
      way.uniforms.uBase.value = path.isRound ? 0.5 : 0.34;
      way.cord.visible = since > 0;
      satellite.visible = risen > 0;
      const share = path.isRound ? laps % 1 : Math.min(laps, 1);
      const [list, s] = since < 0 ? [path.climb, risen] : [path.way, share];
      const at = s * (list.length - 1);
      const i = Math.min(Math.floor(at), list.length - 2);
      satellite.position.copy(
        point.copy(vector(list[i])).lerp(vector(list[i + 1]), at - i),
      );
      satellite.scale.setScalar((since < 0 ? 24 : 21) / radius);
      if (moon) {
        // It appears once there is room for it.
        const shown = ease(clamp((back - 0.8) / 0.2));
        moon.visible = shown > 0;
        moon.scale.setScalar(shown * (path.goal!.name === "L2" ? 26 / radius : 1));
      }
    }
    const size = clamp(9 / radius, 0, 0.12);
    const pulse = (t * 0.55) % 1;
    ring.scale.setScalar(size);
    spot.scale.setScalar(size);
    wave.scale.setScalar(size * (1 + pulse * 2.2));
    wave.visible = moves;
    wave.material.opacity = 0.6 * (1 - pulse);
    renderer!.render(scene, camera);

    put(marks.site, place(point.copy(ground)), x, y, radius, arrived, 14);
    if (path?.goal) {
      const lift = path.goal.name === "Moon" ? radius * 0.29 + 10 : 18;
      put(
        marks.goal,
        place(point.copy(vector(path.goal.at))),
        x,
        y,
        radius,
        clamp(since / 2),
        lift,
        true,
      );
    }
    if ((moves || Math.abs(more) > 0.02 || Math.abs(push) > 0.2) && isSeen) schedule();
  }

  /** Puts a word next to a place, as long as that place is on our side. */
  function put(
    mark: HTMLElement | null | undefined,
    at: Vector3,
    x: number,
    y: number,
    radius: number,
    clear: number,
    gap: number,
    isFar = false,
  ) {
    if (!mark) return;
    const [left, top] = [x + at.x * radius, -(y + at.y * radius)];
    const isFree = isFar || at.z > 0.12;
    mark.style.opacity = String(isFree ? clear : 0);
    mark.style.transform = `translate(${left + gap}px, ${top}px) translateY(-50%)`;
  }

  function schedule() {
    if (!document.hidden) frame ||= requestAnimationFrame(draw);
  }
  const wake = () => {
    before = performance.now();
    schedule();
  };
  const watch = new IntersectionObserver(([entry]) => {
    isSeen = entry.isIntersecting;
    if (isSeen) wake();
  });
  watch.observe(canvas);
  document.addEventListener("visibilitychange", wake);
  earth.load(1024);
  let later = 0;

  return {
    fit(next: Room) {
      room = next;
      const [wide, high] = [canvas.clientWidth, canvas.clientHeight];
      if (!wide || !high) return;
      const ratio = Math.min(
        window.devicePixelRatio || 1,
        2,
        Math.sqrt(5_000_000 / (wide * high)),
      );
      renderer.setPixelRatio(ratio);
      renderer.setSize(wide, high, false);
      Object.assign(camera, { left: 0, right: wide, top: 0, bottom: -high });
      camera.updateProjectionMatrix();
      if (!later) {
        const isSharp =
          Math.min(room.width, room.height) * ratio > 620 &&
          renderer.capabilities.maxTextureSize >= 4096;
        later = window.setTimeout(() => earth.load(isSharp ? 4096 : 2048), 300);
      }
      wake();
    },
    move(allowed: boolean) {
      moves = allowed;
      wake();
    },
    hold(value: boolean) {
      isHeld = value;
      if (value) push = 0;
      else wake();
    },
    /** Pixels that a hand moved. */
    drag(dx: number, dy: number) {
      const pace = 150 / Math.max(Math.min(room.width, room.height), 240);
      lon -= dx * pace;
      push = push * 0.6 - dx * pace * 24 * 0.4;
      lat = clamp(lat + dy * pace, -80, 80);
      wake();
    },
    turn(degrees: number) {
      if (moves) more += degrees;
      else lon += degrees;
      wake();
    },
    again() {
      [lon, lat] = [goal.longitude, goal.latitude];
      more = push = clock = 0;
      wake();
    },
    stop() {
      cancelAnimationFrame(frame);
      clearTimeout(later);
      watch.disconnect();
      document.removeEventListener("visibilitychange", wake);
      earth.dispose();
      clear(scene);
      renderer.dispose();
    },
  };

  /** A grey ball with the light of the same Sun. We have no map of the Moon. */
  function moonPaint() {
    return new ShaderMaterial({
      vertexShader: /* glsl */ `
        varying vec3 vNormal;
        varying vec3 vLocal;
        void main() {
          vNormal = normal;
          vLocal = position / 0.2727;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uSun;
        varying vec3 vNormal;
        varying vec3 vLocal;
        float hash(vec3 p) { return fract(sin(dot(p, vec3(12.99, 78.23, 37.72))) * 43758.5); }
        float noise(vec3 p) {
          vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
            mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
        }
        void main() {
          float tone = 0.42 + 0.2 * noise(vLocal * 2.4) + 0.1 * noise(vLocal * 9.0) + 0.08 * noise(vLocal * 30.0);
          float lit = max(dot(normalize(vNormal), normalize(uSun)), 0.0);
          gl_FragColor = vec4(vec3(tone * 0.92, tone * 0.91, tone * 0.88) * (0.05 + lit * 1.1), 1.0);
          #include <colorspace_fragment>
        }
      `,
      uniforms: { uSun: { value: vector(sun) } },
    });
  }
}
