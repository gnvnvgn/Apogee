import { piecesOf } from "@/lib/rocket-pieces";
import {
  BufferGeometry,
  DirectionalLight,
  Float32BufferAttribute,
  Fog,
  Group,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  SpotLight,
} from "three";
import { clear, makeFoil, makeRenderer, repeated } from "../three/studio";
import { lampsFor, makePerson } from "./line-up";
import { type Loose, takeApart } from "./apart";
import { RocketBuilder } from "./rocket-model";

const FOV = 20;
const DEEP = 1 / 2 / Math.tan((FOV * Math.PI) / 360);

const clamp = (value: number) => Math.min(Math.max(value, 0), 1);
const ease = (share: number) => clamp(share) ** 2 * (3 - 2 * clamp(share));

/**
 * Only the real height and width, as lines in the air, for a rocket that we have no model of.
 * It looks like a drawing on purpose, so nobody takes it for the rocket itself.
 */
function makeOutline({ height, width }: { height: number; width: number }) {
  const shoulder = height - width * 1.9;
  const radiusAt = (y: number) =>
    y < shoulder
      ? width / 2
      : (width / 2) *
        Math.sqrt(Math.max(0, 1 - ((y - shoulder) / (height - shoulder)) ** 2));
  const AROUND = 24;
  const UP = 60;
  const points: number[] = [];
  const at = (i: number, y: number) => {
    const angle = (i / AROUND) * 2 * Math.PI;
    points.push(Math.cos(angle) * radiusAt(y), y, Math.sin(angle) * radiusAt(y));
  };
  for (let i = 0; i < AROUND; i++) {
    for (let y = 0; y < UP; y++) {
      const bend = (n: number) =>
        n < 40 ? (shoulder * n) / 40 : shoulder + ((height - shoulder) * (n - 40)) / 20;
      at(i, bend(y));
      at(i, bend(y + 1));
    }
  }
  const every = height > 45 ? 5 : height > 25 ? 2.5 : 1;
  for (let y = 0; y < height; y += every) {
    for (let i = 0; i < AROUND * 3; i++) {
      at(i / 3, y);
      at((i + 1) / 3, y);
    }
  }
  const lines = new LineSegments(
    new BufferGeometry().setAttribute("position", new Float32BufferAttribute(points, 3)),
    new LineBasicMaterial({ color: "#a9d2ff", transparent: true, opacity: 0.55 }),
  );
  const group = new Group();
  group.add(lines);
  return group;
}

/** Where the flat drawing stands, in pixels from the top left of the canvas. */
export interface Standing {
  x: number;
  ground: number;
  /** Pixels per metre. */
  metre: number;
  /** The room for the pieces beside each other, in pixels. */
  wide: number;
  high: number;
}

/** One rocket on a dark, shiny floor. It turns slowly, and by hand. */
export function makeStand(
  canvas: HTMLCanvasElement,
  id: string | undefined,
  size: { height: number; width: number },
  /** Tells where each loose piece stands: pixels from the middle, and how far it has got. */
  onApart?: (places: { piece: number; x: number }[], share: number) => void,
) {
  const { height } = size;
  const renderer = makeRenderer(canvas);
  if (!renderer) return;
  const scene = new Scene();
  scene.environment = lampsFor(renderer);
  scene.environmentIntensity = 0.62;
  const camera = new PerspectiveCamera(FOV, 1, 1, 3000);
  const dents = repeated(makeFoil(128, 60), 6, 14);
  const pieces = id && onApart ? piecesOf(id) : undefined;
  const { rocket, width } = id
    ? new RocketBuilder(dents).build(id, Boolean(pieces))
    : { rocket: makeOutline(size), width: size.width };
  const place = new Group();
  place.add(rocket);
  const person = makePerson();
  person.position.set(width / 2 + Math.max(1.4, height * 0.045), 0, 2);
  place.add(person);
  const loose = pieces ? takeApart(rocket, id!, pieces, dents) : [];
  const row = new Group();
  row.visible = false;
  if (loose.length) row.add(...loose.map(({ group }) => group));
  place.add(row);
  const mirrored = place.clone();
  mirrored.scale.y = -1;
  mirrored.traverse((thing) => {
    thing.castShadow = false;
  });
  const floor = new Mesh(
    new PlaneGeometry(6000, 3000),
    new MeshStandardMaterial({
      color: "#05090f",
      roughness: 0.6,
      metalness: 0.2,
      transparent: true,
      opacity: 0.86,
      envMapIntensity: 0.2,
    }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  const sun = new DirectionalLight("#fff0df", 0.9);
  sun.position.set(-0.8, 0.7, 1);
  const rim = new DirectionalLight("#a9c8f0", 1.6);
  rim.position.set(1, 0.4, -0.8);
  const spot = new SpotLight("#fff3e4", 3, 0, 0.3, 0.9, 0);
  spot.position.set(-height * 0.9, height * 1.6, height * 1.5);
  spot.target.position.set(0, height * 0.3, 0);
  spot.castShadow = true;
  spot.shadow.mapSize.set(2048, 2048);
  spot.shadow.bias = -0.0004;
  spot.shadow.normalBias = 0.05;
  spot.shadow.camera.near = height * 0.4;
  spot.shadow.camera.far = height * 5;
  const fog = new Fog("#04080d");
  scene.fog = fog;
  scene.add(place, mirrored, floor, sun, rim, spot, spot.target);

  let frame = 0;
  let before = 0;
  let since = 0;
  let turn = -2.4;
  let goal = -0.45;
  let moves = false;
  let isSeen = true;
  /** 0 is a whole rocket, 1 is all pieces in a row on the floor. */
  let apart = 0;
  let wanted = 0;
  let standing: Standing = { x: 0, ground: 0, metre: 1, wide: 0, high: 0 };
  const tallest = Math.max(...loose.map(({ height: tall }) => tall), 1);
  const widest = Math.max(...loose.map(({ width: wide }) => wide), 0);
  // The names below need some room too.
  const gap = Math.max(widest * 0.55, tallest * 0.085);
  /** An open nose cone needs the room of its two halves as well. */
  const roomOf = (one: Loose) => one.width * (one.halves ? 2.9 : 1);
  const total =
    loose.reduce((sum, one) => sum + roomOf(one), 0) + gap * (loose.length - 1);
  let edge = -total / 2;
  const goals = loose.map((one) => {
    const x = edge + roomOf(one) / 2;
    edge += roomOf(one) + gap;
    return x;
  });

  /** First straight up, so you see the order. Then each piece flies to its own place. */
  function arrange() {
    const isWhole = apart < 0.001;
    const copies = [place, mirrored];
    for (const copy of copies) {
      copy.children[0].visible = isWhole;
      copy.children[2].visible = !isWhole;
    }
    const free = ease(apart / 0.4);
    loose.forEach((one, i) => {
      const late = (loose.length - 1 - i) * 0.05;
      const go = ease((apart - 0.36 - late) / (0.64 - loose.length * 0.05));
      const wide = ease((apart - 0.78) / 0.22);
      const lifted = one.y + free * one.piece * height * 0.035;
      const out = one.x * (1 + free * 0.5);
      for (const copy of copies) {
        const group = copy.children[2].children[i];
        group.position.set(
          out + (goals[i] - out) * go,
          // On its way it passes over the pieces that already stand there.
          lifted * (1 - go) + Math.sin(go * Math.PI) * height * 0.04,
          Math.sin(go * Math.PI) * height * 0.09,
        );
        if (!one.halves) continue;
        group.children[0].position.x = -one.width * 0.86 * wide;
        group.children[1].position.x = one.width * 0.86 * wide;
      }
    });
    // The figure keeps standing beside what is on the right.
    const from = width / 2 + Math.max(1.4, height * 0.045);
    const to = total / 2 + Math.max(1.2, tallest * 0.04);
    for (const copy of copies) copy.children[1].position.x = from + (to - from) * apart;
  }

  function aim() {
    const { x, ground, metre, wide, high } = standing;
    const [across, tall] = [canvas.clientWidth, canvas.clientHeight];
    if (!across || !tall) return;
    const row = loose.length
      ? Math.min(high / tallest, wide / (total + tallest * 0.12))
      : metre;
    const now = 1 / (1 / metre + (1 / row - 1 / metre) * ease(apart));
    const seen = tall / now;
    camera.aspect = across / tall;
    camera.position.set((across / 2 - x) / now, (ground - tall / 2) / now, seen * DEEP);
    camera.near = seen * DEEP * 0.4;
    camera.far = seen * DEEP + 1500;
    fog.near = seen * DEEP + 20;
    fog.far = seen * DEEP + seen * 1.4;
    camera.updateProjectionMatrix();
    onApart?.(
      loose.map(({ piece }, i) => ({ piece, x: goals[i] * now })),
      clamp((apart - 0.8) / 0.2),
    );
  }

  function draw(now: number) {
    frame = 0;
    const seconds = Math.min((now - before) / 1000, 0.05);
    before = now;
    since += seconds;
    if (moves && since > 2.2) goal += seconds * 0.16;
    if (moves) turn += (goal - turn) * (1 - Math.exp(-seconds * 3.2));
    else turn = goal;
    if (apart !== wanted) {
      const step = seconds / 2.4;
      apart = moves
        ? clamp(
            apart + Math.sign(wanted - apart) * Math.min(step, Math.abs(wanted - apart)),
          )
        : wanted;
      arrange();
      aim();
    }
    rocket.rotation.y = mirrored.children[0].rotation.y = turn;
    // Loose pieces turn too, but not while they still have to come apart.
    const own = turn * ease(apart / 0.3);
    for (const copy of [row, mirrored.children[2]]) {
      for (const child of copy.children) child.rotation.y = own;
    }
    renderer!.render(scene, camera);
    if ((moves || apart !== wanted) && isSeen && !document.hidden) schedule();
  }
  function schedule() {
    if (frame) return;
    frame = requestAnimationFrame(draw);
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

  return {
    fit(next: Standing) {
      standing = next;
      const [wide, high] = [canvas.clientWidth, canvas.clientHeight];
      if (!wide || !high) return;
      renderer.setPixelRatio(
        Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(3_600_000 / (wide * high))),
      );
      renderer.setSize(wide, high, false);
      aim();
      wake();
    },
    move(allowed: boolean) {
      moves = allowed;
      wake();
    },
    /** Takes the rocket apart, or puts it together again. */
    apart(value: boolean) {
      wanted = loose.length && value ? 1 : 0;
      wake();
    },
    turn(by: number) {
      goal += by;
      since = -3;
      wake();
    },
    stop() {
      cancelAnimationFrame(frame);
      watch.disconnect();
      document.removeEventListener("visibilitychange", wake);
      clear(scene);
      scene.environment?.dispose();
      renderer.dispose();
    },
  };
}
