import {
  AdditiveBlending,
  BufferGeometry,
  Color,
  DirectionalLight,
  Euler,
  Float32BufferAttribute,
  Group,
  HemisphereLight,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  PerspectiveCamera,
  Quaternion,
  Raycaster,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Vector2,
  Vector3,
} from "three";
import { clear, makeRenderer, makeSurroundings, series } from "../three/studio";
import { partOf, type TelescopeModel } from "./model-parts";
import { type Key, noEarth, type Page, type Pose, type Script, whole } from "./pose";

const FOV = 18;
const clamp = (value: number) => Math.min(Math.max(value, 0), 1);
const ease = (share: number) => share * share * (3 - 2 * share);

/** Earth as a dark ball with its thin layer of air, lit from one side. */
export function makeEarth() {
  const sun = { value: new Vector3(-0.55, 0.62, 0.45) };
  const vertexShader = `varying vec3 n; varying vec3 v; varying vec3 o;
    void main(){ o = position; vec4 p = modelViewMatrix * vec4(position, 1.0);
      n = normalize(normalMatrix * normal); v = normalize(-p.xyz);
      gl_Position = projectionMatrix * p; }`;
  const ball = new Mesh(
    new SphereGeometry(1, 96, 64),
    new ShaderMaterial({
      uniforms: { sun },
      vertexShader,
      // Clouds drawn by a formula: layers of soft noise that bend each other.
      fragmentShader: `uniform vec3 sun; varying vec3 n; varying vec3 v; varying vec3 o;
        float hash(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0;
          return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
        float noise(vec3 x){ vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x),
                         mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
                     mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
                         mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z); }
        float layers(vec3 p){ float sum = 0.0; float size = 0.5;
          for (int i = 0; i < 6; i++) { sum += size * noise(p); p = p * 2.07 + 3.1; size *= 0.5; }
          return sum; }
        void main(){ float edge = 1.0 - max(dot(n, v), 0.0);
          float light = dot(n, normalize(sun));
          float day = smoothstep(-0.12, 0.85, light);
          vec3 p = o * vec3(3.0, 5.2, 3.0) + 4.0;
          float bend = layers(p * 0.8);
          float cloud = smoothstep(0.47, 0.74, layers(p * 1.5 + bend * 2.4));
          vec3 sea = mix(vec3(0.006, 0.03, 0.075), vec3(0.012, 0.075, 0.15), bend);
          vec3 ground = mix(sea, vec3(0.72, 0.78, 0.84), cloud * 0.85);
          vec3 air = vec3(0.2, 0.5, 1.0) * (pow(edge, 3.0) * 1.1 + 0.05);
          gl_FragColor = vec4((ground + air) * (0.012 + day), 1.0);
          #include <colorspace_fragment>
        }`,
    }),
  );
  const air = new Mesh(
    new SphereGeometry(1.07, 96, 64),
    new ShaderMaterial({
      uniforms: { sun },
      vertexShader,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      side: 1,
      fragmentShader: `uniform vec3 sun; varying vec3 n; varying vec3 v;
        void main(){ float depth = max(dot(-n, v), 0.0);
          float day = smoothstep(-0.4, 0.9, dot(n, normalize(vec3(sun.xy, 0.0))));
          float glow = pow(smoothstep(0.0, 0.36, depth), 2.4);
          gl_FragColor = vec4(vec3(0.25, 0.6, 1.0), glow * day * 0.75);
        }`,
    }),
  );
  const earth = new Group();
  earth.add(ball, air);
  return { earth, sun: sun.value };
}

/**
 * Lets the telescope fly along with the page. Returns how to stop. With less motion it draws
 * one still picture in each place instead.
 */
export function startFlight(
  canvas: HTMLCanvasElement,
  main: HTMLElement,
  makeModel: () => TelescopeModel,
  script: Script,
) {
  const renderer = makeRenderer(canvas);
  if (!renderer) return () => {};
  const scene = new Scene();
  scene.environment = makeSurroundings(renderer, "#04070d", [
    { colour: "#fff1dc", strength: 26, at: [-9, 5, 4], size: [5, 9] },
    { colour: "#eaf0f8", strength: 5, at: [8, 6, 7], size: [3, 12] },
    { colour: "#5d86b8", strength: 0.9, at: [2, -10, 2], size: [18, 12] },
    { colour: "#c3d6f0", strength: 4, at: [6, 3, -10], size: [8, 3] },
    // For the main mirror, which looks up.
    { colour: "#fff6e6", strength: 3.4, at: [1, 10, -9], size: [7, 5] },
  ]);
  const camera = new PerspectiveCamera(FOV, 1, 1, 200);
  const high = 10;
  camera.position.z = high / 2 / Math.tan((FOV * Math.PI) / 360);
  const sun = new DirectionalLight("#fff0dc", 3.4);
  sun.position.set(-9, 7, 8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  sun.shadow.radius = 3;
  scene.add(sun, sun.target, new HemisphereLight("#6f8fb8", "#0c1a2c", 0.35));
  const rim = new DirectionalLight("#8dbbff", 1.5);
  rim.position.set(8, 2, -8);
  scene.add(rim);
  const model = makeModel();
  const holder = new Group();
  holder.add(model.group);
  const { earth, sun: daylight } = makeEarth();
  scene.add(holder, earth);

  // Thin lines of light that rush past on the way to L2.
  const next = series(31);
  const dust = Array.from({ length: 130 }, () => ({
    x: next(),
    y: (next() - 0.5) * high * 1.1,
    z: -next() * 14,
    speed: 0.4 + next() * 0.9,
  }));
  const lines = new Float32BufferAttribute(new Float32Array(dust.length * 6), 3);
  const streaks = new LineSegments(
    new BufferGeometry().setAttribute("position", lines),
    new LineBasicMaterial({
      color: new Color("#bcd8ff"),
      transparent: true,
      opacity: 0,
      depthWrite: false,
    }),
  );
  streaks.frustumCulled = false;
  scene.add(streaks);

  const find = (name: string) =>
    main.querySelector<HTMLElement>(`[data-stage="${name}"]`)!;
  const opening = find("opening");
  const choices = [...opening.querySelectorAll<HTMLInputElement>("input[type=radio]")];
  const wish = window.matchMedia(
    "(prefers-reduced-motion: no-preference) and (height >= 32rem)",
  );

  let [width, height] = [1, 1];
  let keys: Key[] = [];
  let trek: { from: number; to: number } | undefined;
  let picked = "";
  let pose: Pose | undefined;
  const speeds: Record<string, number> = {};
  let pointer = { x: 0, y: 0 };
  const lean = { x: 0, y: 0 };
  let frame = 0;
  let before = 0;
  let lastTrip = 0;
  let rush = 0;

  /** Measures the page and writes down where the telescope is at which scroll position. */
  function measure() {
    [width, height] = [window.innerWidth, window.innerHeight];
    renderer!.setPixelRatio(
      Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(3_800_000 / (width * height))),
    );
    renderer!.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    const wide = width >= 960;
    const topOf = (element: Element) =>
      element.getBoundingClientRect().top + window.scrollY;
    const figure = opening.querySelector("figure")!.getBoundingClientRect();
    const first: Pose = {
      ...whole,
      ...noEarth,
      x: wide ? 0.745 : 0.5,
      y: wide ? 0.525 : (figure.top + window.scrollY + figure.height / 2) / height,
      size: wide ? 0.8 : (figure.height / height) * 0.92,
      yaw: 0,
      tilt: 0,
      lean: 0,
    };
    // Each telescope has its own angle, and may stand a little higher or smaller.
    for (const [name, value] of Object.entries(script.start)) {
      first[name] = name === "size" ? first.size * value : value;
    }
    const page: Page = {
      width,
      height,
      wide,
      find,
      topOf,
      first,
      end: document.documentElement.scrollHeight - height,
    };
    ({ keys, trek } = script.keys(page));
  }

  function goalAt(scroll: number): Pose {
    const after = keys.findIndex(({ at }) => at > scroll);
    let goal: Pose;
    if (after === -1) goal = keys[keys.length - 1].pose;
    else if (after === 0) goal = keys[0].pose;
    else {
      const [from, to] = [keys[after - 1], keys[after]];
      const straight = clamp((scroll - from.at) / (to.at - from.at));
      const share = from.even ? straight : ease(straight);
      goal = { ...from.pose };
      for (const name of Object.keys(goal)) {
        const [a, b] = [from.pose[name], to.pose[name]];
        goal[name] =
          name === "er" || name === "size" ? a * (b / a) ** share : a + (b - a) * share;
      }
    }
    const chosen = script.views[picked];
    const away = clamp(scroll / (height * 0.5));
    if (chosen && away < 1) {
      for (const name of Object.keys(chosen)) {
        const factor =
          name === "size" ? first().size / (0.8 * (script.start.size ?? 1)) : 1;
        goal[name] += (chosen[name] * factor - goal[name]) * (1 - ease(away));
      }
    }
    return goal;
  }
  const first = () => keys[0].pose;

  const spin = new Quaternion();
  const roll = new Quaternion();
  const focus = new Vector3();
  const light = new Vector3();
  const forward = new Vector3(0, 0, 1);
  const toWorld = (x: number, y: number) =>
    new Vector3((x - 0.5) * high * camera.aspect, (0.5 - y) * high, 0);

  function place(now: Pose) {
    model.fold(now);
    model.open(now.open);
    const scale = (now.size * high) / model.length;
    spin.setFromEuler(new Euler(now.tilt + lean.y, 0, 0));
    spin.multiply(
      new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), now.yaw + lean.x),
    );
    roll.setFromAxisAngle(new Vector3(0, 0, 1), now.lean);
    holder.quaternion.copy(roll.multiply(spin));
    holder.scale.setScalar(scale);
    focus
      .set(now.fx, now.fy, now.fz)
      .applyQuaternion(holder.quaternion)
      .multiplyScalar(scale);
    holder.position.copy(toWorld(now.x, now.y)).sub(focus);
    // The shadows are as sharp for a small telescope as for a large one.
    const reach = model.length * scale * 0.62;
    const middle = holder.position;
    sun.target.position.copy(middle);
    light.set(-9, 7, 8).normalize().applyAxisAngle(forward, now.sun);
    sun.position.copy(light).multiplyScalar(40).add(middle);
    // Behind Earth it is night: the Sun is too low to reach the telescope.
    const shade = ease(clamp((-light.y - 0.24) / 0.12));
    sun.intensity = 3.4 * (1 - shade);
    rim.intensity = 1.5 - 0.9 * shade;
    scene.environmentIntensity = 1 - 0.76 * shade;
    daylight.set(-0.55, 0.62, 0.45).applyAxisAngle(forward, now.sun);
    earth.rotation.z = now.turn;
    Object.assign(sun.shadow.camera, {
      left: -reach,
      right: reach,
      top: reach,
      bottom: -reach,
      near: 40 - reach * 1.5,
      far: 40 + reach * 1.5,
    });
    sun.shadow.camera.updateProjectionMatrix();
    earth.scale.setScalar(now.er * high);
    earth.position.copy(toWorld(now.ex, now.ey));
    // Large things lie further back, so the telescope stays in front.
    const depth = now.er * high * 1.2 + 6;
    const farther = (camera.position.z + depth) / camera.position.z;
    earth.position.multiplyScalar(farther).setZ(-depth);
    earth.scale.multiplyScalar(farther);
  }

  function paintStreaks(progress: number) {
    const material = streaks.material;
    material.opacity = clamp(rush * 1.4) * 0.5;
    streaks.visible = material.opacity > 0.01;
    if (!streaks.visible) return;
    const wide = high * camera.aspect * 1.5;
    dust.forEach(({ x, y, z, speed }, i) => {
      const at = ((((x - progress * speed * 3) % 1) + 1) % 1) * wide - wide / 2;
      lines.setXYZ(i * 2, at, y, z);
      lines.setXYZ(i * 2 + 1, at + rush * speed * 2.6, y, z);
    });
    lines.needsUpdate = true;
  }

  /** One frame of the flight. It speeds up and slows down gently, like something heavy. */
  function step(now: number) {
    frame = 0;
    const seconds = Math.min(Math.max((now - before) / 1000, 0.004), 0.034);
    before = now;
    const goal = goalAt(window.scrollY);
    let left = 0;
    if (!pose) pose = { ...goal };
    const pull = 7.5;
    for (const name of Object.keys(goal)) {
      const speed =
        (speeds[name] ?? 0) +
        (pull * pull * (goal[name] - pose[name]) - 2 * pull * (speeds[name] ?? 0)) *
          seconds;
      speeds[name] = speed;
      pose[name] += speed * seconds;
      left = Math.max(left, Math.abs(goal[name] - pose[name]), Math.abs(speed) * 0.2);
    }
    lean.x += (pointer.x * 0.22 - lean.x) * (1 - Math.exp(-4 * seconds));
    lean.y += (pointer.y * 0.1 - lean.y) * (1 - Math.exp(-4 * seconds));
    left = Math.max(
      left,
      Math.abs(pointer.x * 0.22 - lean.x),
      Math.abs(pointer.y * 0.1 - lean.y),
    );
    const progress = trek
      ? clamp((window.scrollY - trek.from) / (trek.to - trek.from))
      : 0;
    const fast = Math.abs(progress - lastTrip) / seconds;
    lastTrip = progress;
    rush += (Math.min(fast * 2, 1) - rush) * (1 - Math.exp(-3 * seconds));
    left = Math.max(left, rush > 0.01 ? rush : 0);
    place(pose);
    paintStreaks(progress);
    renderer!.render(scene, camera);
    if (left > 0.0006) schedule();
  }
  const schedule = () => {
    if (!document.hidden) frame ||= requestAnimationFrame(step);
  };

  /** One still picture in a box on the page, for people who ask for less motion. */
  function still(box: HTMLElement, now: Script["stills"][string]) {
    const { width: w, height: h } = box.getBoundingClientRect();
    if (!w || !h) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    renderer!.setPixelRatio(ratio);
    renderer!.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    const narrow = Math.min(1, w / h / model.breadth);
    earth.visible = false;
    place({
      ...first(),
      ...noEarth,
      x: 0.5,
      y: 0.5,
      ...now,
      size: (now.size ?? 0.9) * narrow,
    } as Pose);
    renderer!.render(scene, camera);
    let picture = box.querySelector<HTMLCanvasElement>("canvas");
    if (!picture) {
      picture = document.createElement("canvas");
      picture.className = "still";
      box.append(picture);
    }
    picture.width = Math.round(w * ratio);
    picture.height = Math.round(h * ratio);
    picture.getContext("2d")!.drawImage(canvas, 0, 0, picture.width, picture.height);
  }
  function drawStills() {
    measure();
    still(opening.querySelector("figure")!, script.views[picked] ?? {});
    for (const [name, one] of Object.entries(script.stills)) {
      const box = main.querySelector<HTMLElement>(`[data-place="${name}"]`);
      if (box) still(box, one);
    }
    measure();
    renderer!.clear();
  }

  const refresh = () => {
    if (wish.matches) {
      measure();
      schedule();
    } else drawStills();
  };
  const onMode = () => {
    main.dataset.three = wish.matches ? "flight" : "stills";
    earth.visible = true;
    pose = undefined;
    refresh();
  };
  const onScroll = () => {
    if (wish.matches) schedule();
  };
  const onChoice = () => {
    picked = choices.find(({ checked }) => checked)?.value ?? "";
    if (wish.matches) schedule();
    else drawStills();
  };
  const onPointer = ({ clientX, clientY, pointerType }: PointerEvent) => {
    if (pointerType !== "mouse" || !wish.matches) return;
    pointer = { x: (clientX / width) * 2 - 1, y: (clientY / height) * 2 - 1 };
    schedule();
  };
  /** A click on the telescope chooses the part under the mouse. */
  const figure = opening.querySelector<HTMLElement>("figure")!;
  const onClick = (event: MouseEvent) => {
    if (!wish.matches) return;
    event.stopPropagation();
    const ray = new Raycaster();
    ray.setFromCamera(
      new Vector2((event.clientX / width) * 2 - 1, 1 - (event.clientY / height) * 2),
      camera,
    );
    const part = ray
      .intersectObject(model.group, true)
      .map(({ object }) => partOf(object))
      .find(Boolean);
    const input = choices.find(({ value }) => value === (part ?? ""));
    (input?.checked ? choices[0] : (input ?? choices[0])).click();
  };

  opening.addEventListener("change", onChoice);
  figure.addEventListener("click", onClick);
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("pointermove", onPointer, { passive: true });
  document.addEventListener("visibilitychange", onScroll);
  wish.addEventListener("change", onMode);
  const size = new ResizeObserver(refresh);
  size.observe(main);
  picked = choices.find(({ checked }) => checked)?.value ?? "";
  onMode();

  return () => {
    cancelAnimationFrame(frame);
    size.disconnect();
    opening.removeEventListener("change", onChoice);
    figure.removeEventListener("click", onClick);
    window.removeEventListener("scroll", onScroll);
    window.removeEventListener("pointermove", onPointer);
    document.removeEventListener("visibilitychange", onScroll);
    wish.removeEventListener("change", onMode);
    delete main.dataset.three;
    clear(scene);
    scene.environment?.dispose();
    renderer.dispose();
  };
}
