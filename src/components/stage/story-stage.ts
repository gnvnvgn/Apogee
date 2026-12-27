import {
  AmbientLight,
  DirectionalLight,
  type Object3D,
  PerspectiveCamera,
  Quaternion,
  Scene,
  Vector3,
  type WebGLRenderer,
} from "three";
import type { FlightMoment } from "../story/flight-moment";
import { clear, makeRenderer, makeSurroundings } from "../three/studio";
import { clamp, ease } from "./kit";

const FOV = 20;

/** What every moment of every story has. */
export interface View {
  /** Where the middle of the world is, in metres from the middle of the box. Up is positive. */
  x: number;
  y: number;
  /** How many metres must fit in the box. */
  wide: number;
  high: number;
  /** How far the camera is raised, and turned to the right, in radians. */
  lift: number;
  swing: number;
}

export type Moment = View & Record<string, number | Quaternion>;

/** A short word with a line to a place in the scene. */
export interface Tag {
  text: string;
  at: Vector3;
  /** How clear it is, from 0 to 1. */
  seen: number;
  /** Where the word stands, in pixels from the place. */
  by: readonly [number, number];
  /** Something that was said: large, and without a line. */
  isQuote?: boolean;
}

/** Everything that differs from story to story. */
export interface Show {
  /** The things to draw. */
  scene: Object3D;
  /** What a step looks like when the reader is `p` (0 to 1) through it. */
  moment(state: string, p: number): Moment;
  /** Puts everything in its place. `now` is for movement that goes on by itself. */
  pose(moment: Moment, now: number, camera: PerspectiveCamera): void;
  /** Dims all parts but the chosen one. */
  pick(chosen: string | undefined, strength: number): void;
  tags?(moment: Moment): Tag[];
  /** How far one can see, in metres. */
  far?: number;
  /** Half the size of the area with shadows, in metres. */
  shade?: number;
  sun?: readonly [number, number, number];
  /** Where the light comes from in this moment, when it changes along the way. */
  sunAt?(moment: Moment): readonly [number, number, number];
}

/** All numbers and turns in between two moments. */
export function blend(from: Moment, to: Moment, way: number): Moment {
  const next = { ...from } as Record<string, number | Quaternion>;
  for (const [name, start] of Object.entries(from)) {
    const end = to[name];
    if (start instanceof Quaternion)
      next[name] = start.clone().slerp(end as Quaternion, way);
    else if (name === "wide" || name === "high")
      next[name] = start * ((end as number) / start) ** way;
    else next[name] = start + ((end as number) - start) * way;
  }
  return next as Moment;
}

/** A place on the canvas in pixels, and how many pixels make a metre there. */
interface Spot {
  x: number;
  y: number;
  scale: number;
}

/** Draws a story in 3D: on the page's canvas, or as a picture per step. */
class StoryStage {
  private scene = new Scene();
  private camera = new PerspectiveCamera(FOV, 1, 1, 2000);
  private steps: { state: string; box: HTMLElement; svg: SVGSVGElement }[];
  private stills = new Map<HTMLElement, HTMLCanvasElement>();
  private size: [number, number] = [0, 0];
  private words = new Map<string, HTMLElement>();
  private sunlight: DirectionalLight;

  constructor(
    private renderer: WebGLRenderer,
    private main: HTMLElement,
    private show: Show,
    private layer: HTMLElement | null,
  ) {
    const { scene } = this;
    scene.environment = makeSurroundings(renderer, "#0d1624", [
      { colour: "#fff3e2", strength: 15, at: [-9, 6, 6], size: [6, 9] },
      { colour: "#e6eef8", strength: 4, at: [9, 5, 7], size: [4, 12] },
      { colour: "#6d95c8", strength: 1.6, at: [2, -10, 2], size: [18, 12] },
      { colour: "#cfdef2", strength: 5, at: [5, 4, -10], size: [10, 5] },
    ]);
    scene.environmentIntensity = 0.6;
    const half = show.shade ?? 40;
    const sun = new DirectionalLight("#fff2e0", 3);
    sun.position
      .set(...(show.sun ?? [-46, 42, 56]))
      .normalize()
      .multiplyScalar(half * 3);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = half * 0.0022;
    Object.assign(sun.shadow.camera, {
      left: -half,
      right: half,
      top: half,
      bottom: -half,
      near: half * 0.5,
      far: half * 6,
    });
    this.sunlight = sun;
    scene.add(sun, new AmbientLight("#9db8d8", 0.35), show.scene);
    const boxes = [
      main.querySelector<HTMLElement>("[data-opening] figure")!,
      ...main.querySelectorAll<HTMLElement>("[data-drawing]"),
    ];
    this.steps = boxes.map((box) => ({
      box,
      state: box.querySelector<HTMLElement>("[data-state]")!.dataset.state!,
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

  private spotIn(moment: Moment, width: number, height: number): Spot {
    const scale = Math.min(width / moment.wide, height / moment.high);
    return { x: width / 2 + moment.x * scale, y: height / 2 - moment.y * scale, scale };
  }

  /** The camera sees the world at the right place on the canvas, at the right size. */
  private aim(moment: Moment, { x, y, scale }: Spot, width: number, height: number) {
    const { camera, show } = this;
    const far = height / scale / 2 / Math.tan((FOV * Math.PI) / 360);
    const { lift, swing } = moment;
    camera.aspect = width / height;
    // Looks straight at the middle, and then shifts the picture: nothing is ever stretched.
    camera.setViewOffset(width, height, width / 2 - x, height / 2 - y, width, height);
    camera.position
      .set(
        Math.sin(swing) * Math.cos(lift),
        Math.sin(lift),
        Math.cos(swing) * Math.cos(lift),
      )
      .multiplyScalar(far);
    camera.lookAt(0, 0, 0);
    camera.near = Math.max(far * 0.12, 0.4);
    camera.far = far + (show.far ?? 400);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }

  /** What the opening shows larger, from the transform of its drawing. */
  private zoomed(spot: Spot, width: number, height: number): Spot {
    const { transform } = getComputedStyle(this.steps[0].svg);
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
    const { show, steps } = this;
    const last = steps.length - 2;
    const first = Math.min(Math.floor(position), last);
    const share = first === last ? 0 : position - first;
    const way = ease(clamp((share - 0.04) / 0.92));
    const at = (index: number): [Moment, Spot] => {
      const { x, y } = places[index];
      const { clientWidth, clientHeight } = steps[index].svg;
      const moment = show.moment(steps[index].state, this.shareOf(index));
      let spot = this.spotIn(moment, clientWidth, clientHeight);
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
    show.pick(this.chosen(), first < 0 ? 1 - clamp(share * 3) : 0);
    this.draw(moment, spot, now, width, height);
    this.name(moment, width, height);
  }

  private draw(moment: Moment, spot: Spot, now: number, width: number, height: number) {
    this.aim(moment, spot, width, height);
    const { show, sunlight } = this;
    show.pose(moment, now, this.camera);
    if (show.sunAt) {
      const [x, y, z] = show.sunAt(moment);
      sunlight.position
        .set(x, y, z)
        .normalize()
        .multiplyScalar((show.shade ?? 40) * 3);
    }
    this.renderer.clear();
    this.renderer.render(this.scene, this.camera);
  }

  /** The words that point at things. The text of the step says the same. */
  private name(moment: Moment, width: number, height: number) {
    const { layer, show, words, camera } = this;
    if (!layer || !show.tags) return;
    const place = new Vector3();
    for (const { text, at, seen, by, isQuote } of show.tags(moment)) {
      let word = words.get(text);
      if (!word) {
        word = document.createElement("span");
        if (isQuote) word.dataset.quote = "";
        else word.append(document.createElement("i"));
        // Each word of a quote comes in by itself.
        for (const [i, part] of text.split(" ").entries()) {
          if (!isQuote) continue;
          const piece = document.createElement("b");
          piece.textContent = `${part} `;
          piece.style.setProperty("--i", String(i));
          word.append(piece);
        }
        if (!isQuote) word.append(text);
        layer.append(word);
        words.set(text, word);
      }
      const isShown = seen > 0.02;
      word.style.visibility = isShown ? "" : "hidden";
      if (!isShown) continue;
      if (isQuote) {
        word.style.setProperty("--seen", seen.toFixed(3));
        continue;
      }
      place.copy(at).project(camera);
      const x = ((place.x + 1) / 2) * width;
      const y = ((1 - place.y) / 2) * height;
      word.style.opacity = String(seen);
      word.style.transform = `translate(${(x + by[0]).toFixed(1)}px, ${(y + by[1]).toFixed(1)}px)`;
      const long = Math.hypot(...by) - 8;
      word.style.setProperty("--long", `${Math.max(long, 0).toFixed(1)}px`);
      word.style.setProperty("--turn", `${Math.atan2(-by[1], -by[0]).toFixed(3)}rad`);
      word.toggleAttribute("data-left", by[0] < 0);
    }
  }

  /** A picture per step, in the page itself. For small screens and for less motion. */
  still() {
    const { renderer, steps, stills, show } = this;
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
      const moment = show.moment(state, this.shareOf(index));
      const inside = [svg.clientWidth, svg.clientHeight] as const;
      let spot = this.spotIn(moment, ...inside);
      if (index === 0) spot = this.zoomed(spot, ...inside);
      const frame = svg.parentElement!.getBoundingClientRect();
      const own = canvas.getBoundingClientRect();
      spot.x += frame.x - own.x;
      spot.y += frame.y - own.y;
      show.pick(index === 0 ? this.chosen() : undefined, 1);
      this.draw(moment, spot, 0, width, height);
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

  dropWords() {
    for (const word of this.words.values()) word.remove();
    this.words.clear();
  }

  stop() {
    this.dropStills();
    this.dropWords();
    clear(this.scene);
    this.sunlight.dispose();
    this.scene.environment?.dispose();
    this.renderer.dispose();
    delete this.main.dataset.three;
  }
}

/** Follows the flight of the page. Returns how to stop, or nothing without 3D. */
export function startStory(
  canvas: HTMLCanvasElement,
  main: HTMLElement,
  makeShow: (renderer: WebGLRenderer) => Show,
  layer: HTMLElement | null = null,
) {
  const renderer = makeRenderer(canvas);
  if (!renderer) return;
  const stage = new StoryStage(renderer, main, makeShow(renderer), layer);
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
      } else stage.dropWords();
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
