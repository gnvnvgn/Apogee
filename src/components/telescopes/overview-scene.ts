import {
  DirectionalLight,
  Euler,
  Group,
  HemisphereLight,
  PerspectiveCamera,
  Quaternion,
  Scene,
  Vector3,
} from "three";
import { clear, makeRenderer, makeSurroundings } from "../three/studio";
import { HubbleModel } from "./hubble-model";
import type { TelescopeModel } from "./model-parts";
import { RomanModel } from "./roman-model";
import { WebbModel } from "./webb-model";

const FOV = 18;
const HIGH = 10;
const clamp = (value: number) => Math.min(Math.max(value, 0), 1);
const ease = (share: number) => share * share * (3 - 2 * share);

interface Look {
  make: () => TelescopeModel;
  /** The angle at rest, and how far it turns towards the reader. */
  yaw: number;
  turn: number;
  tilt: number;
  lean: number;
  /** The middle of the model. */
  middle: number;
  /** The order in which the parts fold out: when each one starts and ends. */
  order: [name: string, from: number, to: number][];
}

const looks: Record<string, Look> = {
  hubble: {
    make: () => new HubbleModel(),
    yaw: -0.35,
    turn: 0.8,
    tilt: 0.16,
    lean: 0.34,
    middle: 0.6,
    order: [
      ["panels", 0, 0.5],
      ["dishes", 0.25, 0.65],
      ["door", 0.5, 1],
    ],
  },
  webb: {
    make: () => new WebbModel(),
    yaw: -0.8,
    turn: 0.42,
    tilt: 0.24,
    lean: 0.05,
    middle: 3,
    order: [
      ["panel", 0, 0.15],
      ["pallets", 0, 0.28],
      ["booms", 0.25, 0.5],
      ["tight", 0.45, 0.62],
      ["helper", 0.55, 0.8],
      ["wings", 0.72, 1],
    ],
  },
  roman: {
    make: () => new RomanModel(),
    yaw: -0.85,
    turn: 0.5,
    tilt: 0.14,
    lean: 0.22,
    middle: 0.25,
    order: [
      ["panels", 0, 0.5],
      ["antenna", 0.35, 0.7],
      ["visor", 0.6, 1],
    ],
  },
};

/**
 * The three telescopes in one picture, each in its own panel. They unfold when the page
 * opens. After that only the one you point at moves.
 */
export function startOverview(canvas: HTMLCanvasElement, list: HTMLElement) {
  const renderer = makeRenderer(canvas);
  if (!renderer) return;
  renderer.autoClear = false;
  const scene = new Scene();
  scene.environment = makeSurroundings(renderer, "#04070d", [
    { colour: "#fff1dc", strength: 26, at: [-9, 5, 4], size: [5, 9] },
    { colour: "#eaf0f8", strength: 5, at: [8, 6, 7], size: [3, 12] },
    { colour: "#5d86b8", strength: 0.9, at: [2, -10, 2], size: [18, 12] },
    { colour: "#c3d6f0", strength: 4, at: [6, 3, -10], size: [8, 3] },
  ]);
  const camera = new PerspectiveCamera(FOV, 1, 1, 200);
  camera.position.z = HIGH / 2 / Math.tan((FOV * Math.PI) / 360);
  const sun = new DirectionalLight("#fff0dc", 3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  const rim = new DirectionalLight("#8dbbff", 1.5);
  rim.position.set(8, 2, -8);
  const fill = new HemisphereLight("#6f8fb8", "#0c1a2c", 0.35);
  scene.add(sun, sun.target, rim, fill);

  const panels = [...list.children] as HTMLElement[];
  const items = panels.map((panel) => {
    const look = looks[panel.dataset.telescope!];
    const model = look.make();
    const holder = new Group();
    holder.add(model.group);
    scene.add(holder);
    return { panel, look, model, holder, glow: 0, speed: 0, out: -1 };
  });

  const wish = window.matchMedia("(prefers-reduced-motion: no-preference)");
  let active = 0;
  let frame = 0;
  let before = 0;
  let started = 0;
  let pointer = { x: 0, y: 0 };
  const lean = { x: 0, y: 0 };
  let [width, height] = [1, 1];
  const up = new Vector3(0, 1, 0);
  const forward = new Vector3(0, 0, 1);

  function resize() {
    [width, height] = [canvas.clientWidth, canvas.clientHeight];
    if (!width || !height) return;
    renderer!.setPixelRatio(
      Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(3_400_000 / (width * height))),
    );
    renderer!.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    schedule();
  }

  function step(now: number) {
    frame = 0;
    if (!width || !height) return;
    const seconds = Math.min(Math.max((now - before) / 1000, 0.004), 0.034);
    before = now;
    const isStill = !wish.matches;
    started ||= now;
    const base = canvas.getBoundingClientRect();
    const isRow = items[0].panel.offsetTop === items[1].panel.offsetTop;
    // One metre is the same for all three, also while the panels change width.
    const room = isRow ? base.width / items.length : base.width;
    const tall = isRow ? base.height : items[0].panel.offsetHeight;
    const metre = Math.min(room / 19.5, (tall * 0.58) / 15) * (HIGH / height);
    let isBusy = false;
    lean.x += (pointer.x - lean.x) * (isStill ? 1 : 1 - Math.exp(-4 * seconds));
    lean.y += (pointer.y - lean.y) * (isStill ? 1 : 1 - Math.exp(-4 * seconds));
    if (Math.abs(pointer.x - lean.x) + Math.abs(pointer.y - lean.y) > 0.002)
      isBusy = true;

    renderer!.setScissorTest(false);
    renderer!.clear();
    renderer!.setScissorTest(true);
    items.forEach((item, i) => {
      const { panel, look, model, holder } = item;
      const goal = i === active ? 1 : 0;
      if (isStill) item.glow = goal;
      else {
        const pull = 4.2;
        item.speed +=
          (pull * pull * (goal - item.glow) - 2 * pull * item.speed) * seconds;
        item.glow += item.speed * seconds;
      }
      if (Math.abs(goal - item.glow) + Math.abs(item.speed) > 0.002) isBusy = true;
      const out = isStill ? 1 : clamp((now - started - 350 - i * 420) / 3200);
      if (out < 1) isBusy = true;
      if (out !== item.out) {
        item.out = out;
        const folds: Record<string, number> = {};
        for (const [name, from, to] of look.order) {
          folds[name] = ease(clamp((out - from) / (to - from)));
        }
        model.fold(folds);
      }
      const box = panel.getBoundingClientRect();
      const [left, top] = [box.left - base.left, box.top - base.top];
      // Outside the screen nothing has to be drawn.
      if (box.bottom < 0 || box.top > window.innerHeight) return;
      const glow = item.glow;
      const scale = metre / model.metre;
      const x = ((left + box.width / 2) / width - 0.5) * HIGH * camera.aspect;
      const y = (0.5 - (top + box.height * (isRow ? 0.37 : 0.36)) / height) * HIGH;
      const share = isRow ? lean.x * 0.22 : 0;
      holder.quaternion
        .setFromAxisAngle(forward, look.lean)
        .multiply(
          new Quaternion().setFromEuler(new Euler(look.tilt + lean.y * 0.1, 0, 0)),
        )
        .multiply(
          new Quaternion().setFromAxisAngle(
            up,
            look.yaw + look.turn * glow + share + (1 - ease(out)) * -0.9,
          ),
        );
      holder.scale.setScalar(scale);
      holder.position
        .set(0, -look.middle * scale, 0)
        .applyQuaternion(holder.quaternion)
        .add(new Vector3(x, y, 0));
      sun.intensity = 0.9 + 2.5 * glow;
      rim.intensity = 0.8 + 0.8 * glow;
      scene.environmentIntensity = 0.42 + 0.6 * glow;
      const middle = new Vector3(x, y, 0);
      const reach = model.length * scale * 0.62;
      sun.target.position.copy(middle);
      sun.position.set(-9, 7, 8).normalize().multiplyScalar(40).add(middle);
      Object.assign(sun.shadow.camera, {
        left: -reach,
        right: reach,
        top: reach,
        bottom: -reach,
        near: 40 - reach * 1.5,
        far: 40 + reach * 1.5,
      });
      sun.shadow.camera.updateProjectionMatrix();
      for (const other of items) other.holder.visible = other === item;
      renderer!.setScissor(left, height - top - box.height, box.width, box.height);
      renderer!.render(scene, camera);
    });
    // The panels are still changing width for a moment after the choice.
    if (isBusy || now < widening) schedule();
  }
  let widening = 0;
  const schedule = () => {
    if (!document.hidden) frame ||= requestAnimationFrame(step);
  };
  const onPointer = ({ clientX, clientY, pointerType }: PointerEvent) => {
    if (pointerType !== "mouse" || !wish.matches) return;
    pointer = {
      x: (clientX / window.innerWidth) * 2 - 1,
      y: (clientY / window.innerHeight) * 2 - 1,
    };
    schedule();
  };
  window.addEventListener("pointermove", onPointer, { passive: true });
  window.addEventListener("scroll", schedule, { passive: true });
  document.addEventListener("visibilitychange", schedule);
  wish.addEventListener("change", schedule);
  const size = new ResizeObserver(resize);
  size.observe(canvas);
  resize();

  return {
    show: (index: number) => {
      active = index;
      widening = performance.now() + 1100;
      schedule();
    },
    stop: () => {
      cancelAnimationFrame(frame);
      size.disconnect();
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener("scroll", schedule);
      document.removeEventListener("visibilitychange", schedule);
      wish.removeEventListener("change", schedule);
      clear(scene);
      scene.environment?.dispose();
      renderer.dispose();
    },
  };
}
