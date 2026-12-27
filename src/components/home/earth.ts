import { paintStars } from "../stars";
import type { SkyDots } from "@/lib/orbit/sky-dots";

/** Where the camera is. The Earth's place and size are in pixels. */
export interface Camera {
  x: number;
  y: number;
  radius: number;
  longitude: number;
  latitude: number;
  /** How much of the satellites shows, from 0 to 1. */
  satellites: number;
}

export interface LandDots {
  /** x, y, z for each dot, one Earth radius from the middle. */
  places: Float32Array;
  /** A fixed random number per dot. A small Earth leaves out the higher ones. */
  ranks: Float32Array;
}

const RADIANS = Math.PI / 180;

/** Unpacks the file made by scripts/make-land-dots.mjs. */
export function readLand({
  count,
  land,
  bits,
}: {
  count: number;
  land: number;
  bits: string;
}) {
  const bytes = Uint8Array.from(atob(bits), (letter) => letter.charCodeAt(0));
  const dots: LandDots = {
    places: new Float32Array(land * 3),
    ranks: new Float32Array(land),
  };
  const golden = Math.PI * (3 - Math.sqrt(5));
  let at = 0;
  for (let i = 0; i < count; i++) {
    if (!(bytes[i >> 3] & (1 << (i & 7)))) continue;
    const z = 1 - (2 * (i + 0.5)) / count;
    const flat = Math.sqrt(1 - z * z);
    dots.places[at * 3] = flat * Math.cos(i * golden);
    dots.places[at * 3 + 1] = flat * Math.sin(i * golden);
    dots.places[at * 3 + 2] = z;
    dots.ranks[at] = (i * 0.754877666) % 1;
    at++;
  }
  return dots;
}

/** The direction of the Sun, to within a few degrees: enough to show day and night. */
export function sunDirection(now: number): [number, number, number] {
  const date = new Date(now);
  const day = (now - Date.UTC(date.getUTCFullYear(), 0, 1)) / 86_400_000;
  const latitude = -23.44 * Math.cos(((day + 10) / 365.24) * 2 * Math.PI) * RADIANS;
  const longitude = (0.5 - (day % 1)) * 2 * Math.PI;
  return [
    Math.cos(latitude) * Math.cos(longitude),
    Math.cos(latitude) * Math.sin(longitude),
    Math.sin(latitude),
  ];
}

/** Turns a place on Earth to where the camera sees it: right, up and towards us. */
export function turner(longitude: number, latitude: number) {
  const [sinLon, cosLon] = [Math.sin(longitude * RADIANS), Math.cos(longitude * RADIANS)];
  const [sinLat, cosLat] = [Math.sin(latitude * RADIANS), Math.cos(latitude * RADIANS)];
  return (x: number, y: number, z: number): [number, number, number] => {
    const forward = cosLon * x + sinLon * y;
    return [
      cosLon * y - sinLon * x,
      cosLat * z - sinLat * forward,
      cosLat * forward + sinLat * z,
    ];
  };
}

export function placeOnEarth(latitude: number, longitude: number) {
  const flat = Math.cos(latitude * RADIANS);
  return [
    flat * Math.cos(longitude * RADIANS),
    flat * Math.sin(longitude * RADIANS),
    Math.sin(latitude * RADIANS),
  ] as const;
}

/** From night to full daylight. */
const shades = ["#6f93b8", "#93b8d6", "#c2dcec", "#ffffff"];
const strength = [0.62, 0.75, 0.9, 1];

/** Draws the Earth as dots of land, lit by the Sun as it is now, with a thin layer of air. */
export class EarthPainter {
  private context: CanvasRenderingContext2D | null;
  private width = 0;
  private height = 0;
  private places = new Float32Array(0);
  land?: LandDots;
  sky?: SkyDots & { madeAt: number };

  constructor(private canvas: HTMLCanvasElement) {
    this.context = canvas.getContext("2d");
  }

  resize(width: number, height: number) {
    const ratio = Math.min(window.devicePixelRatio || 1, 1.5, 2560 / width);
    [this.width, this.height] = [width, height];
    this.canvas.width = Math.round(width * ratio);
    this.canvas.height = Math.round(height * ratio);
    this.context?.setTransform(ratio, 0, 0, ratio, 0, 0);
  }

  paint(camera: Camera, now: number, scroll: number) {
    const { context: c, width, height } = this;
    if (!c) return;
    const { y: cy, radius } = camera;
    paintStars(c, width, height, scroll);
    if (cy - radius > height * 1.15) return;
    this.paintEarth(camera, now);
  }

  /** Only the Earth, on whatever is already there. */
  paintEarth(camera: Camera, now: number) {
    const c = this.context;
    if (!c) return;
    const { x: cx, y: cy, radius } = camera;

    const turn = turner(camera.longitude, camera.latitude);
    const sun = turn(...sunDirection(now));
    this.paintAir(cx, cy, radius, sun);
    if (this.land) this.paintLand(this.land, camera, turn, sun);
    if (this.sky && camera.satellites > 0.01) this.paintSky(this.sky, camera, turn, now);
    c.globalAlpha = 1;
  }

  /** The dark ball with its glowing edge. The glow is brightest on the side of the Sun. */
  private paintAir(cx: number, cy: number, radius: number, sun: number[]) {
    const { width, height } = this;
    const c = this.context!;
    const thick = Math.min(radius * 0.16, height * 0.2);
    const day = 0.5 + 0.5 * sun[1];
    const halo = (x: number, y: number, size: number, alpha: number) => {
      const glow = c.createRadialGradient(x, y, radius * 0.985, x, y, radius + size);
      glow.addColorStop(0, "rgb(170 226 255 / 0.95)");
      glow.addColorStop(0.06, "rgb(96 184 248 / 0.55)");
      glow.addColorStop(0.3, "rgb(44 122 214 / 0.2)");
      glow.addColorStop(1, "rgb(20 70 170 / 0)");
      c.globalAlpha = alpha;
      c.fillStyle = glow;
      c.fillRect(0, 0, width, height);
    };
    halo(cx, cy, thick, 0.5 + 0.2 * day);
    const shift = Math.min(radius * 0.02, 10);
    halo(cx + sun[0] * shift, cy - sun[1] * shift, thick * 1.1, 0.45);

    c.globalAlpha = 1;
    const side = c.createLinearGradient(
      cx + sun[0] * radius,
      cy - sun[1] * radius,
      cx - sun[0] * radius,
      cy + sun[1] * radius,
    );
    side.addColorStop(0, "#0d3f6e");
    side.addColorStop(0.45, "#08233f");
    side.addColorStop(1, "#030a16");
    c.fillStyle = side;
    c.beginPath();
    c.arc(cx, cy, radius, 0, 7);
    c.fill();
    // The air also shows just inside the edge.
    const rim = c.createRadialGradient(cx, cy, radius * 0.9, cx, cy, radius);
    rim.addColorStop(0, "rgb(90 180 250 / 0)");
    rim.addColorStop(0.8, "rgb(90 180 250 / 0.12)");
    rim.addColorStop(1, "rgb(170 226 255 / 0.55)");
    c.fillStyle = rim;
    c.fill();
  }

  private paintLand(
    { places, ranks }: LandDots,
    { x: cx, y: cy, radius }: Camera,
    turn: ReturnType<typeof turner>,
    sun: number[],
  ) {
    const { width, height } = this;
    const c = this.context!;
    const share = Math.min(1, (radius / 620) ** 1.4 + 0.2);
    const size = Math.max(1.35, Math.min(2.2, radius / 420));
    const groups: number[][] = shades.map(() => []);
    for (let i = 0; i < ranks.length; i++) {
      if (ranks[i] > share) continue;
      const [x, y, z] = turn(places[i * 3], places[i * 3 + 1], places[i * 3 + 2]);
      if (z < 0.02) continue;
      const [px, py] = [cx + x * radius, cy - y * radius];
      if (px < 0 || px > width || py < 0 || py > height) continue;
      const light = x * sun[0] + y * sun[1] + z * sun[2];
      groups[light < -0.08 ? 0 : light < 0.12 ? 1 : light < 0.4 ? 2 : 3].push(px, py, z);
    }
    groups.forEach((group, shade) => {
      c.fillStyle = shades[shade];
      c.globalAlpha = strength[shade];
      for (let i = 0; i < group.length; i += 3) {
        // Near the edge we look along the ground, so a dot gets flatter.
        const flat = size * (0.45 + 0.55 * group[i + 2]);
        c.fillRect(group[i] - size / 2, group[i + 1] - flat / 2, size, flat);
      }
    });
  }

  private paintSky(
    sky: SkyDots & { madeAt: number },
    { x: cx, y: cy, radius, satellites }: Camera,
    turn: ReturnType<typeof turner>,
    now: number,
  ) {
    const c = this.context!;
    if (this.places.length !== sky.count * 3)
      this.places = new Float32Array(sky.count * 3);
    const { places } = this;
    sky.at((now - sky.madeAt) / 1000, places);
    c.fillStyle = "#8fe8c4";
    c.globalAlpha = 0.85 * satellites;
    for (let i = 1; i < sky.count; i++) {
      // They appear one after another.
      if ((i * 0.6180339887) % 1 > satellites) continue;
      const [x, y, z] = turn(places[i * 3], places[i * 3 + 1], places[i * 3 + 2]);
      if (z < 0 && x * x + y * y < 1) continue;
      c.fillRect(cx + x * radius - 0.9, cy - y * radius - 0.9, 1.8, 1.8);
    }
    const [x, y, z] = turn(places[0], places[1], places[2]);
    if (z < 0 && x * x + y * y < 1) return;
    const [px, py] = [cx + x * radius, cy - y * radius];
    c.globalAlpha = satellites;
    c.strokeStyle = c.fillStyle = "#fff";
    c.lineWidth = 1.5;
    c.beginPath();
    c.arc(px, py, 7, 0, 7);
    c.stroke();
    c.fillRect(px - 1.5, py - 1.5, 3, 3);
    c.font = `600 14px ${getComputedStyle(this.canvas).fontFamily}`;
    c.textBaseline = "middle";
    c.fillText("ISS", px + 14, py);
  }

  /** Small lights on other places. */
  paintPlaces(
    places: readonly { latitude: number; longitude: number }[],
    { x: cx, y: cy, radius, longitude, latitude }: Camera,
    alpha: number,
  ) {
    const c = this.context;
    if (!c) return;
    const turn = turner(longitude, latitude);
    c.fillStyle = "#ffc79a";
    for (const place of places) {
      const [x, y, z] = turn(...placeOnEarth(place.latitude, place.longitude));
      if (z < 0.05) continue;
      c.globalAlpha = alpha * Math.min(1, z * 4);
      c.beginPath();
      c.arc(cx + x * radius, cy - y * radius, 2.6, 0, 7);
      c.fill();
    }
    c.globalAlpha = 1;
  }

  /** A place on the ground that sends out a ring each second, tied to the countdown. */
  paintPad(
    x: number,
    y: number,
    frame: DOMRect | undefined,
    beat: number,
    alpha: number,
  ) {
    const c = this.context;
    if (!c || alpha < 0.01) return;
    c.fillStyle = "#ffc79a";
    c.strokeStyle = "#ffc79a";
    if (frame && y > frame.bottom) {
      const middle = frame.top + frame.height / 2;
      c.globalAlpha = alpha * 0.6;
      c.lineWidth = 1;
      c.beginPath();
      if (x > frame.right + 40) {
        c.moveTo(frame.right, middle);
        c.arcTo(x, middle, x, y, 28);
      } else c.moveTo(x, frame.bottom);
      c.lineTo(x, y);
      c.stroke();
    }
    c.globalAlpha = alpha * (1 - beat) * 0.9;
    c.lineWidth = 1.5;
    c.beginPath();
    c.ellipse(x, y, 4 + beat * 30, (4 + beat * 30) * 0.42, 0, 0, 7);
    c.stroke();
    c.globalAlpha = alpha;
    c.beginPath();
    c.arc(x, y, 3.5, 0, 7);
    c.fill();
  }
}
