/**
 * A made-up patch of sky for the comparison between Hubble and Roman. One unit is the width
 * of a Hubble picture. The places come from a fixed formula, so it is the same every time.
 */
const RATIO = 100;
const COLUMNS = 6;
const ROWS = 3;
const GAP = 0.34;
/** 18 squares that together cover 100 times the area of one Hubble picture. */
const TILE = Math.sqrt(RATIO / (COLUMNS * ROWS));
/** Hubble's picture lies in the middle of this one. */
const HOME = { column: 2, row: 1 };

export const romanTiles = Array.from({ length: COLUMNS * ROWS }, (_, index) => {
  const column = index % COLUMNS;
  const row = Math.floor(index / COLUMNS);
  const arch = (at: number) => 0.16 * (at - (COLUMNS - 1) / 2) ** 2;
  return {
    x: (column - HOME.column) * (TILE + GAP) - TILE / 2,
    y: (row - HOME.row) * (TILE + GAP) - TILE / 2 + arch(column) - arch(HOME.column),
    size: TILE,
  };
});
/** The full Moon is half a degree wide. Roman's 100 units cover 0.28 square degrees. */
const MOON = 0.5 / Math.sqrt(0.28 / RATIO);

const middle = { x: (TILE + GAP) / 2, y: 0.3 };
const wave = (n: number, k: number) => {
  const value = Math.sin(n * 127.1 + k * 311.7) * 43758.5453;
  return value - Math.floor(value);
};
const things = Array.from({ length: 1900 }, (_, i) => {
  // The first ones lie close to the middle, because we start there.
  const reach = i < 70 ? [1.5, 1.5] : i < 420 ? [8, 6] : [36, 24];
  return {
    x: (wave(i, 1) - 0.5) * reach[0] + (i < 420 ? 0 : middle.x),
    y: (wave(i, 2) - 0.5) * reach[1],
    size: (i < 70 ? 0.011 : i < 420 ? 0.05 : 0.09) * (0.35 + 2.4 * wave(i, 3) ** 5),
    turn: wave(i, 4) * Math.PI,
    flat: 0.3 + 0.7 * wave(i, 5),
    look: Math.floor(wave(i, 6) * 4),
  };
});
const looks = ["255 214 170", "170 205 255", "255 238 220", "255 178 150"];

function sprite(colour: string) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const c = canvas.getContext("2d")!;
  const glow = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  glow.addColorStop(0, "rgb(255 255 255 / 1)");
  glow.addColorStop(0.18, `rgb(${colour} / 0.85)`);
  glow.addColorStop(0.5, `rgb(${colour} / 0.22)`);
  glow.addColorStop(1, `rgb(${colour} / 0)`);
  c.fillStyle = glow;
  c.fillRect(0, 0, 64, 64);
  return canvas;
}

/** A spiral galaxy of a few thousand specks of light. */
function spiral() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 900;
  const c = canvas.getContext("2d")!;
  c.translate(450, 450);
  c.rotate(-0.5);
  c.scale(1, 0.62);
  c.globalCompositeOperation = "lighter";
  const glow = c.createRadialGradient(0, 0, 0, 0, 0, 430);
  glow.addColorStop(0, "rgb(255 236 205 / 1)");
  glow.addColorStop(0.07, "rgb(255 214 160 / 0.75)");
  glow.addColorStop(0.25, "rgb(170 160 200 / 0.24)");
  glow.addColorStop(1, "rgb(60 90 170 / 0)");
  c.fillStyle = glow;
  c.fillRect(-450, -450, 900, 900);
  for (let i = 0; i < 15000; i++) {
    const out = wave(i, 7) ** 0.8;
    const arm = (i % 2) * Math.PI;
    const stray = (wave(i, 8) - 0.5) * 2;
    const angle = arm + Math.log(0.1 + out) * 2.9 + stray * Math.abs(stray) * 1.5;
    const far = 14 + out * 385 + (wave(i, 9) - 0.5) * 60;
    const isPink = wave(i, 10) > 0.985;
    const size = isPink ? 5 : 1.2 + wave(i, 11) ** 6 * 6;
    c.fillStyle = isPink
      ? "rgb(255 130 150 / 0.22)"
      : out < 0.3
        ? "rgb(255 220 180 / 0.16)"
        : "rgb(165 200 255 / 0.16)";
    c.beginPath();
    c.arc(Math.cos(angle) * far, Math.sin(angle) * far, size, 0, 7);
    c.fill();
  }
  return canvas;
}

export class SkyField {
  private sprites = looks.map(sprite);
  private galaxy = spiral();

  constructor(private c: CanvasRenderingContext2D) {}

  /** `zoom` runs from 0, one Hubble picture, to 1, the whole of Roman's. */
  paint(width: number, height: number, zoom: number, names: { font: string }) {
    const { c } = this;
    const wide = width >= 768;
    const from = Math.min(width * 0.7, height * 0.62);
    const to = Math.min((width * (wide ? 0.62 : 0.92)) / 16.2, (height * 0.6) / 9.6);
    const scale = from * (to / from) ** zoom;
    // The camera glides from the middle of Hubble's picture to the middle of Roman's.
    const glide = (from / scale - 1) / (from / to - 1);
    const cx = width * (wide ? 0.62 : 0.5) - middle.x * glide * scale;
    const cy = height * (wide ? 0.52 : 0.66) - middle.y * glide * scale;
    c.globalAlpha = 1;
    c.globalCompositeOperation = "source-over";
    c.fillStyle = "#03060d";
    c.fillRect(0, 0, width, height);

    for (const { x, y, size, turn, flat, look } of things) {
      const [px, py, r] = [cx + x * scale, cy + y * scale, Math.max(size * scale, 1.1)];
      if (px < -r || px > width + r || py < -r || py > height + r) continue;
      c.save();
      c.translate(px, py);
      c.rotate(turn);
      c.scale(1, flat);
      c.globalAlpha = Math.min(1, 0.45 + r / 9);
      c.drawImage(this.sprites[look], -r * 1.6, -r * 1.6, r * 3.2, r * 3.2);
      c.restore();
    }
    const g = scale * 0.92;
    c.globalAlpha = 1;
    c.drawImage(this.galaxy, cx - g / 2, cy - g / 2, g, g);

    // Everything outside the picture that the telescope takes is darker.
    const roman = Math.min(Math.max((zoom - 0.62) / 0.3, 0), 1);
    const small = Math.min(Math.max(1 - zoom / 0.25, 0), 1);
    const shade = (alpha: number, frame: () => void) => {
      if (alpha <= 0) return;
      c.globalAlpha = alpha * 0.72;
      c.fillStyle = "#03060d";
      c.beginPath();
      c.rect(0, 0, width, height);
      frame();
      c.fill("evenodd");
    };
    const tiles = () => {
      for (const { x, y, size } of romanTiles) {
        c.rect(cx + x * scale, cy + y * scale, size * scale, size * scale);
      }
    };
    const hubble = () => c.rect(cx - scale / 2, cy - scale / 2, scale, scale);
    shade(small, hubble);
    shade(roman, tiles);

    c.font = names.font;
    c.lineWidth = 1.25;
    const outline = (alpha: number, colour: string, frame: () => void) => {
      c.globalAlpha = alpha;
      c.strokeStyle = colour;
      c.beginPath();
      frame();
      c.stroke();
    };
    outline(roman * 0.75, "#fff", tiles);
    outline(1, "#ffc79a", hubble);
    c.fillStyle = "#ffc79a";
    c.fillText("Hubble", cx - scale / 2, cy - scale / 2 - 8);
    if (roman > 0) {
      const top = romanTiles[2];
      c.setLineDash([5, 6]);
      outline(roman * 0.8, "#c3d3dc", () =>
        c.arc(cx + middle.x * scale, cy + middle.y * scale, (MOON / 2) * scale, 0, 7),
      );
      c.setLineDash([]);
      c.globalAlpha = roman;
      c.fillStyle = "#fff";
      c.fillText("Roman", cx + romanTiles[0].x * scale, cy + romanTiles[0].y * scale - 8);
      c.fillStyle = "#c3d3dc";
      const moonTop = cy + (middle.y - MOON / 2) * scale;
      c.fillText(
        "Full Moon",
        cx + middle.x * scale - 30,
        Math.min(moonTop, cy + top.y * scale) - 8,
      );
    }
    c.globalAlpha = 1;
  }
}
