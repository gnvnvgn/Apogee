import {
  AdditiveBlending,
  Euler,
  Group,
  type MeshStandardMaterial,
  PointLight,
  Quaternion,
  Vector3,
} from "three";
import { burn, makeCushion, makePlume } from "../shuttle/fire";
import { Burst } from "./burst";
import { Canopy } from "./canopy";
import { ElectronModel, SPLIT } from "./electron-model";
import { Flame } from "./flame";
import { Helicopter } from "./helicopter";
import { clamp, during, groupIn, Kit, mix, Rope, Spotlight } from "./kit";
import { placeUpper, pose } from "./paths";
import type { Moment, Show, Tag } from "./story-stage";
import { heightAt, Water } from "./water";

const rad = Math.PI / 180;
/** The point of the first stage that everything turns around, from its engines. */
const MIDDLE = 6.2;
/** From the lines' meeting point down to the stage. */
const RISER = 3.2;

const base = {
  x: 0,
  y: 0,
  wide: 11,
  high: 20,
  lift: 0,
  swing: 0,
  turn: pose(-18, 0, 3),
  fire: 0,
  /** The second stage: how far it is away, how it leans, and its own flame. */
  upX: 0,
  upY: 0,
  upZ: 0,
  upLean: 0,
  upFire: 0,
  thin: 0,
  heat: 0,
  jets: 0,
  soot: 0,
  /** The small parachute: 0 is packed, 1 is out. Then how far it has flown off. */
  drogue: 0,
  drogueOpen: 0,
  drogueGone: 0,
  main: 0,
  mainOpen: 0,
  pull: 0,
  flat: 0,
  heliX: 60,
  heliY: 60,
  heliZ: -10,
  heliNod: 0,
  heliSeen: 0,
  grab: 0,
  /** Height of the water compared with the middle of the stage. */
  sea: -300,
  seaSeen: 0,
  splash: 0,
  afloat: 0,
  sway: 0,
};

type ElectronMoment = typeof base;

const gone = { upX: 420, upY: 700, upZ: -2600, upLean: 38, upFire: 0 };
/** Falling with the engines first. */
const back = { ...base, ...gone, thin: 0.6, soot: 1 };

export const electronMoments: Record<string, (p: number) => ElectronMoment> = {
  parts: () => ({ ...base, y: 0 - (9 - MIDDLE) }),
  "lift-off": (p) => {
    const fire = clamp((p - 0.12) / 0.12);
    return {
      ...base,
      y: -4.2 + 2.6 * during(p, 0.25, 1),
      turn: pose(-18 + 30 * during(p, 0, 1), 0, 3),
      high: 23,
      wide: 12,
      fire,
      sway: 0.25 * fire,
    };
  },
  separation: (p) => {
    // First the engines stop. Then the ring lets go, and only after that a new flame starts.
    const cut = 1 - clamp((p - 0.12) / 0.06);
    const gap = during(p, 0.24, 0.44);
    const race = clamp((p - 0.46) / 0.54);
    return {
      ...base,
      turn: pose(12 + 14 * p, mix(12, 30, during(p, 0.35, 1)), 0),
      x: -0.4 - 1.6 * during(p, 0.4, 1),
      y: -2.4 - 5.5 * during(p, 0.3, 1),
      high: 23 + 9 * during(p, 0.2, 0.8),
      wide: 13 + 5 * during(p, 0.2, 0.8),
      fire: cut,
      thin: 0.75,
      upY: 3.2 * gap + 3 * race + 9 * race ** 2,
      upX: 3.5 * race ** 2,
      upZ: -45 * race ** 2.4,
      upLean: 16 * race,
      upFire: clamp((p - 0.44) / 0.08),
      sway: 0.35,
    };
  },
  top: (p) => {
    // The upper part keeps climbing until it is only a spark. The stage below turns round.
    const far = clamp(p / 0.62);
    const over = during(p, 0.05, 0.42);
    const right = during(p, 0.5, 0.95);
    return {
      ...base,
      turn: pose(26 + 90 * p, 30 + 52 * over - 76 * right, 8 * over),
      x: -1.4 + 1.4 * right,
      y: -3 + 6.4 * during(p, 0, 0.5) - 3.4 * during(p, 0.55, 1),
      high: 26,
      wide: 17,
      thin: 1,
      upX: mix(3.5, 130, far),
      upY: mix(15.2, 190, far),
      upZ: mix(-45, -1500, far),
      upLean: mix(16, 38, far),
      upFire: 1 - clamp((p - 0.6) / 0.25),
      jets:
        Math.max(during(p, 0.04, 0.1) - during(p, 0.2, 0.26), 0) +
        Math.max(during(p, 0.5, 0.56) - during(p, 0.8, 0.88), 0),
      sway: 0.6,
    };
  },
  fall: (p) => ({
    ...back,
    turn: pose(130 + 40 * p, 6 - 14 * during(p, 0.2, 0.9), 6),
    y: 1.5 - 1.2 * p,
    high: 24,
    wide: 14,
    heat: during(p, 0.08, 0.45),
    soot: during(p, 0.1, 0.8),
    sway: 0.5,
  }),
  drogue: (p) => ({
    ...back,
    turn: pose(180 + 30 * p, -8 + 10 * during(p, 0.2, 0.8), 4),
    y: -5.6,
    high: 32,
    wide: 15,
    heat: 0.5 * (1 - during(p, 0, 0.25)),
    drogue: during(p, 0.2, 0.42),
    drogueOpen: during(p, 0.4, 0.62),
    sway: 1,
  }),
  parachute: (p) => ({
    ...back,
    turn: pose(215 + 20 * p, 2, 3),
    y: -5.6 - 3.8 * during(p, 0.25, 0.6),
    high: 32 + 8 * during(p, 0.25, 0.6),
    wide: 15 + 3 * during(p, 0.25, 0.6),
    // The small one lets go and flies off. It pulls the big one out behind it.
    drogue: 1,
    drogueOpen: 1 - 0.55 * during(p, 0.14, 0.4),
    drogueGone: clamp((p - 0.12) / 0.5),
    main: during(p, 0.14, 0.38),
    mainOpen: 0.3 * during(p, 0.38, 0.52) + 0.7 * during(p, 0.56, 0.82),
    sea: -300,
    seaSeen: 0.5 * during(p, 0.5, 1),
    lift: 0.05,
    sway: 0.8,
  }),
  catch: (p) => {
    const caught = during(p, 0.56, 0.72);
    return {
      ...back,
      turn: pose(238 + 12 * p, 2 + 5 * caught, 3),
      x: -0.6,
      y: mix(-12, -18.5, during(p, 0.05, 0.6)),
      high: mix(48, 60, during(p, 0.05, 0.6)),
      wide: mix(22, 27, during(p, 0.05, 0.6)),
      drogue: 1,
      drogueGone: 1,
      main: 1,
      mainOpen: 1 - 0.72 * caught,
      pull: caught,
      heliX: mix(44, 0, during(p, 0, 0.56)) - 5 * during(p, 0.72, 1),
      heliY: 12,
      heliZ: mix(-14, 0, during(p, 0, 0.56)),
      heliNod: 7 * (1 - during(p, 0.35, 0.6)) + 3 * caught,
      heliSeen: 1,
      grab: during(p, 0.5, 0.58),
      sea: -260,
      seaSeen: 0.85,
      lift: 0.06,
      sway: 1,
    };
  },
  sea: (p) => {
    const free = during(p, 0.05, 0.16);
    const down = during(p, 0.12, 0.5);
    const tip = during(p, 0.54, 0.72);
    const dip = during(p, 0.48, 0.54) - during(p, 0.54, 0.64);
    return {
      ...back,
      // It falls over to the right, away from the words.
      turn: pose(250 + 60 * p, 5 * (1 - free) + 88 * tip, 3 * (1 - tip)),
      x: mix(-0.6, -3.4, tip),
      y: mix(-18.5, -5.2, during(p, 0.1, 0.5)) + 3.6 * during(p, 0.56, 0.85),
      high: mix(60, 25, during(p, 0.16, 0.86)),
      wide: mix(27, 19, during(p, 0.16, 0.86)),
      drogue: 1,
      drogueGone: 1,
      main: 1,
      mainOpen: mix(0.28, 1, during(p, 0.1, 0.3)) - 0.25 * tip,
      pull: 1 - free,
      flat: during(p, 0.6, 0.9),
      heliX: -5 - 70 * during(p, 0.14, 0.56),
      heliY: 12 + 26 * during(p, 0.14, 0.56),
      heliZ: -40 * during(p, 0.14, 0.56),
      heliNod: 9 * free,
      heliSeen: 1 - during(p, 0.44, 0.56),
      grab: 1 - during(p, 0.04, 0.08),
      // The engines touch the water first.
      sea: mix(mix(-220, -MIDDLE, down) + 3 * dip, -0.12, tip),
      seaSeen: 1,
      lift: mix(0.06, 0.11, during(p, 0.2, 0.6)) + 0.12 * during(p, 0.6, 0.95),
      splash: 3.4 * clamp((p - 0.49) / 0.42),
      afloat: during(p, 0.6, 0.8),
      sway: 1 - 0.55 * tip,
    };
  },
};

export function makeElectronShow(): Show {
  const kit = new Kit();
  const scene = new Group();
  const model = new ElectronModel(kit);
  const rig = groupIn(scene);
  const body = groupIn(rig);
  body.position.y = -MIDDLE;
  body.add(model.first);
  // The upper part flies on in the world, no matter how the stage below it turns.
  const upperRig = groupIn(scene);
  upperRig.add(model.upper);

  const flame = new Flame({
    fuel: "kerosene",
    radius: 0.72,
    long: 14,
    jets: { count: 8, ring: 0.41, size: 0.14, middle: true },
  });
  flame.mesh.position.y = 0.05;
  model.first.add(flame.mesh);
  const upperFlame = new Flame({ fuel: "kerosene", radius: 0.42, long: 9 });
  upperFlame.mesh.position.y = SPLIT - 0.9;
  model.upper.add(upperFlame.mesh);
  const light = new PointLight("#ffb066", 0, 26, 1.6);
  light.position.set(0, -1.4, 0.8);
  model.first.add(light);

  const shield = makeCushion();
  shield.rotation.x = -Math.PI / 2;
  shield.scale.set(1.25, 1.25, 1.7);
  shield.position.y = 1;
  const wake = makePlume("#ff9d5c", "#ff4a1c", { flare: 1.9, soft: 2.2 });
  wake.rotation.x = Math.PI;
  wake.scale.set(1.9, 14, 1.9);
  wake.position.y = 0.1;
  wake.material.blending = AdditiveBlending;
  model.first.add(shield, wake);
  const heatLight = new PointLight("#ff6a2c", 0, 22, 1.4);
  heatLight.position.set(0, -0.8, 1.4);
  model.first.add(heatLight);

  // Cold gas, near the top of the stage.
  const jets = [1, -1].map((side) => {
    const jet = makePlume("#ffffff", "#dfeaf4", { flare: 3, soft: 0.8, solid: true });
    jet.scale.set(0.35, 3.6, 0.35);
    jet.position.set(side * 0.62, side > 0 ? 11.2 : 2.2, 0);
    jet.rotation.z = side * (Math.PI / 2);
    model.first.add(jet);
    return jet;
  });

  const drogue = new Canopy(1.35, 3.6, 16, (gore, share) =>
    share > 0.44 && share < 0.55 ? undefined : gore % 4 === 0 ? "#e2793a" : "#eceff0",
  );
  const main = new Canopy(6.2, 9.5, 32, (gore, share) => {
    if (share > 0.2 && share < 0.25) return undefined;
    if (share > 0.62 && share < 0.66) return undefined;
    return Math.floor(gore / 2) % 2 ? "#df6f28" : "#eef0f1";
  });
  const drogueRope = new Rope("#dfe3e6", 0.022);
  const mainRope = new Rope("#dfe3e6", 0.035);
  const helicopter = new Helicopter(kit);
  const longLine = new Rope("#c8cdd2", 0.045);
  const hook = groupIn(scene);
  const hookModel = new Rope("#d9a441", 0.12);
  hookModel.pull(new Vector3(0, -0.5, 0), new Vector3(0, 0.6, 0));
  hook.add(hookModel.mesh);
  scene.add(
    drogue.group,
    main.group,
    drogueRope.mesh,
    mainRope.mesh,
    helicopter.group,
    longLine.mesh,
  );

  const sun = new Vector3(-46, 42, 56);
  const water = new Water(1500, new Vector3(-30, 26, -60));
  const drops = new Burst({
    count: 520,
    seed: 91,
    colour: "#ffffff",
    dark: "#a9c6d4",
    speed: (next) => [1 + next() * 5.4, 3 + next() * 10],
    size: (next) => [0.1 + next() * 0.24, 0.12],
    life: 2.5,
    gravity: 9.81,
    ring: 0.8,
    thick: 0.95,
  });
  const mist = new Burst({
    count: 70,
    seed: 17,
    colour: "#f6fbfd",
    dark: "#b9cfda",
    speed: (next) => [0.8 + next() * 3.4, 0.8 + next() * 3.6],
    size: (next) => [0.7 + next() * 1.2, 1.1],
    life: 3.2,
    gravity: 2.4,
    ring: 1,
    thick: 0.34,
  });
  scene.add(water.mesh, drops.mesh, mist.mesh);

  const spot = new Spotlight({
    first: [model.first],
    second: model.upper.children.filter((_, i) => i < 5),
    nose: model.upper.children.filter((_, i) => i >= 5),
  });
  const top = new Vector3();
  const soot = model.soot.material as MeshStandardMaterial;

  const show: Show = {
    scene,
    far: 3200,
    shade: 22,
    sun: [sun.x, sun.y, sun.z],
    moment: (state, p) => electronMoments[state](p) as unknown as Moment,
    pick: (chosen, strength) => spot.pick(chosen, strength),
    pose(view, now) {
      const m = view as unknown as ElectronMoment;
      const seconds = now / 1000;
      const wave = (speed: number, shift = 0) =>
        Math.sin(seconds * speed + shift) * m.sway;
      rig.quaternion
        .copy(m.turn)
        .premultiply(
          new Quaternion().setFromEuler(
            new Euler(
              wave(0.63) * 0.035,
              wave(0.31, 1) * 0.05,
              wave(0.52, 2) * 0.045 +
                (heightAt(5, 0, seconds) - heightAt(-5, 0, seconds)) * 0.1 * m.afloat,
            ),
          ),
        );
      rig.position.set(0, heightAt(0, 0, seconds) * m.afloat, 0);
      rig.updateMatrixWorld();

      model.upper.visible = m.upZ > -2400;
      placeUpper(upperRig, rig, m, MIDDLE);

      flame.burn(m.fire, seconds, m.thin);
      upperFlame.burn(m.upFire, seconds, 0.85, 1.2);
      light.intensity = 130 * m.fire;
      burn(shield, m.heat * 0.95, seconds);
      burn(wake, m.heat * 0.62, seconds);
      heatLight.intensity = 90 * m.heat * (0.92 + 0.08 * Math.sin(seconds * 23));
      model.base.emissiveIntensity = 0.85 * m.heat;
      soot.opacity = m.soot;
      model.soot.visible = m.soot > 0.01;
      jets.forEach((jet) => burn(jet, m.jets * 0.6, seconds));

      top.set(0, SPLIT - MIDDLE - 0.4, 0).applyMatrix4(rig.matrixWorld);
      const lean = new Quaternion().setFromEuler(
        new Euler(wave(0.71, 0.4) * 0.05, 0, wave(0.57, 1.2) * 0.06),
      );

      // The small parachute flies up and away once it is let go.
      const off = m.drogueGone;
      const isDrogue = m.drogue > 0.01 && off < 0.999;
      drogue.group.visible = drogueRope.mesh.visible = isDrogue;
      if (isDrogue) {
        const from = top
          .clone()
          .add(new Vector3(-9 * off ** 1.5, 30 * off ** 1.25, -10 * off ** 2));
        const meet = from
          .clone()
          .add(new Vector3(0, (RISER + 2.6) * m.drogue, 0).applyQuaternion(lean));
        drogue.group.position.copy(meet);
        drogue.group.quaternion
          .copy(lean)
          .multiply(
            new Quaternion().setFromEuler(new Euler(0.5 * off, off * 3, 1.1 * off)),
          );
        drogue.group.scale.setScalar(Math.max(m.drogue, 0.05));
        drogue.set({ open: m.drogueOpen, seconds: seconds * 1.6 });
        // The loose end of the rope trails behind.
        drogueRope.pull(from.clone().add(new Vector3(off * 0.8, off * 1.6, 0)), meet);
      }

      const isMain = m.main > 0.01;
      main.group.visible = mainRope.mesh.visible = isMain;
      const apex = new Vector3();
      if (isMain) {
        const flying = top
          .clone()
          .add(new Vector3(0, RISER * m.main, 0).applyQuaternion(lean));
        const lying = new Vector3(top.x * 0.3 + 4.6, m.sea + 0.12, -8.5);
        const meet = flying.lerp(lying, m.flat);
        main.group.position.copy(meet);
        main.group.quaternion
          .copy(lean)
          .slerp(new Quaternion(), m.flat)
          .multiply(
            new Quaternion().setFromEuler(
              new Euler(0, 0, -1.25 * Math.sin(m.flat * Math.PI) * (1 - m.flat)),
            ),
          );
        main.group.scale.setScalar(mix(0.12, 1, m.main));
        const shape = { open: m.mainOpen, pull: m.pull, flat: m.flat };
        main.set({ ...shape, seconds });
        mainRope.pull(top, meet);
        apex.set(0, main.top(shape), 0).applyQuaternion(main.group.quaternion).add(meet);
      }

      const isHere = m.heliSeen > 0.02;
      helicopter.group.visible = longLine.mesh.visible = hook.visible = isHere;
      if (isHere) {
        // The hook meets the top of the parachute, so the helicopter follows from there.
        const reach = main.top({ open: 1 }) + RISER + SPLIT - MIDDLE;
        helicopter.group.position.set(
          m.heliX,
          reach + m.heliY + 7 + 0.25 * wave(0.9),
          m.heliZ,
        );
        helicopter.group.rotation.set(
          0.03 * wave(0.8),
          2.75,
          m.heliNod * rad * -1 + 0.02 * wave(0.6),
        );
        helicopter.spin(seconds);
        const hang = helicopter.hook
          .clone()
          .applyEuler(helicopter.group.rotation)
          .add(helicopter.group.position);
        const loose = hang
          .clone()
          .add(
            new Vector3(1.6 * (m.heliNod / 7) + 0.4 * wave(1.1), -18.6, 0.3 * wave(0.8)),
          );
        const end = loose.lerp(apex, m.grab);
        longLine.pull(hang, end);
        hook.position.copy(end);
      }

      water.mesh.position.y = m.sea;
      const wet = clamp(m.splash * 6);
      water.set({
        seen: m.seaSeen,
        seconds,
        foam: wet * mix(1, 0.32, clamp(m.splash / 3.2)),
        foamWide: 1.2 + 2.5 * m.splash,
        body: [5.6, 1.2, m.afloat],
      });
      drops.mesh.position.set(0, m.sea, 0);
      mist.mesh.position.copy(drops.mesh.position);
      drops.set(m.splash);
      mist.set(m.splash, 1 - 0.6 * clamp(m.splash / 3.4));
    },
    tags(view): Tag[] {
      const m = view as unknown as ElectronMoment;
      const stageTop = top.clone();
      return [
        {
          text: "Second stage goes on to orbit",
          at: upperRig.position
            .clone()
            .add(new Vector3(0, 0, 0))
            .addScaledVector(
              new Vector3(0, 14, 0).applyQuaternion(upperRig.quaternion),
              1,
            ),
          seen: m.upFire * clamp((m.upY - 5) / 8) * clamp((m.upZ + 1300) / 300),
          by: [-60, 46],
        },
        {
          text: "First stage turns back",
          at: rig.position.clone(),
          seen: clamp(m.upY / 20 - 0.6) * clamp(1 - m.heat * 4) * (m.upZ > -1400 ? 1 : 0),
          by: [-74, 60],
        },
        {
          text: "Heat shield",
          at: new Vector3(0, -MIDDLE + 0.8, 0).applyMatrix4(rig.matrixWorld),
          seen: clamp(m.heat * 2 - 0.8),
          by: [70, -40],
        },
        {
          text: "Drogue",
          at: drogue.group.position.clone().add(new Vector3(0.9, 4.4, 0)),
          seen: clamp(m.drogueOpen * 3 - 2) * clamp(1 - m.drogueGone * 3),
          by: [56, -18],
        },
        {
          text: "Main parachute",
          at: main.group.position.clone().add(new Vector3(5, 12, 0)),
          seen: clamp(m.mainOpen * 4 - 3) * (1 - m.heliSeen) * (1 - m.flat),
          by: [40, 60],
        },
        {
          text: "Hook",
          at: hook.position.clone(),
          seen:
            m.heliSeen *
            clamp(1 - Math.abs(m.heliX) / 14) *
            (1 - clamp(m.grab * 3 - 2) * 0.4),
          by: [64, 18],
        },
      ].map((tag) => ({
        ...tag,
        at: tag.at ?? stageTop,
        by: tag.by as [number, number],
      }));
    },
  };
  return show;
}
