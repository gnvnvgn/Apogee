/**
 * Made-up pictures of the sky, worked out by a formula: a cloud of dust and a galaxy. They
 * are painted bit by bit, so the page stays quick.
 */
const WIDE = 720;
const HIGH = 450;

const hash = (x: number, y: number) => {
  const value = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return value - Math.floor(value);
};
const table = new Float32Array(256 * 256);
for (let i = 0; i < table.length; i++) table[i] = hash(i % 256, i >> 8);

function noise(x: number, y: number) {
  const [ix, iy] = [Math.floor(x), Math.floor(y)];
  let [fx, fy] = [x - ix, y - iy];
  fx = fx * fx * (3 - 2 * fx);
  fy = fy * fy * (3 - 2 * fy);
  const [x0, x1] = [ix & 255, (ix + 1) & 255];
  const [y0, y1] = [(iy & 255) << 8, ((iy + 1) & 255) << 8];
  const top = table[y0 + x0] + (table[y0 + x1] - table[y0 + x0]) * fx;
  const low = table[y1 + x0] + (table[y1 + x1] - table[y1 + x0]) * fx;
  return top + (low - top) * fy;
}
/** Layers of noise on top of each other, as in clouds. */
function layers(x: number, y: number, count: number) {
  let [sum, size] = [0, 0.5];
  for (let i = 0; i < count; i++) {
    sum += size * noise(x, y);
    x = x * 2.03 + 17.3;
    y = y * 2.03 + 9.1;
    size *= 0.5;
  }
  return sum / (1 - 0.5 ** count);
}
const step = (from: number, to: number, value: number) => {
  const share = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return share * share * (3 - 2 * share);
};

export interface Pair {
  before: HTMLCanvasElement;
  after: HTMLCanvasElement;
}

function makeCanvas(width = WIDE, height = HIGH) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

/** Fills two pictures row by row, with a pause now and then. */
async function fill(
  count: number,
  colour: (x: number, y: number, out: Float32Array) => void,
  isOver: () => boolean,
) {
  const images = Array.from({ length: count }, () => new ImageData(WIDE, HIGH));
  const out = new Float32Array(count * 3);
  let started = performance.now();
  for (let y = 0; y < HIGH; y++) {
    for (let x = 0; x < WIDE; x++) {
      colour((x - WIDE / 2) / HIGH, (y - HIGH / 2) / HIGH, out);
      const at = (y * WIDE + x) * 4;
      images.forEach(({ data }, i) => {
        // Bright light bends towards white, as in a photo.
        for (let k = 0; k < 3; k++) data[at + k] = 255 * (1 - Math.exp(-out[i * 3 + k]));
        data[at + 3] = 255;
      });
    }
    if (performance.now() - started > 5) {
      await new Promise((done) => setTimeout(done, 12));
      if (isOver()) return;
      started = performance.now();
    }
  }
  return images.map((image) => {
    const canvas = makeCanvas();
    canvas.getContext("2d")!.putImageData(image, 0, 0);
    return canvas;
  });
}

function addStar(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  tint: string,
  alpha: number,
) {
  const glow = c.createRadialGradient(x, y, 0, x, y, size);
  glow.addColorStop(0, `rgb(255 255 255 / ${alpha})`);
  glow.addColorStop(0.16, `rgb(${tint} / ${alpha * 0.8})`);
  glow.addColorStop(0.42, `rgb(${tint} / ${alpha * 0.16})`);
  glow.addColorStop(1, `rgb(${tint} / 0)`);
  c.fillStyle = glow;
  c.fillRect(x - size, y - size, size * 2, size * 2);
}

/** The large picture: the soft cloud, enlarged, with sharp stars on top. */
function enlarge(small: HTMLCanvasElement) {
  const canvas = makeCanvas(WIDE * 2, HIGH * 2);
  const c = canvas.getContext("2d")!;
  c.imageSmoothingQuality = "high";
  c.drawImage(small, 0, 0, canvas.width, canvas.height);
  c.globalCompositeOperation = "lighter";
  return { canvas, c };
}

/** A cloud where stars form. In infrared light the dust is nearly clear. */
export async function paintDust(isOver: () => boolean): Promise<Pair | undefined> {
  const thickness = (x: number, y: number) => {
    const bend = layers(x * 2.1 + 5, y * 2.1 + 2, 4);
    const cloud = layers(x * 3.2 + bend * 1.7 + 11, y * 2.5 + bend * 1.5 + 7, 6);
    // Thick below and in tall pillars, thin above.
    const pillar =
      Math.exp(-(((x + 0.1 + y * 0.1) / 0.13) ** 2)) * step(-0.42, 0.02, y) +
      Math.exp(-(((x - 0.24 - y * 0.12) / 0.09) ** 2)) * step(-0.2, 0.16, y) +
      Math.exp(-(((x + 0.46) / 0.1) ** 2)) * step(-0.05, 0.3, y);
    return step(0.42, 0.72, cloud * 0.72 + pillar * 0.34 + step(0.05, 0.62, y) * 0.3);
  };
  const made = await fill(
    2,
    (x, y, out) => {
      const dust = thickness(x, y);
      const lit = Math.max(0, dust - thickness(x + 0.012, y - 0.02)) * 3.2;
      const haze = layers(x * 1.7 + 31, y * 1.7 + 14, 5);
      const near = Math.exp(-((x - 0.12) ** 2 + (y + 0.42) ** 2) * 2.6);
      const glow = haze * haze * (0.35 + 1.5 * near);
      const clear = 1 - dust;
      out[0] = glow * 0.36 * clear + dust * 0.075 + lit * 1.15;
      out[1] = glow * 0.72 * clear + dust * 0.042 + lit * 0.62;
      out[2] = glow * 0.95 * clear + dust * 0.03 + lit * 0.3;
      const wisp = dust * (0.3 + haze * 0.7);
      out[3] = 0.03 + glow * 0.22 + wisp * 0.36 + lit * 0.5;
      out[4] = 0.022 + glow * 0.13 + wisp * 0.15 + lit * 0.24;
      out[5] = 0.045 + glow * 0.24 + wisp * 0.06 + lit * 0.1;
    },
    isOver,
  );
  if (!made) return;
  const [before, after] = made.map(enlarge);
  for (let i = 0; i < 1050; i++) {
    const [u, v] = [hash(i, 3), hash(i, 8)];
    const isInside = i > 620;
    // Many young stars are hidden in the thick parts.
    const x = isInside ? (u + hash(i, 21) + hash(i, 34)) / 3 : u;
    const y = isInside ? 0.32 + 0.68 * v : v;
    const dust = thickness(((x - 0.5) * WIDE) / HIGH, y - 0.5);
    const size = 2.5 + 15 * hash(i, 5) ** 9 + 2.6 * hash(i, 6);
    const tint = ["190 212 255", "255 240 220", "255 205 165"][i % 3];
    const [px, py] = [x * WIDE * 2, y * HIGH * 2];
    const alpha = 0.35 + 0.65 * hash(i, 7);
    if (!isInside && dust < 0.75 && i % 3) {
      addStar(before.c, px, py, size * 0.9, tint, alpha * (1 - dust) ** 2);
    }
    addStar(
      after.c,
      px,
      py,
      size * (isInside ? 1.15 : 1),
      isInside ? "255 196 140" : tint,
      alpha,
    );
  }
  return { before: before.canvas, after: after.canvas };
}

/** A spiral galaxy, and how it looked to a mirror with the wrong shape. */
export async function paintGalaxy(isOver: () => boolean): Promise<Pair | undefined> {
  const [cos, sin] = [Math.cos(0.5), Math.sin(0.5)];
  const made = await fill(
    1,
    (sx, sy, out) => {
      // It lies a little on its side.
      const x = (sx - 0.12) * cos + sy * sin;
      const y = (-(sx - 0.12) * sin + sy * cos) * 1.38;
      const r = Math.hypot(x, y) + 1e-4;
      const angle = Math.atan2(y, x);
      const grain = layers(x * 11 + 40, y * 11 + 40, 5);
      const swirl = angle * 2 - Math.log(r) * 6.2 + (grain - 0.5) * 2.2;
      const arm = (0.5 + 0.5 * Math.cos(swirl)) ** 2.4;
      const lane = (0.5 + 0.5 * Math.cos(swirl + 0.95)) ** 7 * step(0.03, 0.12, r);
      const disk = Math.exp(-r / 0.16) * step(0.78, 0.4, r);
      const stars = disk * (0.24 + 2.2 * arm * (0.4 + grain)) * (1 - 0.72 * lane);
      const core = Math.exp(-r / 0.032) * 3.4 + Math.exp(-r / 0.085) * 0.7;
      const young = arm * disk * step(0.56, 0.74, layers(x * 26 + 9, y * 26 + 3, 3)) * 3;
      const blue = step(0.05, 0.3, r);
      out[0] = 0.012 + stars * (1.05 - 0.45 * blue) + core * 1.05 + young * 0.95;
      out[1] = 0.014 + stars * (0.92 - 0.12 * blue) + core * 0.82 + young * 0.4;
      out[2] = 0.024 + stars * (0.72 + 0.55 * blue) + core * 0.52 + young * 0.62;
    },
    isOver,
  );
  if (!made) return;
  const { canvas: after, c } = enlarge(made[0]);
  for (let i = 0; i < 1500; i++) {
    const isIn = i > 220;
    const r = 0.05 + 0.44 * hash(i, 4) ** 0.8;
    const angle = (Math.log(r) * 6.2 + (hash(i, 9) - 0.5) * 1.5) / 2 + (i % 2) * Math.PI;
    const [a, b] = [Math.cos(angle) * r, (Math.sin(angle) * r) / 1.38];
    const x = isIn ? a * cos - b * sin + 0.12 : ((hash(i, 3) - 0.5) * WIDE) / HIGH;
    const y = isIn ? a * sin + b * cos : hash(i, 8) - 0.5;
    const size = isIn ? 1.6 + 2.4 * hash(i, 5) : 2.5 + 20 * hash(i, 5) ** 9;
    addStar(
      c,
      WIDE + x * HIGH * 2,
      HIGH + y * HIGH * 2,
      size,
      ["180 208 255", "255 226 196", "255 190 205"][i % 3],
      isIn ? 0.55 * (1 - r * 1.6) + 0.08 : 0.85,
    );
  }
  // A wrong mirror keeps a sharp point, but spreads most of the light around it.
  const before = makeCanvas(WIDE * 2, HIGH * 2);
  const b = before.getContext("2d")!;
  b.imageSmoothingQuality = "high";
  const shrink = (times: number) => {
    let from: HTMLCanvasElement = after;
    for (let by = 2; by <= times; by *= 2) {
      const next = makeCanvas((WIDE * 2) / by, (HIGH * 2) / by);
      next.getContext("2d")!.drawImage(from, 0, 0, next.width, next.height);
      from = next;
    }
    return from;
  };
  b.drawImage(shrink(16), 0, 0, before.width, before.height);
  b.globalAlpha = 0.45;
  b.drawImage(shrink(8), 0, 0, before.width, before.height);
  b.globalAlpha = 0.13;
  b.drawImage(after, 0, 0);
  return { before, after };
}
