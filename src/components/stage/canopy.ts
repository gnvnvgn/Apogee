import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  DynamicDrawUsage,
  Group,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshStandardMaterial,
} from "three";
import { mix } from "./kit";

const ROWS = 18;
const COLUMNS = 5;

export interface CanopyShape {
  /** 0 is a thin bundle that streams in the wind, 1 is full. */
  open: number;
  /** How far a hook pulls the top up, out of shape. */
  pull?: number;
  /** 1 lies flat on the water. */
  flat?: number;
  seconds: number;
}

/**
 * A parachute of strips of cloth with lines below it. The point where all lines meet is at
 * the origin, and the cloth hangs above it.
 */
export class Canopy {
  readonly group = new Group();
  private cloth: Mesh<BufferGeometry, MeshStandardMaterial>;
  private lines: LineSegments<BufferGeometry, LineBasicMaterial>;
  private last = "";

  constructor(
    private radius: number,
    private long: number,
    private gores: number,
    colour: (gore: number, share: number) => string | undefined,
  ) {
    const points = gores * (COLUMNS + 1) * (ROWS + 1);
    const colours = new Float32Array(points * 3);
    const index: number[] = [];
    let at = 0;
    for (let gore = 0; gore < gores; gore++) {
      for (let row = 0; row <= ROWS; row++) {
        const paint = new Color(colour(gore, row / ROWS) ?? "#ffffff");
        for (let column = 0; column <= COLUMNS; column++) {
          paint.toArray(colours, at * 3);
          // Some strips are left open, so that air can get through.
          const isOpen = row === ROWS || column === COLUMNS;
          if (!isOpen && colour(gore, (row + 0.5) / ROWS)) {
            const next = at + COLUMNS + 1;
            index.push(at, next, at + 1, at + 1, next, next + 1);
          }
          at++;
        }
      }
    }
    const geometry = new BufferGeometry();
    const places = new BufferAttribute(new Float32Array(points * 3), 3);
    places.setUsage(DynamicDrawUsage);
    geometry.setAttribute("position", places);
    geometry.setAttribute("color", new BufferAttribute(colours, 3));
    geometry.setIndex(index);
    this.cloth = new Mesh(
      geometry,
      new MeshStandardMaterial({
        vertexColors: true,
        side: DoubleSide,
        roughness: 0.78,
        // Daylight shines through thin cloth.
        emissive: "#3a322b",
      }),
    );
    this.cloth.castShadow = true;
    this.cloth.frustumCulled = false;
    const lines = new BufferGeometry();
    const ends = new BufferAttribute(new Float32Array(gores * 6), 3);
    ends.setUsage(DynamicDrawUsage);
    lines.setAttribute("position", ends);
    this.lines = new LineSegments(
      lines,
      new LineBasicMaterial({ color: "#e9ecef", transparent: true, opacity: 0.72 }),
    );
    this.lines.frustumCulled = false;
    this.group.add(this.cloth, this.lines);
  }

  /** Height of the top of the cloth above the point where the lines meet. */
  top({ open, pull = 0 }: Omit<CanopyShape, "seconds">) {
    const curve = mix(0.3, 1.72, open);
    const arc = (this.radius * 1.5) / curve;
    const deep = mix(this.radius * 1.5, arc * (1 - Math.cos(curve)), open);
    return this.long + deep * (1 + 0.45 * pull);
  }

  set(shape: CanopyShape) {
    const { open, pull = 0, flat = 0, seconds } = shape;
    const key = `${open.toFixed(4)}${pull.toFixed(4)}${flat.toFixed(4)}${seconds.toFixed(2)}`;
    if (key === this.last) return;
    this.last = key;
    const { radius, long, gores } = this;
    const curve = mix(0.3, 1.72, open);
    const cloth = radius * 1.5;
    const arc = cloth / curve;
    const thin = mix(0.12, 1, open ** 0.85);
    const breath = 1 + 0.025 * Math.sin(seconds * 2.3);
    const { position } = this.cloth.geometry.attributes;
    const ends = this.lines.geometry.getAttribute("position");
    let at = 0;
    const deep = mix(cloth, arc * (1 - Math.cos(curve)), open);
    const meet = long;
    for (let gore = 0; gore < gores; gore++) {
      for (let row = 0; row <= ROWS; row++) {
        const share = 0.055 + (0.945 * row) / ROWS;
        const angle = share * curve;
        for (let column = 0; column <= COLUMNS; column++) {
          const across = column / COLUMNS;
          const turn = ((gore + across) / gores) * Math.PI * 2;
          const puff = Math.sin(across * Math.PI);
          let r = arc * Math.sin(angle) * thin * breath;
          // Folds in a closed parachute, soft bulges between the lines in an open one.
          r *= 1 + (0.055 * open + 0.5 * (1 - open)) * puff * (0.25 + share);
          const sway =
            Math.sin(turn * 3 + seconds * 6.1 + share * 5) *
            (0.02 + 0.07 * (1 - open) + 0.05 * pull);
          r *= 1 + sway * share;
          let y = mix(
            cloth * (1 - share),
            arc * (Math.cos(angle) - Math.cos(curve)),
            open,
          );
          y += 0.07 * radius * puff * open * share ** 6;
          y += pull * deep * 0.45 * (1 - share) ** 1.6;
          r *= 1 - pull * (0.78 - 0.25 * share) * (1 - 0.35 * share);
          let height = y + meet;
          if (flat) {
            // On the water: a wide sheet with wrinkles.
            const wrinkle =
              0.2 +
              0.09 * Math.sin(turn * 5 + share * 9 + seconds * 0.9) +
              0.13 * Math.sin(turn * 2 - share * 6 + seconds * 0.7) * share;
            height = mix(height, wrinkle, flat);
            r = mix(r, radius * share * (1.15 + 0.22 * Math.sin(turn * 3 + 1)), flat);
          }
          position.setXYZ(at++, Math.cos(turn) * r, height, Math.sin(turn) * r);
          if (row === ROWS && column === 0) {
            ends.setXYZ(gore * 2, Math.cos(turn) * r, height, Math.sin(turn) * r);
            ends.setXYZ(
              gore * 2 + 1,
              -flat * radius * 0.35,
              flat * 0.05,
              flat * radius * 1.36,
            );
          }
        }
      }
    }
    position.needsUpdate = ends.needsUpdate = true;
    this.cloth.geometry.computeVertexNormals();
  }
}
