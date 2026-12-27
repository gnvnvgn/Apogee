import {
  Euler,
  Group,
  type MeshStandardMaterial,
  PointLight,
  Quaternion,
  Vector3,
} from "three";
import { burn, makeCushion, makePlume, makeVapour } from "../shuttle/fire";
import { Burst } from "./burst";
import { FalconModel, FEET, SPLIT } from "./falcon-model";
import { Flame } from "./flame";
import { LandingSite } from "./ground";
import { clamp, during, groupIn, Kit, mix, Spotlight } from "./kit";
import { placeUpper, pose } from "./paths";
import type { Moment, Show, Tag } from "./story-stage";

/** The point of the first stage that everything turns around, from its engines. */
const MIDDLE = 22;

const base = {
  x: 0,
  y: 0,
  wide: 36,
  high: 77,
  lift: 0,
  swing: 0,
  turn: pose(-14, 0, 3),
  /** All nine engines, three of them, and one. */
  nine: 0,
  three: 0,
  one: 0,
  thin: 0,
  upX: 0,
  upY: 0,
  upZ: 0,
  upLean: 0,
  upFire: 0,
  vapour: 0,
  jets: 0,
  heat: 0,
  soot: 0,
  fins: 0,
  /** How hard the fins work, and which way they push right now. */
  steer: 0,
  aim: 0,
  legs: 0,
  /** Height of the feet above the ground. */
  above: 500,
  ground: 0,
  dust: 0,
  sway: 0,
};
type FalconMoment = typeof base;

const back = { ...base, upX: 420, upY: 900, upZ: -9000, upLean: 38, thin: 0.8 };

export const falconMoments: Record<string, (p: number) => FalconMoment> = {
  parts: () => ({ ...base, y: MIDDLE - 35 }),
  "lift-off": (p) => {
    const fire = clamp((p - 0.12) / 0.12);
    return {
      ...base,
      y: -19 + 10 * during(p, 0.25, 1),
      high: 90,
      wide: 42,
      turn: pose(-14 + 26 * during(p, 0, 1), 0, 3),
      nine: fire,
      sway: 0.25 * fire,
    };
  },
  pressure: (p) => {
    const act = during(p, 0.12, 0.7);
    return {
      ...base,
      y: -9 - 2 * act,
      high: 92,
      wide: 46,
      turn: pose(12 + 22 * p, 14 * act, 2),
      nine: 1,
      thin: 0.12,
      vapour: act * (1 - 0.35 * during(p, 0.75, 1)),
      sway: 0.55,
    };
  },
  separation: (p) => {
    const cut = 1 - clamp((p - 0.12) / 0.06);
    const gap = during(p, 0.22, 0.44);
    const race = clamp((p - 0.46) / 0.54);
    return {
      ...base,
      turn: pose(34 + 12 * p, mix(14, 28, during(p, 0.35, 1)), 1),
      x: -2 - 5 * during(p, 0.4, 1),
      y: -11 - 17 * during(p, 0.3, 1),
      high: 92 + 34 * during(p, 0.2, 0.8),
      wide: 46 + 20 * during(p, 0.2, 0.8),
      nine: cut,
      thin: 0.8,
      upY: 12 * gap + 11 * race + 32 * race ** 2,
      upX: 13 * race ** 2,
      upZ: -170 * race ** 2.4,
      upLean: 16 * race,
      upFire: clamp((p - 0.44) / 0.08),
      sway: 0.3,
    };
  },
  turn: (p) => {
    const far = clamp(p / 0.55);
    // Cold gas swings the stage round. Only then do three engines light.
    const round = during(p, 0.06, 0.52);
    const fire = clamp((p - 0.54) / 0.08) * (1 - clamp((p - 0.94) / 0.05));
    return {
      ...base,
      turn: pose(46 + 40 * p, mix(28, -112, round), 10 * round),
      x: -7 + 7 * round + 5 * during(p, 0.55, 1),
      y: -28 + 30 * round,
      high: 88,
      wide: 74,
      thin: 1,
      upX: mix(13, 480, far),
      upY: mix(55, 720, far),
      upZ: mix(-170, -5200, far),
      upLean: mix(16, 38, far),
      upFire: 1 - clamp((p - 0.5) / 0.2),
      jets:
        Math.max(during(p, 0.04, 0.1) - during(p, 0.22, 0.3), 0) +
        Math.max(during(p, 0.34, 0.4) - during(p, 0.5, 0.56), 0),
      three: fire,
      sway: 0.4,
    };
  },
  top: (p) => ({
    ...back,
    turn: pose(86 + 30 * p, mix(-112, -14, during(p, 0.08, 0.8)), 10 - 6 * p),
    x: 0,
    y: 2 + 5 * Math.sin(Math.PI * clamp(p * 1.1)),
    high: 74,
    wide: 58,
    thin: 1,
    fins: during(p, 0.42, 0.74),
    steer: 0.4 * during(p, 0.7, 1),
    aim: 0.8 * Math.sin(p * 9) * during(p, 0.7, 0.8),
    jets: Math.max(during(p, 0.06, 0.12) - during(p, 0.24, 0.32), 0),
    sway: 0.6,
  }),
  "re-entry": (p) => {
    const fire = clamp((p - 0.14) / 0.08) * (1 - clamp((p - 0.66) / 0.06));
    return {
      ...back,
      turn: pose(116 + 26 * p, -14 + 9 * p + 4 * Math.sin(p * 11), 4),
      y: 5,
      high: 78,
      wide: 44,
      thin: 0.55 - 0.35 * p,
      fins: 1,
      steer: 1,
      aim: Math.sin(p * 11 + 0.9) * during(p, 0.1, 0.3),
      heat: 0.45 * during(p, 0.05, 0.3) + 0.55 * during(p, 0.62, 0.84),
      soot: during(p, 0.2, 0.85),
      three: fire,
      sway: 0.7,
    };
  },
  landing: (p) => {
    const near = during(p, 0, 0.72);
    const fire = clamp((p - 0.1) / 0.08) * (1 - clamp((p - 0.74) / 0.04));
    return {
      ...back,
      turn: pose(
        142 + 24 * p,
        mix(-5, 0, during(p, 0.2, 0.68)) + 1.6 * Math.sin(p * 14) * (1 - near),
        3 * (1 - near),
      ),
      x: -1,
      y: mix(8, -3.5, near),
      high: 72,
      wide: 46,
      lift: 0.045,
      thin: 0,
      fins: 1,
      steer: 1 - during(p, 0.7, 0.8),
      aim: Math.sin(p * 14 + 0.8) * (1 - near),
      heat: 0,
      soot: 1,
      one: fire,
      legs: during(p, 0.4, 0.62),
      above: mix(330, 0, 1 - (1 - clamp(p / 0.74)) ** 2.2),
      ground: during(p, 0, 0.2),
      dust: 3.2 * clamp((p - 0.6) / 0.34),
      sway: 0.7 * (1 - during(p, 0.66, 0.76)),
    };
  },
};

export function makeFalconShow(): Show {
  const kit = new Kit();
  const scene = new Group();
  const model = new FalconModel(kit);
  const rig = groupIn(scene);
  const body = groupIn(rig);
  body.position.y = -MIDDLE;
  body.add(model.first);
  const upperRig = groupIn(scene);
  upperRig.add(model.upper);

  const nine = new Flame({
    fuel: "kerosene",
    radius: 2.45,
    long: 48,
    jets: { count: 8, ring: 1.27, size: 0.46, middle: true },
  });
  const three = new Flame({
    fuel: "kerosene",
    radius: 1.5,
    long: 27,
    jets: { count: 2, ring: 1.27, size: 0.46, middle: true },
  });
  const one = new Flame({ fuel: "kerosene", radius: 0.62, long: 19 });
  for (const { mesh } of [nine, three, one]) {
    mesh.position.y = 0.1;
    model.first.add(mesh);
  }
  const upperFlame = new Flame({ fuel: "kerosene", radius: 1.35, long: 26 });
  upperFlame.mesh.position.y = SPLIT - 3.5;
  model.upper.add(upperFlame.mesh);
  const light = new PointLight("#ffb066", 0, 95, 1.5);
  light.position.set(0, -5, 3);
  model.first.add(light);

  const vapour = makeVapour();
  vapour.scale.set(17, 22, 17);
  vapour.position.y = 69.5;
  model.upper.add(vapour);
  const shield = makeCushion();
  shield.rotation.x = -Math.PI / 2;
  shield.scale.set(3.6, 3.6, 5);
  shield.position.y = 2.4;
  const wake = makePlume("#ff9d5c", "#ff4a1c", { flare: 1.8, soft: 2.2 });
  wake.rotation.x = Math.PI;
  wake.scale.set(5.6, 46, 5.6);
  wake.position.y = 0;
  model.first.add(shield, wake);
  const jets = [
    [1, 46.4],
    [-1, 46.4],
  ].map(([side, y]) => {
    const jet = makePlume("#ffffff", "#dfeaf4", { flare: 3, soft: 0.8, solid: true });
    jet.scale.set(1, 11, 1);
    jet.position.set(side * 1.9, y, 0);
    jet.rotation.z = side * (Math.PI / 2 - 0.25);
    model.first.add(jet);
    return jet;
  });

  const site = new LandingSite(43);
  const dust = new Burst({
    count: 260,
    seed: 41,
    colour: "#b9ada0",
    dark: "#4c4642",
    speed: (next) => [9 + next() * 26, 0.5 + next() * 4],
    size: (next) => [2.4 + next() * 4, 4.2],
    life: 4.6,
    gravity: -0.4,
    ring: 5,
    thick: 0.3,
  });
  scene.add(site.group, dust.mesh);
  const spot = new Spotlight({
    first: [model.first],
    second: model.upper.children.filter((_, i) => i < 6),
    nose: model.upper.children.filter((_, i) => i >= 6),
  });
  const soot = model.soot.material as MeshStandardMaterial;

  return {
    scene,
    far: 11_000,
    shade: 48,
    moment: (state, p) => falconMoments[state](p) as unknown as Moment,
    pick: (chosen, strength) => spot.pick(chosen, strength),
    pose(view, now) {
      const m = view as unknown as FalconMoment;
      const seconds = now / 1000;
      const wave = (speed: number, shift = 0) =>
        Math.sin(seconds * speed + shift) * m.sway;
      // The fins turn first; the stage answers a moment later.
      const roll = m.steer * 0.3;
      const [sideways, forwards] = [
        m.aim * 0.42 * m.steer + Math.sin(seconds * 1.15 + 0.9) * roll,
        Math.sin(seconds * 0.83 + 2) * roll * 0.8,
      ];
      rig.quaternion
        .copy(m.turn)
        .premultiply(
          new Quaternion().setFromEuler(
            new Euler(
              wave(0.83, 1.2) * 0.022,
              wave(0.31, 1) * 0.03,
              Math.sin(seconds * 1.15) * m.sway * 0.03,
            ),
          ),
        );
      rig.position.set(0, 0, 0);
      rig.updateMatrixWorld();
      model.upper.visible = m.upZ > -6000;
      placeUpper(upperRig, rig, m, MIDDLE, 40, 14);

      nine.burn(m.nine, seconds, m.thin);
      three.burn(m.three, seconds, m.thin);
      const height = Math.max(m.above + FEET - 0.4, 0.5);
      one.burn(m.one, seconds, m.thin, Math.min(1, height / 19 + 0.12));
      upperFlame.burn(m.upFire, seconds, 0.9, 1.2);
      light.intensity = 1500 * Math.max(m.nine, m.three * 0.7, m.one * 0.55);
      burn(vapour, m.vapour * (0.9 + 0.1 * Math.sin(seconds * 9)), seconds * 0.4);
      burn(shield, m.heat * 0.7, seconds);
      burn(wake, m.heat * 0.42, seconds);
      jets.forEach((jet, i) => burn(jet, i ? 0 : m.jets * 0.55, seconds));

      // Each pair of fins on opposite sides works together.
      model.setFins(m.fins, [
        sideways + forwards,
        sideways - forwards,
        -sideways - forwards,
        -sideways + forwards,
      ]);
      model.setLegs(m.legs);
      soot.opacity = m.soot;
      model.soot.visible = m.soot > 0.01;

      site.group.position.y = -MIDDLE - FEET - m.above;
      site.set(m.ground, m.one * clamp(1 - m.above / 90));
      dust.mesh.position.y = site.group.position.y + 0.3;
      dust.set(m.dust, 0.9);
    },
    tags(view): Tag[] {
      const m = view as unknown as FalconMoment;
      const on = (x: number, y: number, z = 0) =>
        new Vector3(x, y - MIDDLE, z).applyMatrix4(rig.matrixWorld);
      return [
        {
          text: "Second stage goes on to orbit",
          at: new Vector3(0, 52, 0).applyMatrix4(upperRig.matrixWorld),
          seen: m.upFire * clamp((m.upY - 18) / 20) * clamp((m.upZ + 4000) / 1500),
          by: [-70, 40],
        },
        {
          text: "Grid fins steer",
          at: on(0, 44.6),
          seen: clamp(m.fins * 3 - 2) * clamp(m.steer * 2),
          by: [86, -34],
        },
        {
          text: "Three engines burn",
          at: on(0, 1),
          seen: m.three * m.fins,
          by: [84, 30],
        },
        {
          text: "Landing legs",
          at: on(0, -1).add(new Vector3(6.5, 0, 0)),
          seen: clamp(m.legs * 3 - 2),
          by: [60, -46],
        },
      ];
    },
  };
}
