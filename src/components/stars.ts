const stars = Array.from({ length: 260 }, (_, index) => ({
  x: (index * 0.754877666) % 1,
  y: (index * 0.569840296) % 1,
  depth: 0.2 + 0.8 * ((index * 0.3819660113) % 1) ** 2,
}));

/** A few bright ones with a soft halo. They always glow a little. */
const bright = Array.from({ length: 13 }, (_, index) => ({
  x: (0.13 + index * 0.6180339887) % 1,
  y: (0.31 + index * 0.4142135623) % 1,
  size: 15 + ((index * 7) % 5) * 6,
  tint: index % 3,
}));
const tints = ["190 214 255", "255 244 230", "255 216 180"];
let halos: HTMLCanvasElement[] | undefined;

const makeHalos = () =>
  tints.map((tint) => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 96;
    const c = canvas.getContext("2d")!;
    const glow = c.createRadialGradient(48, 48, 0, 48, 48, 48);
    glow.addColorStop(0, "#fff");
    glow.addColorStop(0.05, `rgb(${tint} / 0.9)`);
    glow.addColorStop(0.13, `rgb(${tint} / 0.22)`);
    glow.addColorStop(0.34, `rgb(${tint} / 0.07)`);
    glow.addColorStop(1, `rgb(${tint} / 0)`);
    c.fillStyle = glow;
    c.fillRect(0, 0, 96, 96);
    return canvas;
  });

/** A black sky with stars. Near ones move a little faster than far ones. */
export function paintStars(
  c: CanvasRenderingContext2D,
  width: number,
  height: number,
  scroll: number,
) {
  c.globalAlpha = 1;
  c.fillStyle = "#03060d";
  c.fillRect(0, 0, width, height);
  c.fillStyle = "#fff";
  for (const { x, y, depth } of stars) {
    const top = ((((y - scroll * depth * 0.08) % 1) + 1) % 1) * height;
    c.globalAlpha = depth * 0.8;
    c.fillRect(x * width, top, depth * 1.7, depth * 1.7);
  }
  halos ??= makeHalos();
  c.globalAlpha = 0.72;
  for (const { x, y, size, tint } of bright) {
    const top = ((((y - scroll * 0.05) % 1) + 1) % 1) * (height + size) - size;
    c.drawImage(halos[tint], x * width - size / 2, top, size, size);
  }
  c.globalAlpha = 1;
}
