import {
  BoxGeometry,
  type BufferGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  SphereGeometry,
} from "three";
import { bar, merge, type Point } from "../stage/kit";
import { paintTexture, series } from "../three/studio";

const box = (w: number, h: number, d: number, x: number, y: number, z: number) =>
  new BoxGeometry(w, h, d).translate(x, y, z);

/** Rooms behind the glass: blinds, a bit of sky, and some lamps that burn at night. */
function rooms(columns: number, floors: number, lit: boolean) {
  const next = series(9);
  return paintTexture(1024, 256, (c, w, h) => {
    const [a, b] = [w / columns, h / floors];
    for (let x = 0; x < columns; x++) {
      for (let y = 0; y < floors; y++) {
        const [isOn, blind, warm] = [next() < 0.42, next(), next()];
        const [left, high] = [x * a, y * b];
        if (lit) {
          c.fillStyle = isOn ? (warm < 0.7 ? "#ffd9a0" : "#dbe8f2") : "#04060a";
          c.fillRect(left, high, a, b);
          if (isOn) {
            // Desks and people in front of the light.
            c.fillStyle = "rgb(20 14 8 / 0.6)";
            c.fillRect(left + a * 0.15, high + b * 0.72, a * 0.5, b * 0.28);
            c.fillRect(left + a * (0.2 + warm * 0.4), high + b * 0.55, a * 0.1, b * 0.45);
          }
          continue;
        }
        const sky = c.createLinearGradient(0, high, 0, high + b);
        sky.addColorStop(0, "#41586a");
        sky.addColorStop(1, "#16202a");
        c.fillStyle = sky;
        c.fillRect(left, high, a, b);
        if (blind < 0.45) {
          c.fillStyle = "rgb(214 210 198 / 0.75)";
          c.fillRect(left + 2, high, a - 4, b * (0.25 + blind));
        }
      }
    }
  });
}

/** Everything that is built, sorted by what it is made of, so that it is drawn quickly. */
export class Buildings {
  readonly group = new Group();
  /** The windows. They light up in the dark. */
  readonly glass = new MeshStandardMaterial({
    map: rooms(18, 3, false),
    emissive: "#ffffff",
    emissiveMap: rooms(18, 3, true),
    roughness: 0.18,
    metalness: 0.1,
  });
  private parts = {
    wall: [] as BufferGeometry[],
    white: [] as BufferGeometry[],
    metal: [] as BufferGeometry[],
    dark: [] as BufferGeometry[],
    stone: [] as BufferGeometry[],
    yellow: [] as BufferGeometry[],
    red: [] as BufferGeometry[],
    lamp: [] as BufferGeometry[],
    glass: [] as BufferGeometry[],
  };

  constructor(private lamp: MeshStandardMaterial) {}

  /** A box for the air in the building: slats on the sides and a fan on top. */
  private machine(x: number, y: number, z: number, size = 1) {
    const { metal, dark, white } = this.parts;
    white.push(box(3 * size, 1.5 * size, 2.2 * size, x, y + 0.95 * size, z));
    for (let i = 0; i < 6; i++) {
      const at = y + (0.45 + i * 0.2) * size;
      dark.push(box(2.6 * size, 0.07 * size, 2.26 * size, x, at, z));
    }
    for (const side of [-0.7, 0.7]) {
      metal.push(
        new CylinderGeometry(0.55 * size, 0.55 * size, 0.22 * size, 20).translate(
          x + side * size,
          y + 1.8 * size,
          z,
        ),
      );
      dark.push(
        new CylinderGeometry(0.46 * size, 0.46 * size, 0.03, 20).translate(
          x + side * size,
          y + 1.93 * size,
          z,
        ),
      );
    }
    metal.push(
      box(2.6 * size, 0.2 * size, 0.2, x, y + 0.1 * size, z - 0.8 * size),
      box(2.6 * size, 0.2 * size, 0.2, x, y + 0.1 * size, z + 0.8 * size),
    );
  }

  /**
   * An office with three floors of glass between posts of concrete, ledges against the sun, a
   * stairwell, and an entrance. `face` is the side of the entrance.
   */
  office(x: number, z: number, w: number, h: number, d: number, face: 1 | -1 = 1) {
    const { wall, white, metal, dark, stone, glass, lamp } = this.parts;
    const floor = h / 3;
    const inside = new BoxGeometry(w - 0.7, h, d - 0.7);
    const uv = inside.getAttribute("uv");
    // Only the walls have rooms behind them.
    for (let i = 8; i < 16; i++) uv.setXY(i, 0.005, 0.99);
    glass.push(inside.translate(x, h / 2, z));
    stone.push(box(w + 3, 0.25, d + 3, x, 0.12, z));
    for (let i = 0; i <= 3; i++) {
      const y = i * floor;
      const thick = i === 3 ? 1.1 : i ? 1.15 : 0.7;
      wall.push(box(w, thick, d, x, y + (i ? 0 : 0.35), z));
      if (!i) continue;
      // A ledge that keeps the sun out of the rooms below.
      const ledge = y - thick / 2 - 0.05;
      white.push(box(w + 1.7, 0.12, d + 1.7, x, ledge, z));
    }
    const posts = (long: number, out: number, isAcross: boolean) => {
      const count = Math.max(3, Math.round(long / 3.9));
      for (let i = 0; i <= count; i++) {
        const at = -long / 2 + (long * i) / count;
        for (const side of [-1, 1]) {
          const [px, pz] = isAcross ? [x + at, z + side * out] : [x + side * out, z + at];
          wall.push(box(isAcross ? 0.42 : 0.6, h, isAcross ? 0.6 : 0.42, px, h / 2, pz));
          if (i === count) continue;
          for (const part of [1 / 3, 2 / 3]) {
            const more = (part * long) / count;
            metal.push(
              isAcross
                ? box(0.09, h, 0.12, px + more, h / 2, pz - side * 0.2)
                : box(0.12, h, 0.09, px - side * 0.2, h / 2, pz + more),
            );
          }
        }
      }
    };
    posts(w, d / 2 - 0.1, true);
    posts(d, w / 2 - 0.1, false);
    // The edge of the roof, gravel, and what stands on it.
    for (const side of [-1, 1]) {
      wall.push(
        box(w + 0.3, 0.9, 0.3, x, h + 0.9, z + (side * d) / 2),
        box(0.3, 0.9, d + 0.3, x + (side * w) / 2, h + 0.9, z),
      );
      metal.push(
        box(w + 0.45, 0.07, 0.45, x, h + 1.37, z + (side * d) / 2),
        box(0.45, 0.07, d + 0.45, x + (side * w) / 2, h + 1.37, z),
      );
    }
    stone.push(box(w - 0.4, 0.1, d - 0.4, x, h + 0.58, z));
    const top = h + 0.6;
    const long = Math.max(w, d);
    const isWide = w > d;
    const spot = (at: number, side = 0): [number, number] =>
      isWide ? [x + at * w, z + side * d] : [x + side * w, z + at * d];
    for (const at of [-0.34, -0.24, -0.14]) {
      if (long < 40 && at < -0.3) continue;
      const [mx, mz] = spot(at, -0.12);
      this.machine(mx, top, mz, 1.15);
    }
    const [rx, rz] = spot(0.16);
    white.push(box(isWide ? 9 : 5, 2.8, isWide ? 5 : 9, rx, top + 1.4, rz));
    metal.push(box(isWide ? 9.5 : 5.5, 0.15, isWide ? 5.5 : 9.5, rx, top + 2.85, rz));
    dark.push(box(isWide ? 1 : 5.05, 2.1, isWide ? 5.05 : 1, rx, top + 1.05, rz));
    // Ducts from the machines to the roof house.
    const [from, to] = [spot(-0.34, 0.12), spot(0.12, 0.12)];
    metal.push(
      box(
        isWide ? to[0] - from[0] : 0.7,
        0.6,
        isWide ? 0.7 : to[1] - from[1],
        (from[0] + to[0]) / 2,
        top + 0.6,
        (from[1] + to[1]) / 2,
      ),
    );
    // Panels that make power from sunlight, and a mast.
    for (let i = 0; i < Math.floor(long / 9); i++) {
      const [px, pz] = spot(0.29 + (i * 2.6) / long, 0);
      if (0.29 + (i * 2.6) / long > 0.46) break;
      const panel = new BoxGeometry(isWide ? 2 : d * 0.5, 0.08, isWide ? d * 0.5 : 2);
      dark.push(
        (isWide ? panel.rotateZ(0.3) : panel.rotateX(0.3)).translate(px, top + 0.7, pz),
      );
    }
    const [ax, az] = spot(0.1, 0.3);
    metal.push(bar([ax, top, az], [ax, top + 7, az], 0.09, 0.03, 8));
    for (const y of [4, 5, 6]) {
      metal.push(bar([ax - 0.7, top + y, az], [ax + 0.7, top + y, az], 0.025, 0.025, 6));
    }
    lamp.push(new SphereGeometry(0.14, 10, 8).translate(ax, top + 7.05, az));

    // The entrance: steps, a canopy on posts, doors of glass and a lit ceiling.
    const [ex, ez] = isWide ? [x, z + (face * d) / 2] : [x + (face * w) / 2, z];
    const place = (g: BufferGeometry) => {
      if (!isWide) g.rotateY(Math.PI / 2);
      if (face < 0 && isWide) g.rotateY(Math.PI);
      return g.translate(ex, 0, ez);
    };
    stone.push(
      place(box(11, 0.2, 5.5, 0, 0.15, 2.8)),
      place(box(9.6, 0.2, 4.6, 0, 0.32, 2.3)),
    );
    white.push(
      place(box(10, 0.45, 5, 0, 3.7, 2.3)),
      place(box(9, 3.4, 0.7, 0, 1.9, 0.1)),
    );
    lamp.push(place(box(8.6, 0.05, 3.8, 0, 3.45, 2.4)));
    dark.push(place(box(7.6, 2.9, 0.1, 0, 1.85, 0.48)));
    for (const at of [-4.4, 4.4]) {
      metal.push(
        place(new CylinderGeometry(0.16, 0.16, 3.4, 16).translate(at, 1.9, 4.3)),
      );
    }
    for (let i = 0; i <= 4; i++) {
      metal.push(place(box(0.1, 2.9, 0.16, -3.8 + i * 1.9, 1.85, 0.5)));
    }
    metal.push(
      place(box(7.7, 0.1, 0.16, 0, 3.25, 0.5)),
      place(box(0.05, 0.9, 0.12, -0.2, 1.5, 0.6)),
      place(box(0.05, 0.9, 0.12, 0.2, 1.5, 0.6)),
    );
    // A closed stairwell at one end, with one tall window.
    const [sx, sz] = isWide ? [x - w / 2 - 2, z] : [x, z - d / 2 - 2];
    wall.push(box(isWide ? 4.4 : 6, h + 3, isWide ? 6 : 4.4, sx, (h + 3) / 2, sz));
    metal.push(box(isWide ? 4.8 : 6.4, 0.15, isWide ? 6.4 : 4.8, sx, h + 3.05, sz));
    dark.push(
      box(isWide ? 4.5 : 1.2, h - 1, isWide ? 1.2 : 4.5, sx, h / 2 + 1, sz),
      box(isWide ? 1.2 : 6.1, h - 1, isWide ? 6.1 : 1.2, sx, h / 2 + 1, sz),
    );
  }

  /** A hall of ribbed steel with a round roof. Its long side lies along x. */
  shed(x: number, z: number, w: number, h: number, d: number) {
    const { white, metal, dark, stone, yellow, lamp, wall } = this.parts;
    const rise = d * 0.16;
    const over = (share: number) => h + rise * (1 - (share * 2 - 1) ** 2);
    stone.push(box(w + 9, 0.2, d + 7, x, 0.1, z), box(w + 0.3, 1, d + 0.3, x, 0.6, z));
    white.push(box(w, h, d, x, h / 2, z));
    // The ends, up to the round roof, and sheets with a rib every metre.
    const parts = 14;
    for (let i = 0; i < parts; i++) {
      const [a, b] = [i / parts, (i + 1) / parts];
      const [za, zb] = [z + (a - 0.5) * d, z + (b - 0.5) * d];
      const [ya, yb] = [over(a), over(b)];
      const tall = Math.min(ya, yb) - h;
      if (tall > 0.05) {
        white.push(box(w, tall + 0.1, d / parts, x, h + tall / 2 - 0.05, (za + zb) / 2));
      }
      const slope = Math.atan2(yb - ya, zb - za);
      const long = Math.hypot(yb - ya, zb - za);
      wall.push(
        new BoxGeometry(w + 1.4, 0.22, long + 0.12)
          .rotateX(-slope)
          .translate(x, (ya + yb) / 2 + 0.06, (za + zb) / 2),
      );
      for (let k = 0; k <= w / 2.6; k++) {
        const at = x - w / 2 + (k * w) / Math.floor(w / 2.6);
        metal.push(bar([at, ya + 0.2, za], [at, yb + 0.2, zb], 0.05, 0.05, 4));
      }
    }
    const ribs = Math.round(w / 1.1);
    for (let i = 0; i <= ribs; i++) {
      const at = x - w / 2 + (i * w) / ribs;
      for (const side of [-1, 1]) {
        white.push(box(0.28, h - 1, 0.14, at, h / 2 + 0.5, z + side * (d / 2 + 0.05)));
      }
    }
    const across = Math.round(d / 1.1);
    for (let i = 0; i <= across; i++) {
      const tall = over(i / across) - 1;
      const at = z - d / 2 + (i * d) / across;
      for (const side of [-1, 1]) {
        white.push(box(0.14, tall, 0.28, x + side * (w / 2 + 0.05), tall / 2 + 1, at));
      }
    }
    for (const side of [-1, 1]) {
      const out = z + side * (d / 2 + 0.45);
      // A gutter with pipes, and a row of high windows.
      metal.push(box(w + 1, 0.3, 0.35, x, h - 0.05, out));
      for (const at of [-0.48, -0.16, 0.16, 0.48]) {
        metal.push(bar([x + at * w, 0.2, out - side * 0.1], [x + at * w, h, out], 0.09));
      }
      const bays = Math.max(3, Math.round(w / 9));
      for (let i = 0; i < bays; i++) {
        const at = x - w / 2 + ((i + 0.5) * w) / bays;
        const y = h * 0.8;
        dark.push(box(w / bays - 2.2, 1.3, 0.3, at, y, z + side * (d / 2 + 0.06)));
        metal.push(
          box(w / bays - 2, 0.12, 0.42, at, y - 0.7, z + side * (d / 2 + 0.08)),
          box(w / bays - 2, 0.12, 0.42, at, y + 0.7, z + side * (d / 2 + 0.08)),
        );
        for (const by of [-0.25, 0, 0.25]) {
          metal.push(
            box(0.08, 1.3, 0.36, at + (by * w) / bays, y, z + side * (d / 2 + 0.08)),
          );
        }
      }
      // Doors that roll up, a door for people, and a lamp above each.
      const tall = Math.min(5, h * 0.55);
      for (const at of w > 40 ? [-0.3, -0.08, 0.3] : [-0.2]) {
        const [dx, dz] = [x + at * w, z + side * (d / 2 + 0.12)];
        metal.push(box(5.6, tall + 0.4, 0.3, dx, tall / 2 + 0.2, dz));
        for (let y = 0.35; y < tall - 0.1; y += 0.36) {
          wall.push(box(4.9, 0.3, 0.42, dx, y + 0.1, dz));
        }
        lamp.push(box(0.7, 0.16, 0.3, dx, tall + 1, dz + side * 0.4));
        for (const post of [-3.2, 3.2]) {
          yellow.push(
            new CylinderGeometry(0.13, 0.13, 1.1, 12).translate(
              dx + post,
              0.75,
              dz + side * 1.4,
            ),
          );
        }
      }
      const px = x + w * (w > 40 ? 0.12 : 0.25);
      dark.push(box(1.1, 2.2, 0.36, px, 1.3, z + side * (d / 2 + 0.1)));
      metal.push(box(1.7, 0.1, 1.1, px, 2.7, z + side * (d / 2 + 0.6)));

      // Large doors at both ends, in panels that slide along each other.
      const end = x + side * (w / 2 + 0.2);
      const [wide, high] = [d * 0.66, h * 0.86];
      metal.push(
        box(0.7, 0.7, d * 0.94, end + side * 0.25, high + 0.4, z),
        box(0.5, high, 0.5, end, high / 2, z - wide / 2 - 0.2),
        box(0.5, high, 0.5, end, high / 2, z + wide / 2 + 0.2),
      );
      for (let i = 0; i < 6; i++) {
        const at = z - wide / 2 + ((i + 0.5) * wide) / 6;
        const out2 = end + side * (i % 2 ? 0.3 : 0.12);
        wall.push(box(0.24, high - 0.3, wide / 6 + 0.12, out2, high / 2 + 0.15, at));
        metal.push(
          box(0.3, 0.12, wide / 6, out2, high * 0.33, at),
          box(0.3, 0.12, wide / 6, out2, high * 0.62, at),
          box(0.32, high - 0.3, 0.1, out2, high / 2 + 0.15, at - wide / 12),
        );
        dark.push(box(0.3, high * 0.14, wide / 6 - 0.7, out2, high * 0.78, at));
      }
      yellow.push(box(0.3, 0.5, wide, end + side * 0.16, 0.42, z));
    }
    // Round vents on top.
    for (let i = 0; i < Math.round(w / 12); i++) {
      const at = x - w / 2 + ((i + 0.5) * w) / Math.round(w / 12);
      metal.push(
        new CylinderGeometry(0.6, 0.6, 1, 18).translate(at, h + rise + 0.6, z),
        new SphereGeometry(0.85, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2)
          .scale(1, 0.6, 1)
          .translate(at, h + rise + 1.1, z),
      );
    }
    if (w > 40) this.machine(x + w * 0.42, 0.2, z - d / 2 - 2.4, 1.1);
  }

  /** The guard at the gate, with windows all around and a striped barrier over the road. */
  guard(x: number, z: number) {
    const { white, metal, dark, stone, yellow, red, lamp, wall } = this.parts;
    stone.push(box(5.4, 0.2, 7, x, 0.1, z));
    white.push(box(3, 1.15, 4, x, 0.75, z));
    dark.push(box(2.86, 1.2, 3.86, x, 1.9, z));
    for (const [px, pz] of [
      [-1.42, -1.92],
      [1.42, -1.92],
      [-1.42, 1.92],
      [1.42, 1.92],
      [0, 1.92],
      [0, -1.92],
      [1.42, 0],
      [-1.42, 0],
    ]) {
      metal.push(box(0.14, 1.3, 0.14, x + px, 1.95, z + pz));
    }
    wall.push(box(4.6, 0.28, 5.6, x, 2.72, z));
    metal.push(box(4.7, 0.1, 5.7, x, 2.9, z));
    lamp.push(box(3.4, 0.05, 0.4, x, 2.56, z + 2.4));
    this.machine(x, 2.9, z, 0.5);
    // The barrier stands open.
    const [bz, to]: [number, Point] = [z + 3.3, [x, 6, z + 7]];
    yellow.push(box(0.5, 1.15, 0.5, x, 0.75, bz));
    const from: Point = [x, 1.25, bz];
    for (let i = 0; i < 8; i++) {
      const at = (n: number) =>
        from.map((v, k) => v + ((to[k] - v) * n) / 8) as unknown as Point;
      (i % 2 ? red : white).push(bar(at(i), at(i + 1), 0.07, 0.07, 8));
    }
  }

  /** Puts everything into the scene. */
  finish() {
    const paint = (color: string, roughness: number, metalness = 0) =>
      new MeshStandardMaterial({ color, roughness, metalness });
    const coats = {
      wall: paint("#cfcdc5", 0.88),
      white: paint("#e6e8e7", 0.6),
      metal: paint("#8a9197", 0.45, 0.6),
      dark: paint("#1d262e", 0.22, 0.2),
      stone: paint("#a5a39b", 0.95),
      yellow: paint("#d9a21f", 0.6),
      red: paint("#b3262a", 0.55),
      lamp: this.lamp,
      glass: this.glass,
    };
    for (const name of Object.keys(coats) as (keyof typeof coats)[]) {
      const mesh = new Mesh(merge(this.parts[name]), coats[name]);
      mesh.castShadow = name === "wall" || name === "white" || name === "glass";
      mesh.receiveShadow = true;
      this.group.add(mesh);
    }
    return this.group;
  }
}
