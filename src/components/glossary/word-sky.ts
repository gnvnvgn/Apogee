import type { Word } from "@/lib/content/word-map";
import { paintStars } from "../stars";

const colours: Record<Word["kind"], string> = {
  term: "#ffffff",
  planet: "#f0b48a",
  rocket: "#ffc79a",
  provider: "#c3d3dc",
  satellite: "#8fe8c4",
  mission: "#9ad4ff",
  instrument: "#9ad4ff",
};

interface View {
  x: number;
  y: number;
  scale: number;
}

/** Draws the words as stars. Lines join words that mention each other. */
export class WordSky {
  private view?: View;
  private speed: View = { x: 0, y: 0, scale: 0 };
  /** How far the words lie from the middle of the map. */
  private reach: number;
  private light: Float32Array;
  private near: Float32Array;

  constructor(
    private canvas: HTMLCanvasElement,
    private c: CanvasRenderingContext2D,
    private words: Word[],
  ) {
    this.light = new Float32Array(words.length).fill(1);
    this.near = new Float32Array(words.length);
    this.reach = Math.max(...words.map(({ x, y }) => Math.hypot(x, y)), 1);
  }

  resize() {
    const [width, height] = [window.innerWidth, window.innerHeight];
    const ratio = Math.min(window.devicePixelRatio || 1, 2, 2560 / width);
    this.canvas.width = Math.round(width * ratio);
    this.canvas.height = Math.round(height * ratio);
    this.c.setTransform(ratio, 0, 0, ratio, 0, 0);
  }

  private centre() {
    const [width, height] = [window.innerWidth, window.innerHeight];
    return width >= 960
      ? { x: width * 0.72, y: height * 0.44, wide: true }
      : { x: width * 0.5, y: height * 0.74, wide: false };
  }

  /** The word near a point on the screen. */
  find(x: number, y: number) {
    if (!this.view) return -1;
    const { x: cx, y: cy } = this.centre();
    let best = -1;
    let least = 30;
    this.words.forEach((word, i) => {
      if (this.light[i] < 0.5) return;
      const px = cx + (word.x - this.view!.x) * this.view!.scale;
      const py = cy + (word.y - this.view!.y) * this.view!.scale;
      const gap = Math.hypot(px - x, py - y);
      if (gap < least) [best, least] = [i, gap];
    });
    return best;
  }

  /**
   * Moves a little towards the chosen word and paints. The map leans towards a word instead
   * of jumping to it: it speeds up and slows down gently, also when the goal changes on the
   * way. `shown` holds the words that match the search. `seconds` is the time that passed;
   * without it the map is at its goal at once. Returns true when there is still some way to go.
   */
  step(active: number, shown: ReadonlySet<number>, seconds?: number): boolean {
    const { c, words, speed } = this;
    const [width, height] = [window.innerWidth, window.innerHeight];
    const { x: cx, y: cy, wide } = this.centre();
    const word = words[active];
    const room = wide ? Math.min(width * 0.3, height * 0.5) : width * 0.5;
    const goal = {
      x: word.x * 0.55,
      y: word.y * 0.55,
      scale: Math.min(Math.max(room / this.reach, 0.55), 1.9),
    };
    const view = (this.view ??= { ...goal });
    let left = 0;
    const pull = 3.4;
    for (const name of ["x", "y", "scale"] as const) {
      if (seconds === undefined) {
        view[name] = goal[name];
        speed[name] = 0;
        continue;
      }
      speed[name] +=
        (pull * pull * (goal[name] - view[name]) - 2 * pull * speed[name]) * seconds;
      view[name] += speed[name] * seconds;
      const size = name === "scale" ? 100 : 1;
      left = Math.max(
        left,
        Math.abs(goal[name] - view[name]) * size,
        Math.abs(speed[name]) * size,
      );
    }
    const pace = seconds === undefined ? 1 : 1 - Math.exp(-3.2 * seconds);
    words.forEach((_, i) => {
      const light = shown.has(i) ? 1 : 0;
      const near = i === active ? 1 : word.links.includes(i) ? 0.5 : 0;
      left = Math.max(left, Math.abs(light - this.light[i]) * 40);
      left = Math.max(left, Math.abs(near - this.near[i]) * 40);
      this.light[i] += (light - this.light[i]) * pace;
      this.near[i] += (near - this.near[i]) * pace;
    });

    // On a narrow screen the list runs over the stars, so they step back.
    const calm = wide ? 1 : 1 - 0.72 * Math.min(1, window.scrollY / (height * 0.35));
    paintStars(c, width, height, (view.x + view.y) / 900);
    const px = (i: number) => cx + (words[i].x - view.x) * view.scale;
    const py = (i: number) => cy + (words[i].y - view.y) * view.scale;
    // The list on the left keeps a dark background.
    const fade = (x: number) =>
      wide ? Math.min(1, Math.max(0, (x / width - 0.4) / 0.14)) : 1;
    /** Room for the header above, and for the text below. */
    const ends = (y: number) =>
      Math.min(1, Math.max(0, (y - 50) / 60)) *
      (wide ? 0.25 + 0.75 * Math.min(1, Math.max(0, (height * 0.84 - y) / 50)) : 1);

    words.forEach(({ links }, a) => {
      for (const b of links) {
        if (b < a) continue;
        const [one, other] = [this.near[a], this.near[b]];
        // Lines of the last word fade while those of the next one light up.
        const own =
          Math.min(1, Math.max(0, Math.max(one, other) * 2 - 1)) *
          Math.min(1, Math.min(one, other) * 2);
        const seen = calm * fade(Math.min(px(a), px(b)));
        const lines: [string, number, number][] = [
          ["#9ab8d0", 0.13 * this.light[a] * this.light[b] * seen, 1],
          ["#ffc79a", 0.65 * own * seen, 1.25],
        ];
        for (const [colour, alpha, wide] of lines) {
          if (alpha < 0.01) continue;
          c.globalAlpha = alpha;
          c.strokeStyle = colour;
          c.lineWidth = wide;
          c.beginPath();
          c.moveTo(px(a), py(a));
          c.lineTo(px(b), py(b));
          c.stroke();
        }
      }
    });

    c.textBaseline = "middle";
    const family = getComputedStyle(this.canvas).fontFamily;
    words.forEach(({ kind, links }, i) => {
      const [x, y] = [px(i), py(i)];
      if (x < -200 || x > width + 40 || y < -40 || y > height + 40) return;
      const alpha =
        calm * fade(x) * ends(y) * Math.max(0.12 + 0.88 * this.light[i], this.near[i]);
      const size = 1.6 + Math.min(links.length, 16) * 0.17 + this.near[i] * 2.4;
      c.fillStyle = colours[kind];
      c.globalAlpha = alpha * 0.14;
      c.beginPath();
      c.arc(x, y, size * 3.2, 0, 7);
      c.fill();
      c.globalAlpha = alpha;
      c.beginPath();
      c.arc(x, y, size, 0, 7);
      c.fill();
      if (this.near[i] > 0.75) {
        c.strokeStyle = "#ffc79a";
        c.globalAlpha = alpha * (this.near[i] - 0.75) * 4;
        c.lineWidth = 1.25;
        c.beginPath();
        c.arc(x, y, 15, 0, 7);
        c.stroke();
      }
    });

    // The chosen word gets its name first. Names that would lie over another stay away.
    if (!wide && calm < 0.8) {
      c.globalAlpha = 1;
      return left > 0.4;
    }
    const taken: [number, number, number][] = [];
    const named = words
      .flatMap((_, i) => (this.near[i] > 0.06 ? [i] : []))
      .sort(
        (a, b) =>
          Number(b === active) - Number(a === active) ||
          Number(word.links.includes(b)) - Number(word.links.includes(a)) ||
          words[b].links.length - words[a].links.length,
      );
    for (const i of named) {
      const [x, y] = [px(i), py(i)];
      const main = Math.min(1, Math.max(0, this.near[i] * 2 - 1));
      c.font = `600 ${14 + 3 * main}px ${family}`;
      const space = c.measureText(words[i].name).width;
      const gap = 11 + 13 * main;
      const goesLeft = x + gap + space > width - 12;
      const from = goesLeft ? x - gap - space : x + gap;
      const isHidden = taken.some(
        ([a, b, line]) => from < b + 8 && from + space > a - 8 && Math.abs(line - y) < 19,
      );
      if (isHidden || from < 8) continue;
      taken.push([from, from + space, y]);
      c.fillStyle = main > 0.5 ? "#ffffff" : "#c3d3dc";
      c.globalAlpha = calm * fade(x) * ends(y) * Math.min(1, this.near[i] * 2);
      c.fillText(words[i].name, from, y);
    }
    c.globalAlpha = 1;
    return left > 0.4;
  }
}
