import {
  AmbientLight,
  CylinderGeometry,
  DirectionalLight,
  type Material,
  Mesh,
  MeshStandardMaterial,
  type Object3D,
  PerspectiveCamera,
  PointLight,
  Quaternion,
  Euler,
  Scene,
  SphereGeometry,
  Vector3,
  Group,
} from "three";
import type { FlightMoment } from "../story/flight-moment";
import { Flame } from "../stage/flame";
import { HubbleModel } from "../telescopes/hubble-model";
import { clear, makeRenderer, makeSurroundings } from "../three/studio";
import { burn, type Glow, makeCushion, makePlume, makeVapour } from "./fire";
import { blend, type Moment, moments } from "./moments";
import { ShuttleModel, TANK_Z } from "./shuttle-model";

const FOV = 20;
const clamp = (value: number) => Math.min(Math.max(value, 0), 1);
const ease = (share: number) => share * share * (3 - 2 * share);

/** A place on the canvas in pixels, and how many pixels make a metre there. */
interface Spot {
  x: number;
  y: number;
  scale: number;
}

function joint(from: Vector3, to: Vector3, mesh: Mesh) {
  mesh.position.copy(from).add(to).multiplyScalar(0.5);
  mesh.scale.y = from.distanceTo(to);
  mesh.quaternion.setFromUnitVectors(
    new Vector3(0, 1, 0),
    to.clone().sub(from).normalize(),
  );
}

/** The arm in the cargo bay that holds Hubble. */
class Arm {
  readonly group = new Group();
  private bars: Mesh[];
  private elbow: Mesh;

  constructor() {
    const white = new MeshStandardMaterial({ color: "#eceff1", roughness: 0.5 });
    this.bars = [0.17, 0.15].map(
      (thick) => new Mesh(new CylinderGeometry(thick, thick, 1, 14), white),
    );
    this.elbow = new Mesh(new SphereGeometry(0.3, 18, 12), white);
    this.group.add(...this.bars, this.elbow);
  }

  reach(from: Vector3, to: Vector3) {
    const long = 7.6;
    const way = to.clone().sub(from);
    const bend = Math.sqrt(Math.max(long ** 2 - way.lengthSq() / 4, 0.4));
    // The elbow points outwards, away from the ship.
    const along = way.clone().normalize();
    const side = new Vector3(-0.75, 0, 1);
    const out = side.addScaledVector(along, -side.dot(along));
    const elbow = from
      .clone()
      .addScaledVector(way, 0.5)
      .addScaledVector(out.normalize(), bend);
    joint(from, elbow, this.bars[0]);
    joint(elbow, to, this.bars[1]);
    this.elbow.position.copy(elbow);
  }
}

/** Draws the shuttle for every step of the story, on the page's canvas or on small ones. */
export class ShuttleStage {
  private scene = new Scene();
  private camera = new PerspectiveCamera(FOV, 1, 1, 2000);
  private ship = new ShuttleModel();
  private rig = new Group();
  private hubble = new HubbleModel();
  private arm = new Arm();
  private plumes: Flame[] = [];
  private jets: Flame[] = [];
  private vapour: Glow;
  private cushion: Glow;
  private wake: Glow;
  private fireLight = new PointLight("#ffb066", 0, 90, 1.4);
  private heatLight = new PointLight("#ff6a2c", 0, 80, 1.3);
  private paints = new Map<
    Object3D,
    { material: MeshStandardMaterial; colour: number }[]
  >();
  private steps: { state: string; box: HTMLElement; svg: SVGSVGElement }[];
  private stills = new Map<HTMLElement, HTMLCanvasElement>();
  private size: [number, number] = [0, 0];

  constructor(
    private renderer: NonNullable<ReturnType<typeof makeRenderer>>,
    private main: HTMLElement,
    boxes: HTMLElement[],
    states: string[],
  ) {
    const { scene, ship, rig } = this;
    scene.environment = makeSurroundings(renderer, "#0b1320", [
      { colour: "#fff3e2", strength: 15, at: [-9, 6, 6], size: [6, 9] },
      { colour: "#e6eef8", strength: 4, at: [9, 5, 7], size: [4, 12] },
      { colour: "#6d95c8", strength: 1.6, at: [2, -10, 2], size: [18, 12] },
      { colour: "#cfdef2", strength: 5, at: [5, 4, -10], size: [10, 5] },
    ]);
    scene.environmentIntensity = 0.62;
    const sun = new DirectionalLight("#fff2e0", 2.9);
    sun.position.set(-46, 38, 62);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.12;
    Object.assign(sun.shadow.camera, {
      left: -42,
      right: 42,
      top: 42,
      bottom: -42,
      near: 10,
      far: 190,
    });
    scene.add(sun, new AmbientLight("#9db8d8", 0.35), rig);
    rig.add(ship.group);

    ship.boosters.forEach((booster) => {
      const plume = new Flame({ fuel: "solid", radius: 2, long: 52 });
      this.plumes.push(plume);
      booster.add(plume.mesh);
    });
    for (const [x, z] of [
      [-1.36, -1],
      [1.36, -1],
      [0, 2],
    ]) {
      const jet = new Flame({ fuel: "hydrogen", radius: 1.02, long: 15 });
      jet.mesh.position.set(x, 0.5, z);
      this.jets.push(jet);
      ship.orbiter.add(jet.mesh);
    }
    this.vapour = makeVapour();
    this.vapour.scale.set(27, 30, 27);
    this.vapour.position.set(0, 57, TANK_Z);
    this.cushion = makeCushion();
    this.cushion.scale.set(12.6, 25, 6.4);
    this.cushion.position.set(0, 18.6, 0.6);
    this.wake = makePlume("#ff9860", "#ff4a20", { flare: 1.5, soft: 2.4 });
    this.wake.scale.set(15, 62, 9);
    this.wake.position.set(0, 26, -1.5);
    // The hot gas streams away along the back.
    this.wake.rotation.x = -0.62;
    ship.group.add(this.vapour, this.cushion, this.wake);
    this.fireLight.position.set(0, -7, 3);
    this.heatLight.position.set(0, 26, -13);
    ship.group.add(this.fireLight, this.heatLight, this.hubble.group, this.arm.group);

    for (const part of [ship.orbiter, ship.tank, ...ship.boosters]) {
      const list: { material: MeshStandardMaterial; colour: number }[] = [];
      const own = new Map<Material, Material>();
      part.traverse((thing) => {
        if (!(thing instanceof Mesh)) return;
        const material = thing.material as Material;
        if (!(material instanceof MeshStandardMaterial)) return;
        // Each part gets its own paint, so one part can dim without the others.
        let copy = own.get(material);
        if (!copy) {
          copy = part === ship.orbiter ? material : material.clone();
          own.set(material, copy);
          list.push({
            material: copy as MeshStandardMaterial,
            colour: (copy as MeshStandardMaterial).color.getHex(),
          });
        }
        thing.material = copy;
      });
      this.paints.set(part, list);
    }
    this.steps = boxes.map((box, i) => ({
      box,
      state: states[i],
      svg: box.querySelector("svg")!,
    }));
  }

  resize(width: number, height: number) {
    this.size = [width, height];
    this.renderer.setPixelRatio(
      Math.min(window.devicePixelRatio || 1, 1.75, 2880 / width),
    );
    this.renderer.setSize(width, height, false);
  }

  /** Where a moment is, in a box of this size that shows the drawing of a step. */
  private spotIn(index: number, moment: Moment, width: number, height: number): Spot {
    const view = this.steps[index].svg.viewBox.baseVal;
    const scale = Math.min(width / view.width, height / view.height);
    return {
      x: width / 2 + (moment.x - view.x - view.width / 2) * scale,
      y: height / 2 + (-moment.y - view.y - view.height / 2) * scale,
      scale,
    };
  }

  private pose(moment: Moment, now: number) {
    const { ship, rig, hubble, arm } = this;
    const seconds = now / 1000;
    const wave = (speed: number, shift = 0) =>
      Math.sin(seconds * speed + shift) * moment.sway;
    rig.quaternion
      .copy(moment.turn)
      .premultiply(
        new Quaternion().setFromEuler(
          new Euler(wave(0.5) * 0.035, wave(0.37, 1) * 0.05, wave(0.43, 2) * 0.018),
        ),
      );
    ship.group.position.set(0, -moment.pivotY, -moment.pivotZ);

    const away = moment.boosters;
    ship.boosters.forEach((booster, i) => {
      const side = i ? 1 : -1;
      booster.visible = away < 3.9;
      booster.position.set(
        side * (6.15 + 11 * away),
        -13 * away - 14 * Math.max(away - 1, 0) ** 2,
        TANK_Z - 4 * away,
      );
      booster.rotation.set(0.1 * away, side * 0.3 * away, -side * 0.24 * away);
    });
    const fall = moment.tank;
    ship.tank.visible = fall < 4.9;
    ship.tank.position.set(
      0,
      -16 * fall - 9 * Math.max(fall - 1, 0) ** 2,
      TANK_Z - 15 * fall - 6 * Math.max(fall - 1, 0) ** 2,
    );
    ship.tank.rotation.set(-0.42 * fall, 0, 0.05 * fall);

    ship.openBay(moment.bay);
    ship.heat(moment.heat);
    ship.lowerGear(moment.gear);
    const { hubble: lift, gone } = moment;
    // Behind closed doors there is no need to draw it.
    hubble.group.visible = moment.bay > 0.08 && gone < 0.99;
    arm.group.visible = moment.bay > 0.25;
    if (hubble.group.visible) {
      hubble.fold({ door: 0, panels: clamp(lift * 1.6 - 0.6), dishes: lift });
      hubble.group.position.set(0, 20.6 + 1.4 * lift, 0.85 + 11.6 * lift);
      hubble.group.rotation.set(0.5 * lift, 0.5 * lift, 0);
      // It drifts up and away from us, whichever way the ship turns.
      hubble.group.position.add(
        new Vector3(-26, 46, -90)
          .multiplyScalar(gone ** 1.4)
          .applyQuaternion(rig.quaternion.clone().invert()),
      );
    }
    if (arm.group.visible) {
      const hold = new Vector3(-1.75, 20.6 + 0.6 * lift, 1.1 + 10.4 * lift);
      const rest = new Vector3(-2.5, 15.2, 1.35);
      arm.reach(new Vector3(-2.5, 29.4, 1.1), rest.lerp(hold, moment.arm));
    }

    const flicker = 0.93 + 0.07 * Math.sin(now / 41) * Math.sin(now / 67);
    // Thinner air on the way up lets the gas fan out.
    const thin = clamp(moment.vapour * 0.2 + away * 0.6);
    this.plumes.forEach((plume) =>
      plume.burn(moment.boosterFire * clamp(1.6 - away), seconds, thin * 0.4),
    );
    this.jets.forEach((jet) => jet.burn(moment.engineFire, seconds, thin * 0.5));
    burn(this.vapour, moment.vapour * 0.95, seconds * 0.3);
    burn(this.cushion, moment.heat * 0.85 * flicker, seconds);
    burn(this.wake, moment.heat * 0.5 * flicker, seconds);
    this.fireLight.intensity = 900 * moment.boosterFire * clamp(1 - away) * flicker;
    this.heatLight.intensity = 700 * moment.heat * flicker;
  }

  /** Puts one part in the light, as chosen with the buttons of the opening. */
  private pick(chosen: string | undefined, strength: number) {
    const { orbiter, tank, boosters } = this.ship;
    for (const [part, name] of [
      [orbiter, "orbiter"],
      [tank, "tank"],
      [boosters[0], "boosters"],
      [boosters[1], "boosters"],
    ] as const) {
      const light = chosen && chosen !== name ? 1 - 0.82 * strength : 1;
      for (const { material, colour } of this.paints.get(part)!) {
        material.color.setHex(colour).multiplyScalar(light);
        material.envMapIntensity = light;
      }
    }
  }

  /** The camera sees the ship at the right place on the canvas, at the right size. */
  private aim({ x, y, scale }: Spot, width: number, height: number) {
    const { camera } = this;
    const high = height / scale;
    const far = high / 2 / Math.tan((FOV * Math.PI) / 360);
    camera.aspect = width / height;
    // Looks straight at the ship, and then shifts the picture: the ship is never stretched.
    camera.setViewOffset(width, height, width / 2 - x, height / 2 - y, width, height);
    camera.position.set(0, 0, far);
    camera.near = Math.max(far - 220, 1);
    camera.far = far + 260;
    camera.updateProjectionMatrix();
  }

  /** What the opening shows larger, from the transform of its drawing. */
  private zoomed(spot: Spot, width: number, height: number): Spot {
    const { svg } = this.steps[0];
    const { transform } = getComputedStyle(svg);
    if (transform === "none") return spot;
    const { a, e, f } = new DOMMatrix(transform);
    return {
      x: width / 2 + (spot.x - width / 2) * a + e,
      y: height / 2 + (spot.y - height / 2) * a + f,
      scale: spot.scale * a,
    };
  }

  private shareOf(index: number) {
    const step = this.steps[index].box.closest<HTMLElement>("section");
    return step ? Number(step.style.getPropertyValue("--p") || 1) : 1;
  }

  private chosen = () =>
    this.steps[0].svg.querySelector<SVGGElement>("[data-on]")?.dataset.part;

  /** One flight over the whole page. */
  fly({ position, places, now, shift }: FlightMoment) {
    const [width, height] = this.size;
    const { renderer, steps } = this;
    renderer.clear();
    const last = steps.length - 2;
    const first = Math.min(Math.floor(position), last);
    const share = first === last ? 0 : position - first;
    const way = ease(clamp((share - 0.04) / 0.92));
    const at = (index: number): [Moment, Spot] => {
      const { x, y } = places[index];
      const { clientWidth, clientHeight } = steps[index].svg;
      const moment = moments[steps[index].state](this.shareOf(index));
      let spot = this.spotIn(index, moment, clientWidth, clientHeight);
      if (index === 0) spot = this.zoomed(spot, clientWidth, clientHeight);
      return [moment, { x: x + spot.x, y: y + spot.y + shift, scale: spot.scale }];
    };
    let [moment, spot] = at(first + 1);
    if (share > 0) {
      const [next, goal] = at(first + 2);
      moment = blend(moment, next, way);
      spot = {
        x: spot.x + (goal.x - spot.x) * way,
        y: spot.y + (goal.y - spot.y) * way,
        scale: spot.scale * (goal.scale / spot.scale) ** way,
      };
    }
    this.pick(this.chosen(), first < 0 ? 1 - clamp(share * 3) : 0);
    this.pose(moment, now);
    this.aim(spot, width, height);
    renderer.render(this.scene, this.camera);
  }

  /** A picture per step, in the page itself. For small screens and for less motion. */
  still() {
    const { renderer, steps, stills } = this;
    const high = window.innerHeight;
    for (const [index, { box, svg, state }] of steps.entries()) {
      const { top, bottom } = box.getBoundingClientRect();
      if (bottom < -high * 0.3 || top > high * 1.3) continue;
      let canvas = stills.get(box);
      if (!canvas) {
        canvas = document.createElement("canvas");
        canvas.className = "still";
        canvas.setAttribute("aria-hidden", "true");
        box.append(canvas);
        stills.set(box, canvas);
      }
      const { clientWidth: width, clientHeight: height } = canvas;
      if (!width || !height) continue;
      this.resize(width, height);
      renderer.clear();
      const moment = moments[state](this.shareOf(index));
      const inside = [svg.clientWidth, svg.clientHeight] as const;
      let spot = this.spotIn(index, moment, ...inside);
      if (index === 0) spot = this.zoomed(spot, ...inside);
      const frame = svg.parentElement!.getBoundingClientRect();
      const own = canvas.getBoundingClientRect();
      spot.x += frame.x - own.x;
      spot.y += frame.y - own.y;
      this.pick(index === 0 ? this.chosen() : undefined, 1);
      this.pose(moment, 0);
      this.aim(spot, width, height);
      renderer.render(this.scene, this.camera);
      const picture = renderer.domElement;
      if (canvas.width !== picture.width || canvas.height !== picture.height) {
        canvas.width = picture.width;
        canvas.height = picture.height;
      }
      const c = canvas.getContext("2d")!;
      c.clearRect(0, 0, canvas.width, canvas.height);
      c.drawImage(picture, 0, 0);
    }
  }

  dropStills() {
    for (const canvas of this.stills.values()) canvas.remove();
    this.stills.clear();
  }

  stop() {
    this.dropStills();
    clear(this.scene);
    this.scene.environment?.dispose();
    this.renderer.dispose();
    delete this.main.dataset.three;
  }
}

/** Follows the flight of the page. Returns how to stop, or nothing without 3D. */
export function startShuttle(canvas: HTMLCanvasElement, main: HTMLElement) {
  const renderer = makeRenderer(canvas);
  if (!renderer) return;
  const boxes = [
    main.querySelector<HTMLElement>("[data-opening] figure")!,
    ...main.querySelectorAll<HTMLElement>("[data-drawing]"),
  ];
  const states = boxes.map((box) => box.querySelector<HTMLElement>("[data-state]")!);
  const stage = new ShuttleStage(
    renderer,
    main,
    boxes,
    states.map((svg) => svg.dataset.state!),
  );
  let isFlying = false;
  let last: FlightMoment | undefined;
  let frame = 0;
  let until = 0;

  function draw(now: number) {
    frame = 0;
    if (isFlying && last) stage.fly(last);
    else stage.still();
    if (now < until) schedule();
  }
  const schedule = () => {
    frame ||= requestAnimationFrame(draw);
  };
  function onFlight(event: Event) {
    const moment = (event as CustomEvent<FlightMoment | null>).detail;
    const next = moment !== null;
    if (next !== isFlying) {
      isFlying = next;
      main.dataset.three = isFlying ? "flight" : "stills";
      if (isFlying) {
        stage.dropStills();
        stage.resize(window.innerWidth, window.innerHeight);
      }
    }
    last = moment ?? undefined;
    if (!isFlying) schedule();
    else if (!document.hidden) stage.fly(last!);
  }
  const onScroll = () => {
    if (!isFlying) schedule();
  };
  const onResize = () => {
    if (isFlying) stage.resize(window.innerWidth, window.innerHeight);
    schedule();
  };
  /** The chosen part glides into view. */
  const onChoice = () => {
    until = performance.now() + 1300;
    schedule();
  };
  main.addEventListener("flight", onFlight);
  main.addEventListener("change", onChoice);
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onResize);
  main.dataset.three = "stills";
  schedule();
  // The flight may be standing still. This makes it tell where it is.
  window.dispatchEvent(new Event("scroll"));
  return () => {
    cancelAnimationFrame(frame);
    main.removeEventListener("flight", onFlight);
    main.removeEventListener("change", onChoice);
    window.removeEventListener("scroll", onScroll);
    window.removeEventListener("resize", onResize);
    stage.stop();
  };
}
