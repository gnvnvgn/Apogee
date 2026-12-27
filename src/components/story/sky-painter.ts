import type { Beat } from "@/lib/content/schema";
import { clamp, mix, type Sky } from "./sky";

/** What the painter needs to know about a step. */
export interface Scene {
  sky: Sky;
  zone: Beat["zone"];
  hot: boolean;
  /** 1 on the way up, -1 on the way down. */
  way: 1 | -1;
}

interface Particle {
  x: number;
  y: number;
  dx: number;
  dy: number;
  age: number;
  life: number;
  size: number;
  smoke: boolean;
}

const mostParticles = 260;

/** How much a scene has of something, by zone. */
const stars = { pad: 0, sky: 0, stratosphere: 0.25, edge: 0.75, orbit: 1, deep: 1 };
const air = { pad: 0.4, sky: 1, stratosphere: 0.5, edge: 0.12, orbit: 0, deep: 0 };
const earth = { pad: 0, sky: 0, stratosphere: 0, edge: 0.6, orbit: 1, deep: 0 };

/** The same "random" stars and clouds on every visit. */
function series(seed: number) {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}
const next = series(20151221);
const starField = Array.from({ length: 240 }, () => ({
  x: next(),
  y: next(),
  depth: 0.2 + next() * 0.8,
  phase: next() * 6.28,
}));
/** A cloud is a flat heap of soft puffs. */
const cloudField = Array.from({ length: 7 }, () => ({
  x: next(),
  y: next(),
  depth: 0.5 + next() * 0.7,
  width: 0.2 + next() * 0.3,
  puffs: Array.from({ length: 11 }, () => ({
    x: next() + next() - 1,
    y: next() - 0.5,
    size: 0.25 + next() * 0.4,
  })),
}));
const streakField = Array.from({ length: 34 }, () => ({
  x: next(),
  y: next(),
  depth: 0.4 + next() * 0.6,
}));

/** A round patch that fades to nothing at its edge. */
function softPatch(colour: string) {
  const patch = document.createElement("canvas");
  patch.width = patch.height = 96;
  const c = patch.getContext("2d");
  if (!c) return patch;
  const fade = c.createRadialGradient(48, 48, 0, 48, 48, 48);
  fade.addColorStop(0, `rgb(${colour} / 1)`);
  fade.addColorStop(0.35, `rgb(${colour} / 0.55)`);
  fade.addColorStop(0.7, `rgb(${colour} / 0.14)`);
  fade.addColorStop(1, `rgb(${colour} / 0)`);
  c.fillStyle = fade;
  c.fillRect(0, 0, 96, 96);
  return patch;
}

const wrap = (value: number) => ((value % 1) + 1) % 1;

/** Draws the sky behind a story: colour, clouds, stars, Earth, smoke and sparks. */
export class SkyPainter {
  /** How far the clouds have moved, in screens. It never jumps, also not when the way turns. */
  private drift = 0;
  private streaks = 0;
  private lastScroll?: number;
  private particles: Particle[] = [];
  private context: CanvasRenderingContext2D | null;
  private width = 0;
  private height = 0;
  private smoke: HTMLCanvasElement;
  private lit = softPatch("255 170 100");
  private orange = softPatch("255 140 66");
  private blue = softPatch("140 180 255");

  constructor(
    private canvas: HTMLCanvasElement,
    private scenes: readonly Scene[],
    private night: boolean,
  ) {
    this.context = canvas.getContext("2d");
    this.smoke = softPatch(night ? "120 130 150" : "226 232 238");
  }

  resize() {
    // The sky is soft, so very wide screens do not need every pixel.
    const ratio = Math.min(window.devicePixelRatio || 1, 1.5, 1920 / window.innerWidth);
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.canvas.width = Math.round(this.width * ratio);
    this.canvas.height = Math.round(this.height * ratio);
    this.context?.setTransform(ratio, 0, 0, ratio, 0, 0);
  }

  /** Where the ground is on the screen, if this step has any. */
  private floor = Infinity;

  /** The fires of this moment, which light up the air around them. */
  private lights: {
    x: number;
    y: number;
    dx: number;
    dy: number;
    reach: number;
    orange: boolean;
  }[] = [];

  /** Lets smoke and sparks out of every engine that burns in this step. */
  private emit(step: HTMLElement, zone: Beat["zone"], strength: number) {
    for (const fire of step.querySelectorAll<SVGGElement>("[data-fire]")) {
      const matrix = fire.getScreenCTM();
      if (!matrix) continue;
      const length = Number(fire.dataset.fire);
      const [dx, dy] = [matrix.c * length, matrix.d * length];
      const reach = Math.hypot(dx, dy);
      const orange = fire.dataset.fuel !== "hydrogen";
      if (reach < 6 || matrix.f < -80 || matrix.f > this.height + 80) continue;
      this.lights.push({ x: matrix.e, y: matrix.f, dx, dy, reach, orange });
      const inAir = air[zone] > 0.3 && orange;
      const amount = strength * (inAir ? 1.5 : 0.35);
      for (let left = amount; left > 0; left--) {
        if (left < 1 && Math.random() > left) break;
        if (this.particles.length >= mostParticles) return;
        const smoke = inAir && Math.random() < 0.85;
        const along = smoke ? 0.75 + Math.random() * 0.35 : Math.random() * 0.8;
        const side = (Math.random() - 0.5) * (smoke ? 0.5 : 0.3);
        const speed = (smoke ? 0.02 : 0.045) + Math.random() * 0.03;
        this.particles.push({
          x: matrix.e + dx * along - dy * side * 0.2,
          y: matrix.f + dy * along + dx * side * 0.2,
          dx: dx * speed - dy * side * 0.05,
          dy: dy * speed + dx * side * 0.05,
          age: 0,
          life: smoke ? 90 + Math.random() * 70 : 22 + Math.random() * 26,
          size: smoke ? reach * (0.16 + Math.random() * 0.16) : 0.7 + Math.random(),
          smoke,
        });
      }
    }
  }

  /**
   * One picture. `position` is where the reader is between the steps, `scroll` how far the
   * page has moved in screens, and `frames` how much time has passed, in 60ths of a second.
   * `light` is how strongly the fire lights the air.
   */
  paint(
    position: number,
    scroll: number,
    time: number,
    frames: number,
    step?: HTMLElement,
    light = 1,
  ) {
    const { context: c, width, height, scenes } = this;
    if (!c) return;
    const from = scenes[Math.floor(position)];
    const to = scenes[Math.ceil(position)];
    const share = position % 1;
    // On the ground nothing rushes past: not before the start, not after the landing.
    const rush = clamp(Math.min(position, scenes.length - 1 - position) * 1.5);
    const between = (levels: Record<Beat["zone"], number>) =>
      levels[from.zone] + (levels[to.zone] - levels[from.zone]) * share;

    const ground = c.createLinearGradient(0, 0, 0, height);
    [0, 0.58, 1].forEach((stop, index) =>
      ground.addColorStop(stop, mix(from.sky[index], to.sky[index], share)),
    );
    c.globalAlpha = 1;
    c.fillStyle = ground;
    c.fillRect(0, 0, width, height);

    const starlight = Math.max(between(stars), this.night ? 0.55 : 0);
    if (starlight > 0.01) {
      c.fillStyle = "#fff";
      for (const { x, y, depth, phase } of starField) {
        const twinkle = 0.7 + 0.3 * Math.sin(time / 900 + phase);
        c.globalAlpha = starlight * depth * twinkle * 0.9;
        const size = depth * 1.9;
        c.fillRect(x * width, wrap(y + scroll * depth * 0.12) * height, size, size);
      }
    }

    const limb = between(earth);
    if (limb > 0.01) this.paintEarth(limb);

    const thickness = between(air);
    const way = from.way + (to.way - from.way) * share;
    const moved = scroll - (this.lastScroll ?? scroll);
    this.lastScroll = scroll;
    this.drift += way * moved * 0.55;
    this.streaks += way * (moved * 1.4 + frames / 156);
    if (thickness > 0.01) this.paintAir(thickness, time, rush);

    this.lights = [];
    this.floor =
      step?.querySelector<SVGGElement>("[data-ground]")?.getScreenCTM()?.f ?? Infinity;
    if (step) this.emit(step, scenes[Math.round(position)].zone, frames);
    this.paintParticles(frames);
    if (step) this.paintLight(light, time);
    c.globalAlpha = 1;
  }

  /** The edge of Earth with its thin layer of air. It curves more the higher you are. */
  private paintEarth(level: number) {
    const { context, width, height } = this;
    const c = context!;
    const radius = Math.max(width, height) * (3.4 - level * 1.7);
    const top = height * (1.08 - level * 0.17);
    const glow = c.createRadialGradient(
      width / 2,
      top + radius,
      radius,
      width / 2,
      top + radius,
      radius + height * 0.11,
    );
    glow.addColorStop(0, "rgb(120 220 255 / 0.6)");
    glow.addColorStop(0.12, "rgb(60 160 235 / 0.3)");
    glow.addColorStop(1, "rgb(30 90 200 / 0)");
    c.globalAlpha = level;
    c.fillStyle = glow;
    c.fillRect(0, 0, width, height);
    c.beginPath();
    c.arc(width / 2, top + radius, radius, 0, 7);
    const ball = c.createLinearGradient(0, top, 0, height);
    ball.addColorStop(0, "#0e4a78");
    ball.addColorStop(1, "#04162c");
    c.fillStyle = ball;
    c.fill();
  }

  /** Clouds and streaks of air that rush past: down while you climb, up while you fall. */
  private paintAir(level: number, time: number, rush: number) {
    const { context, width, height } = this;
    const c = context!;
    for (const { x, y, depth, width: share, puffs } of cloudField) {
      const across = share * width * 1.6 + 160;
      const at = (wrap(y + this.drift * depth) * 1.6 - 0.3) * height;
      const middle = x * width * 1.1 + Math.sin(time / 9000 + y * 6) * 20;
      c.globalAlpha = level * (this.night ? 0.09 : 0.11);
      for (const puff of puffs) {
        const size = across * puff.size;
        c.drawImage(
          this.smoke,
          middle + puff.x * across * 0.55 - size / 2,
          at + puff.y * across * 0.1 - size * 0.16,
          size,
          size * 0.32,
        );
      }
    }
    c.fillStyle = "#dff1ff";
    for (const { x, y, depth } of streakField) {
      const at = wrap(y + this.streaks * depth);
      c.globalAlpha = level * depth * 0.13 * rush;
      c.fillRect(x * width, at * height * 1.2 - 90, 1.2, 40 + depth * 70);
    }
  }

  private paintParticles(frames: number) {
    const c = this.context!;
    this.particles = this.particles.filter((one) => (one.age += frames) < one.life);
    for (const one of this.particles) {
      const share = one.age / one.life;
      one.x += one.dx * frames;
      one.y += one.dy * frames;
      if (one.y > this.floor) {
        // Smoke cannot go through the ground: it spreads along it.
        one.y = this.floor;
        one.dx = (one.dx < 0 ? -1 : 1) * (Math.abs(one.dx) + Math.abs(one.dy) * 1.6);
        one.dy = -Math.abs(one.dy) * 0.12;
      }
      if (one.smoke) {
        one.dx *= 1 - 0.03 * frames;
        one.dy *= 1 - 0.03 * frames;
        const size = one.size * (0.7 + share * 3.2) * 2;
        const [x, y] = [one.x - size / 2, one.y - size / 2];
        const strength = 0.3 * (1 - share) ** 1.5 * clamp(share * 7);
        c.globalAlpha = strength;
        c.drawImage(this.smoke, x, y, size, size);
        // Near the engine the fire lights the smoke from inside.
        const glow = clamp(1 - share * 3.2);
        if (glow > 0.01) {
          c.globalAlpha = strength * glow;
          c.drawImage(this.lit, x, y, size, size);
        }
      } else {
        c.globalAlpha = 0.7 * (1 - share);
        c.fillStyle = mix("#fff3dc", "#ff9a5a", share);
        c.fillRect(one.x, one.y, one.size, one.size);
      }
    }
  }

  /** Bright gas lights up the air around it, most of all in the dark. */
  private paintLight(shown: number, time: number) {
    const c = this.context!;
    const flicker = 0.94 + 0.06 * Math.sin(time / 43) * Math.sin(time / 71);
    c.globalCompositeOperation = "lighter";
    for (const { x, y, dx, dy, reach, orange } of this.lights) {
      const patch = orange ? this.orange : this.blue;
      const strength = (orange ? 0.34 : 0.13) * (this.night ? 1 : 0.75);
      for (const [along, size, share] of [
        [0.3, 1.9, 1],
        [0.5, 4.6, 0.5],
      ]) {
        const wide = reach * size;
        c.globalAlpha = clamp(shown * strength * share * flicker);
        c.drawImage(
          patch,
          x + dx * along - wide / 2,
          y + dy * along - wide / 2,
          wide,
          wide,
        );
      }
    }
    c.globalCompositeOperation = "source-over";
  }
}
