/** The colours of real stars: blue, white, a little warm and orange. */
const tints = ["170 202 255", "226 236 255", "255 240 220", "255 206 160"];
const SIZE = 64;

/** A sharp point with a soft halo and four faint rays. */
function makeStar(tint: string) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIZE;
  const c = canvas.getContext("2d");
  if (!c) return canvas;
  const half = SIZE / 2;
  const halo = c.createRadialGradient(half, half, 0, half, half, half);
  halo.addColorStop(0, "#fff");
  halo.addColorStop(0.07, `rgb(${tint} / 0.95)`);
  halo.addColorStop(0.18, `rgb(${tint} / 0.24)`);
  halo.addColorStop(0.45, `rgb(${tint} / 0.05)`);
  halo.addColorStop(1, `rgb(${tint} / 0)`);
  c.fillStyle = halo;
  c.fillRect(0, 0, SIZE, SIZE);
  for (const [w, h] of [
    [SIZE, 1.6],
    [1.6, SIZE],
  ]) {
    const ray = c.createRadialGradient(half, half, 0, half, half, half);
    ray.addColorStop(0, `rgb(${tint} / 0.8)`);
    ray.addColorStop(1, `rgb(${tint} / 0)`);
    c.fillStyle = ray;
    c.fillRect(half - w / 2, half - h / 2, w, h);
  }
  return canvas;
}

const share = (value: number) => value - Math.floor(value);

/**
 * Stars that twinkle, each at its own pace. Only the small squares around them are painted
 * again, 24 times a second, so it costs next to nothing.
 */
export function startTwinkle(canvas: HTMLCanvasElement, isMoving: boolean) {
  const c = canvas.getContext("2d");
  if (!c) return () => {};
  const shapes = tints.map(makeStar);
  let stars: {
    x: number;
    y: number;
    size: number;
    shape: HTMLCanvasElement;
    pace: number;
    phase: number;
    low: number;
  }[] = [];
  const resize = () => {
    const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
    const [width, height] = [window.innerWidth, window.innerHeight];
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    // About one in every 100 by 100 pixels, with a limit for very large screens.
    const count = Math.min(190, Math.round((width * height) / 10_500));
    stars = Array.from({ length: count }, (_, i) => {
      const large = share(i * 0.7320508) ** 5;
      return {
        x: share(0.37 + i * 0.7548776662) * canvas.width,
        y: share(0.11 + i * 0.5698402909) * canvas.height,
        size: (7 + large * 23) * ratio,
        shape: shapes[Math.floor(share(i * 0.4142136) * shapes.length)],
        pace: 0.5 + share(i * 0.2360679) * 1.5,
        phase: share(i * 0.6457513) * Math.PI * 2,
        low: 0.08 + 0.3 * share(i * 0.3166247),
      };
    });
  };
  const paint = (time: number) => {
    for (const { x, y, size } of stars) {
      c.clearRect(x - size / 2 - 1, y - size / 2 - 1, size + 2, size + 2);
    }
    for (const { x, y, size, shape, pace, phase, low } of stars) {
      // A slow swell with a quick shimmer on top of it, as through moving air.
      const swell = 0.5 + 0.5 * Math.sin(time * pace + phase);
      const shimmer = 0.86 + 0.14 * Math.sin(time * pace * 5.3 + phase * 3);
      c.globalAlpha = isMoving ? low + (1 - low) * swell ** 2.2 * shimmer : 0.5;
      c.drawImage(shape, x - size / 2, y - size / 2, size, size);
    }
  };
  let frame = 0;
  let last = 0;
  const loop = (time: number) => {
    frame = requestAnimationFrame(loop);
    if (time - last < 41) return;
    last = time;
    paint(time / 1000);
  };
  const reset = () => {
    resize();
    paint(last / 1000);
  };
  reset();
  window.addEventListener("resize", reset);
  if (isMoving) frame = requestAnimationFrame(loop);
  return () => {
    cancelAnimationFrame(frame);
    window.removeEventListener("resize", reset);
  };
}
