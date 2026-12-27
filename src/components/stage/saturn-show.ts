import { Euler, Group, PointLight, Quaternion, Vector3 } from "three";
import { burn, makeVapour } from "../shuttle/fire";
import { Astronaut, type Stance } from "./astronaut";
import { Burst } from "./burst";
import { Flame } from "./flame";
import { clamp, during, groupIn, Kit, mix, Spotlight } from "./kit";
import { FOOT, Lander } from "./lander";
import { moonHeight, MoonGround } from "./moon";
import { pose } from "./paths";
import { SaturnModel } from "./saturn-model";
import type { Moment, Show, Tag } from "./story-stage";

/** Where the lander stands inside the rocket, and where its top meets the other craft. */
const BED = 84.7;
const DOCK = BED + 6.42;

const base = {
  x: 0,
  y: 0,
  wide: 46,
  high: 122,
  lift: 0,
  swing: 0,
  turn: pose(-16, 0, 3),
  /** The height in the rocket that stands still in the picture. */
  pivot: 50,
  fireOne: 0,
  fireTwo: 0,
  fireThree: 0,
  thin: 0,
  vapour: 0,
  /** How far each part has come loose: 0 is attached. */
  one: 0,
  tower: 0,
  two: 0,
  three: 0,
  petals: 0,
  /** The craft of the crew: metres ahead, half a turn, and away from the lander. */
  ahead: 0,
  around: 0,
  leave: 0,
  legs: 0,
  ladder: 0,
  descent: 0,
  /** Height above the Moon, and how clearly it shows. */
  above: 60,
  moon: 0,
  dust: 0,
  /** Neil Armstrong on his way down: 0 is on the platform, 1 stands on the Moon. */
  climb: -1,
  quote: 0,
  sway: 0,
};
type SaturnMoment = typeof base;

const flown = { ...base, one: 1, tower: 1, thin: 1 };
const upper = { ...flown, two: 1, pivot: 86, high: 33, wide: 44 };
const free = { ...upper, three: 1, petals: 1 };

export const saturnMoments: Record<string, (p: number) => SaturnMoment> = {
  parts: () => ({ ...base, y: 50 - 55.5 }),
  "lift-off": (p) => {
    const fire = clamp((p - 0.1) / 0.12);
    return {
      ...base,
      y: 50 - 72 + 14 * during(p, 0.28, 1),
      high: 142,
      wide: 60,
      turn: pose(-16 + 28 * during(p, 0, 1), 0, 3),
      fireOne: fire,
      sway: 0.16 * fire,
    };
  },
  sound: (p) => ({
    ...base,
    y: -9,
    high: 142,
    wide: 66,
    turn: pose(12 + 14 * p, 9 * during(p, 0, 0.8), 3),
    fireOne: 1,
    thin: 0.08 + 0.08 * p,
    vapour: during(p, 0.2, 0.5) * (1 - during(p, 0.72, 0.95)),
    sway: 0.2,
  }),
  pressure: (p) => ({
    ...base,
    y: -9,
    high: 142,
    wide: 78,
    turn: pose(26 + 14 * p, 9 + 12 * during(p, 0, 0.8), 2),
    fireOne: 1,
    thin: 0.18 + 0.24 * p,
    vapour: 0.85 * during(p, 0.12, 0.45) * (1 - during(p, 0.75, 1)),
    sway: 0.4,
  }),
  "first-stage": (p) => ({
    ...base,
    pivot: 50 + 22 * during(p, 0.2, 0.7),
    x: -2,
    y: -8 + 10 * during(p, 0.2, 0.7),
    high: 142 - 14 * during(p, 0.3, 0.8),
    wide: 78,
    turn: pose(40 + 14 * p, 21 + 10 * p, 1),
    fireOne: 1 - clamp((p - 0.1) / 0.06),
    thin: 0.5 + 0.5 * during(p, 0, 0.3),
    one: clamp((p - 0.18) / 0.62),
    fireTwo: clamp((p - 0.34) / 0.08),
    tower: clamp((p - 0.62) / 0.34),
    sway: 0.3,
  }),
  "second-stage": (p) => ({
    ...flown,
    pivot: 72 + 14 * during(p, 0.2, 0.7),
    x: -1,
    y: 2,
    high: 92 - 38 * during(p, 0.12, 0.8),
    wide: 66 - 14 * during(p, 0.12, 0.8),
    turn: pose(54 + 16 * p, 31 + 30 * during(p, 0.1, 1), 0),
    fireTwo: 1 - clamp((p - 0.1) / 0.06),
    two: clamp((p - 0.18) / 0.66),
    fireThree: clamp((p - 0.4) / 0.08),
    sway: 0.3,
  }),
  orbit: (p) => ({
    ...upper,
    turn: pose(70 + 46 * p, 61 + 27 * during(p, 0, 0.5), 5 * Math.sin(p * 3)),
    fireThree: 1 - clamp((p - 0.12) / 0.1),
    y: 2.5,
    sway: 1,
  }),
  "to-the-moon": (p) => ({
    ...upper,
    turn: pose(116 + 14 * p, 88 - 4 * p, 4 - 4 * p),
    y: 2,
    x: 2 + 1.5 * p,
    high: 35,
    wide: 48,
    fireThree: clamp((p - 0.12) / 0.1),
    sway: 0.4,
  }),
  lander: (p) => {
    // The panels fly off, the crew turns round, docks, and pulls the lander out.
    const back = during(p, 0.48, 0.64);
    return {
      ...upper,
      turn: pose(130 + 8 * p, 84, 14 * during(p, 0, 0.4)),
      pivot: 86 + 9 * during(p, 0, 0.4),
      y: 1.5,
      high: mix(35, 28, during(p, 0.05, 0.5)),
      wide: mix(48, 42, during(p, 0.05, 0.5)),
      petals: clamp((p - 0.1) / 0.4),
      ahead: 14 * during(p, 0.08, 0.32) * (1 - back),
      around: during(p, 0.24, 0.5),
      three: 0.42 * during(p, 0.7, 1),
      sway: 0.5,
    };
  },
  moon: (p) => {
    const down = clamp((p - 0.28) / 0.44);
    return {
      ...free,
      turn: pose(
        138 + 262 * during(p, 0, 0.36),
        84 * (1 - during(p, 0, 0.36)),
        14 * (1 - during(p, 0, 0.36)),
      ),
      pivot: mix(95, BED + 3.4, during(p, 0, 0.3)),
      x: -0.4,
      y: mix(1.5, -1.6, during(p, 0.1, 0.6)),
      high: mix(28, 14, during(p, 0.06, 0.6)),
      wide: mix(42, 16, during(p, 0.06, 0.6)),
      around: 1,
      leave: during(p, 0.02, 0.34),
      legs: during(p, 0.14, 0.3),
      ladder: during(p, 0.26, 0.38),
      descent: clamp((p - 0.24) / 0.08) * (1 - clamp((p - 0.71) / 0.02)),
      above: 48 * (1 - down) ** 1.7,
      moon: during(p, 0.16, 0.34),
      dust: 5.6 * clamp((p - 0.5) / 0.42),
      lift: 0.075 * during(p, 0.1, 0.5),
      sway: 0.35 * (1 - during(p, 0.5, 0.7)),
    };
  },
  step: (p) => ({
    ...free,
    turn: pose(400 + 8 * during(p, 0, 0.5), 0, 0),
    pivot: BED + mix(3.4, 1.9, during(p, 0, 0.25)),
    x: mix(-0.4, -1.1, during(p, 0, 0.4)),
    y: mix(-1.6, -2, during(p, 0, 0.25)),
    high: mix(14, 8.6, during(p, 0, 0.36)),
    wide: mix(16, 9.4, during(p, 0, 0.36)),
    around: 1,
    leave: 1,
    legs: 1,
    ladder: 1,
    above: 0,
    moon: 1,
    dust: 6,
    lift: 0.07,
    climb: during(p, 0.02, 0.1) - 1 + clamp((p - 0.08) / 0.6),
    quote: clamp((p - 0.66) / 0.24),
  }),
};

const standing: Stance = {
  hips: [0.06, 0.02],
  knees: [0.12, 0.08],
  arms: [0.32, 0.26],
  elbows: [0.7, 0.62],
  wide: 0.24,
  lean: 0.08,
};

export function makeSaturnShow(): Show {
  const kit = new Kit();
  const scene = new Group();
  const model = new SaturnModel(kit);
  const lander = new Lander(kit);
  const rig = groupIn(scene);
  const body = groupIn(rig);
  body.add(
    model.first,
    model.second,
    model.third,
    model.cover,
    model.craft,
    model.tower,
    lander.group,
  );

  const one = new Flame({
    fuel: "kerosene",
    radius: 5.6,
    long: 78,
    jets: { count: 4, ring: 3.95, size: 1.75, middle: true },
    sleeve: 9,
  });
  one.mesh.position.y = 0.1;
  model.first.add(one.mesh);
  const two = new Flame({
    fuel: "hydrogen",
    radius: 3.9,
    long: 44,
    jets: { count: 4, ring: 2.65, size: 1, middle: true },
  });
  two.mesh.position.y = 39;
  model.second.add(two.mesh);
  const three = new Flame({ fuel: "hydrogen", radius: 1.05, long: 21 });
  three.mesh.position.y = 69.2;
  model.third.add(three.mesh);
  const escape = new Flame({ fuel: "solid", radius: 0.6, long: 9 });
  escape.mesh.position.y = 104.5;
  model.tower.add(escape.mesh);
  const descent = new Flame({ fuel: "faint", radius: 0.75, long: 7 });
  descent.mesh.position.y = 0.52;
  lander.group.add(descent.mesh);
  const light = new PointLight("#ffad5e", 0, 150, 1.5);
  light.position.set(0, -9, 6);
  model.first.add(light);
  const vapour = makeVapour();
  vapour.scale.set(24, 34, 24);
  vapour.position.y = 100;
  model.craft.add(vapour);

  const moon = groupIn(scene);
  const ground = new MoonGround();
  const dust = new Burst({
    count: 300,
    seed: 1969,
    colour: "#c9c3b8",
    dark: "#5d5953",
    speed: (next) => [5 + next() * 22, 0.1 + next() * 1.1],
    size: (next) => [0.5 + next() * 1.3, 1.5],
    life: 5.2,
    gravity: 0.25,
    ring: 1.4,
    thick: 0.26,
  });
  dust.mesh.position.y = 0.15;
  const neil = new Astronaut(kit);
  moon.add(ground.group, dust.mesh);

  const spot = new Spotlight({
    first: [model.first],
    second: [model.second],
    third: [model.third],
    ship: [model.cover, model.craft, model.tower],
  });
  lander.group.add(neil.group);

  /** Down the ladder with his face to it, a small jump, and then a step to the side. */
  function walk(climb: number) {
    const { group } = neil;
    group.visible = climb > -0.99;
    if (!group.visible) return;
    group.scale.setScalar(1);
    const ladder = clamp(climb / 0.72);
    const [, y, z] = Lander.ladderAt(mix(0.02, 0.94, ladder));
    const steps = ladder * 8;
    const beat = Math.sin(steps * Math.PI);
    if (climb < 0.74) {
      group.position.set(0, Math.max(y - 0.02, FOOT.y), z + 0.16);
      group.rotation.set(-0.32, Math.PI, 0);
      neil.stand({
        hips: [0.5 + 0.4 * beat, 0.5 - 0.4 * beat],
        knees: [0.75 + 0.45 * beat, 0.75 - 0.45 * beat],
        arms: [1.75 - 0.35 * beat, 1.75 + 0.35 * beat],
        elbows: [0.75, 0.75],
        wide: 0.06,
        lean: 0.05,
      });
      return;
    }
    // On the foot of the leg he turns, and then steps onto the ground.
    const turn = during(climb, 0.74, 0.84);
    const step = during(climb, 0.84, 1);
    const stride = Math.sin(Math.PI * step);
    const x = 1.25 * step;
    const far = FOOT.r + 0.2 + 0.35 * step;
    const low = moonHeight(x, far);
    group.position.set(x, mix(FOOT.y, low, during(step, 0.2, 0.7)), far);
    group.rotation.set(-0.32 * (1 - turn), Math.PI - (Math.PI - 0.55) * turn, 0);
    neil.stand({
      hips: [mix(0.4, 0.06, turn) + 0.75 * stride, mix(0.4, 0.02, turn) - 0.2 * stride],
      knees: [mix(0.6, 0.12, turn) + 0.55 * stride, mix(0.6, 0.08, turn) + 0.12 * stride],
      arms: [mix(1.75, 0.32, turn) - 0.2 * stride, mix(1.75, 0.26, turn) + 0.4 * stride],
      elbows: standing.elbows,
      wide: mix(0.06, standing.wide, turn),
      lean: standing.lean,
    });
  }

  return {
    scene,
    far: 1500,
    shade: 80,
    moment: (state, p) => saturnMoments[state](p) as unknown as Moment,
    pick: (chosen, strength) => spot.pick(chosen, strength),
    sunAt(view) {
      // Low over the horizon of the Moon, as in the morning when they landed.
      const m = view as unknown as SaturnMoment;
      return [mix(-46, -52, m.moon), mix(42, 21, m.moon), mix(56, 34, m.moon)];
    },
    pose(view, now) {
      const m = view as unknown as SaturnMoment;
      const seconds = now / 1000;
      const wave = (speed: number, shift = 0) =>
        Math.sin(seconds * speed + shift) * m.sway;
      rig.quaternion
        .copy(m.turn)
        .premultiply(
          new Quaternion().setFromEuler(
            new Euler(wave(0.43) * 0.014, wave(0.27, 1) * 0.03, wave(0.37, 2) * 0.014),
          ),
        );
      body.position.y = -m.pivot;

      model.first.visible = m.one < 0.99;
      model.first.position.set(
        -5 * m.one ** 2,
        -8 * clamp(m.one * 4) - 118 * m.one ** 2,
        -22 * m.one ** 2,
      );
      model.first.rotation.set(-0.1 * m.one, 0.2 * m.one, 0.2 * m.one ** 1.5);
      model.second.visible = m.two < 0.99;
      model.second.position
        .set(-6 * m.two ** 2, -66 * m.two ** 1.9, -30 * m.two ** 2)
        .applyQuaternion(rig.quaternion.clone().invert());
      model.second.position.y -= 9 * clamp(m.two * 4);
      model.second.rotation.set(-0.08 * m.two, 0.2 * m.two, 0.24 * m.two ** 1.5);
      model.tower.visible = m.tower < 0.99;
      model.tower.position.set(14 * m.tower ** 2, 64 * m.tower ** 1.5, -6 * m.tower);
      model.tower.rotation.z = -0.5 * m.tower ** 2;
      model.third.visible = m.three < 0.97;
      model.third.position
        .set(-2 * m.three, -9 * m.three, -150 * m.three ** 1.5)
        .applyQuaternion(rig.quaternion.clone().invert());
      model.third.position.y -= 9 * clamp(m.three * 4);
      model.open(m.petals);

      // Before docking the craft flies ahead; afterwards it sits nose down on the lander.
      const { craft } = model;
      const nose = 101.85;
      const middle = 97;
      const goal = DOCK + (nose - middle) + 0.1;
      const y = mix(middle, goal, m.around) + m.ahead;
      const turn = Math.PI * m.around;
      craft.rotation.set(turn, 0, 0);
      craft.position.set(0, y - middle * Math.cos(turn), -middle * Math.sin(turn));
      craft.visible = m.leave < 0.99;
      if (m.leave > 0) {
        craft.position.y += 5 * m.leave + 38 * m.leave ** 2;
        craft.position.x += 24 * m.leave ** 2;
      }

      lander.group.visible = m.petals > 0.01;
      lander.group.position.y = BED;
      lander.unfold(m.legs, m.ladder);

      one.burn(m.fireOne, seconds, m.thin);
      two.burn(m.fireTwo, seconds, 0.55);
      three.burn(m.fireThree, seconds, 0.8);
      escape.burn(clamp(m.tower * 14) * clamp((0.7 - m.tower) * 6), seconds, 0.5);
      const gap = Math.max(m.above + 0.5, 0.4);
      descent.burn(m.descent, seconds, 0.75, Math.min(1, gap / 7));
      light.intensity = 5200 * m.fireOne * (0.95 + 0.05 * Math.sin(seconds * 29));
      burn(vapour, m.vapour * (0.9 + 0.1 * Math.sin(seconds * 8)), seconds * 0.4);

      moon.visible = m.moon > 0.004;
      // It comes up from below the edge of the picture.
      moon.position.y = BED - m.pivot - m.above - 90 * (1 - m.moon) ** 2;
      dust.set(m.dust, clamp(1 - (m.dust - 3.4) / 2.2) * 0.9);
      walk(m.climb);
    },
    tags(view): Tag[] {
      const m = view as unknown as SaturnMoment;
      const on = (x: number, y: number, z = 0) =>
        new Vector3(x, y, z).applyMatrix4(body.matrixWorld);
      const inside = (group: Group, y: number) =>
        new Vector3(0, y, 0).applyMatrix4(group.matrixWorld);
      return [
        {
          text: "First stage falls away",
          at: inside(model.first, 24),
          seen: clamp(m.one * 6 - 0.8) * clamp((0.8 - m.one) * 5),
          by: [-90, 30],
        },
        {
          text: "Escape tower",
          at: inside(model.tower, 105),
          seen: clamp(m.tower * 12) * clamp((0.75 - m.tower) * 6),
          by: [-70, -20],
        },
        {
          text: "Second stage falls away",
          at: inside(model.second, 55),
          seen: clamp(m.two * 6 - 0.8) * clamp((0.8 - m.two) * 5),
          by: [-90, 30],
        },
        {
          text: "Lander",
          at: on(0, BED + 3.5),
          seen: clamp(m.petals * 4 - 2.6) * (1 - clamp(m.moon * 4)) * (1 - m.leave),
          by: [30, 120],
        },
        {
          text: "The crew's spacecraft",
          at: inside(model.craft, 97),
          seen: clamp(m.petals * 4 - 2) * clamp(1 - m.leave * 2.4),
          by: [-20, -110],
        },
        {
          text: "Ladder",
          at: inside(lander.group, 0).add(
            new Vector3(...Lander.ladderAt(0.62)).applyQuaternion(rig.quaternion),
          ),
          seen: clamp(m.ladder * 3 - 2) * (m.climb > -0.98 ? 0 : 1),
          by: [92, -30],
        },
        {
          text: "“That's one small step for a man, one giant leap for mankind.”",
          at: on(1.6, BED + 3.9, 5.2),
          seen: m.quote,
          by: [28, -40],
          isQuote: true,
        },
      ];
    },
  };
}
