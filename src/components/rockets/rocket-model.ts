import {
  BoxGeometry,
  type BufferGeometry,
  CylinderGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Group,
  LatheGeometry,
  Mesh,
  MeshStandardMaterial,
  RepeatWrapping,
  Shape,
  type Texture,
  TorusGeometry,
  TubeGeometry,
  CatmullRomCurve3,
  Vector2,
  Vector3,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { drawings, type Part, widthOf } from "@/lib/rocket-drawings";
import { type Details, details } from "@/lib/rocket-details";
import { type Look, looks } from "@/lib/rocket-looks";
import { coreOf } from "@/lib/rocket-pieces";
import { makeCoats } from "./liveries";
import { ShuttleModel } from "../shuttle/shuttle-model";
import { paintTexture, series } from "../three/studio";

type Word = NonNullable<Details["letters"]>[number];

/** Builds rockets from the drawings. One unit is one metre and the ground is at 0. */
export class RocketBuilder {
  private paints = new Map<string, MeshStandardMaterial>();

  private skin = makeSkin();

  constructor(private dents: Texture) {}

  private paint(colour: string, isMetal = false) {
    const name = `${colour}${isMetal}`;
    let paint = this.paints.get(name);
    if (!paint) {
      paint = new MeshStandardMaterial({
        color: colour,
        map: this.skin,
        metalness: isMetal ? 0.92 : 0.05,
        roughness: isMetal ? 0.3 : 0.42,
        side: DoubleSide,
        normalMap: this.dents,
        normalScale: new Vector2(1, 1).multiplyScalar(isMetal ? 0.1 : 0.022),
      });
      this.paints.set(name, paint);
    }
    return paint;
  }

  /** With `keepsSides`, what stands beside the middle stays in meshes of its own. */
  build(id: string, keepsSides = false) {
    if (id === "space-shuttle") {
      return { rocket: makeShuttle(), width: widthOf(drawings[id]) };
    }
    const parts = drawings[id];
    const look = looks[id];
    const middle = new Map<MeshStandardMaterial, BufferGeometry[]>();
    /** Per direction: right, back, left and front. */
    const sides = [0, 1, 2, 3].map(
      () => new Map<MeshStandardMaterial, BufferGeometry[]>(),
    );
    const edge = coreOf(id) * 1.08;
    const add = (material: MeshStandardMaterial, geometry: BufferGeometry) => {
      const flat = geometry.index ? geometry.toNonIndexed() : geometry;
      let pieces = middle;
      if (keepsSides) {
        flat.computeBoundingBox();
        const { x, z } = flat.boundingBox!.getCenter(new Vector3());
        const turns = Math.round((Math.atan2(-z, x) / Math.PI) * 2);
        if (Math.hypot(x, z) > edge) pieces = sides[(turns + 4) % 4];
      }
      pieces.set(material, [...(pieces.get(material) ?? []), flat]);
    };
    const seam = this.paint("#4c5157", true);
    const more = details[id] ?? {};
    const bells = more.bells ?? 0;

    parts.forEach((drawn, i) => {
      // The hull starts a little higher, so the engines below it show.
      const isLow = drawn.bottom === 0 && !look.plates?.includes(i);
      const part = isLow ? { ...drawn, bottom: bells } : drawn;
      const material = this.paint(look.colours[i], look.metal?.includes(i));
      const isPlate = look.plates?.includes(i);
      const inFront = look.front?.parts.includes(i) ? look.front.by : 0;
      const x = part.x ?? 0;
      const make = () => {
        if (more.frames?.includes(i)) return frame(part);
        const geometry = isPlate ? plate(part, inFront ? 0.9 : 0.35) : tube(part);
        if (!isPlate) lean(geometry, part);
        return geometry.translate(0, 0, inFront);
      };
      const isSplit = !isPlate && !more.frames?.includes(i) && part.topWidth !== 0;
      if (isSplit && look.tints) {
        // One hull in several colours: cut where the colour changes, never two layers.
        for (const { piece, colour } of cutBy(part, look.tints)) {
          const paint = colour ? this.paint(colour) : material;
          const cut = lean(tube(piece), part).translate(0, 0, inFront);
          add(paint, cut);
          if (look.cross && x) add(paint, cut.clone().rotateY(Math.PI / 2));
        }
      } else {
        add(material, make());
        if (look.cross && x) add(material, make().rotateY(Math.PI / 2));
      }
      if (isPlate) return;
      if (isLow) {
        // Boosters beside the middle have engines of their own.
        const isR7 = id === "sputnik-rocket" || id === "vostok-rocket";
        const engines = isR7
          ? [{ count: 4, ring: 0.62, width: 0.72 }]
          : [{ count: 1, ring: 0, width: part.width * 0.62 }];
        if (x && !id.startsWith("falcon")) {
          for (const { count, ring, width } of engines) {
            const one = ringOf(count, ring, width, bells).translate(x, 0, 0);
            add(seam, one);
            if (look.cross) add(seam, one.clone().rotateY(Math.PI / 2));
          }
        }
      }
      // Rings where the sheets of the hull are joined, and the ribs along it.
      const [low, high] = [part.width / 2, (part.topWidth ?? part.width) / 2];
      const tall = part.top - part.bottom;
      if (high > 0.3 && tall > low * 2) {
        const joint = this.paint(shade(look.colours[i]));
        const count = Math.max(2, Math.round(tall / Math.max(low * 1.7, 1.6)));
        for (let ring = 1; ring < count; ring++) {
          const share = ring / count;
          const line = new TorusGeometry(
            low + (high - low) * share,
            0.022 + low * 0.004,
            5,
            64,
          )
            .rotateX(Math.PI / 2)
            .translate(
              x + ((part.topX ?? x) - x) * share,
              part.bottom + tall * share,
              inFront,
            );
          add(joint, line);
          if (look.cross && x) add(joint, line.clone().rotateY(Math.PI / 2));
        }
      }
      if (more.halves?.includes(i)) {
        const before = parts[i - 1];
        for (const side of [1, -1]) {
          add(
            this.paint(shade(look.colours[i])),
            seamOver(part, before, (side * 40 * Math.PI) / 180),
          );
        }
      }
      // A thin dark line where two parts meet.
      const wide = (part.topWidth ?? part.width) / 2;
      if (wide > 0.3) {
        const line = new TorusGeometry(wide, 0.035, 6, 64)
          .rotateX(Math.PI / 2)
          .translate(part.topX ?? x, part.top, inFront);
        add(seam, line);
        if (look.cross && x) add(seam, line.clone().rotateY(Math.PI / 2));
      }
    });
    for (const { from, to, width, colour, checks } of look.bands ?? []) {
      const count = checks ?? 1;
      for (let i = 0; i < count; i++) {
        const angle = checks ? Math.PI / count : Math.PI * 2;
        add(
          this.paint(colour),
          new CylinderGeometry(
            width / 2 + 0.03,
            width / 2 + 0.03,
            to - from,
            64,
            1,
            true,
            i * angle * 2,
            angle,
          ).translate(0, (from + to) / 2, 0),
        );
      }
    }
    for (const { count, ring, width, x = 0 } of more.engines ?? []) {
      add(seam, ringOf(count, ring, width, bells).translate(x, 0, 0));
    }
    for (const { from, to, radius, angle } of more.ducts ?? []) {
      add(
        this.paint(shade(look.colours[parts.findIndex(({ x }) => !x)])),
        new BoxGeometry(radius * 0.13, to - from, radius * 0.07)
          .translate(0, (from + to) / 2, radius + radius * 0.02)
          .rotateY((angle * Math.PI) / 180),
      );
    }
    if (more.tiles) {
      const dark = this.paint("#17191c");
      const ship = parts.filter(({ x, bottom }) => !x && bottom >= more.tiles!);
      for (const part of ship) add(dark, shell(part, 0.05));
      // The four fins near the top of the booster steer it on the way back.
      for (let i = 0; i < 4; i++) {
        add(
          dark,
          new BoxGeometry(2.6, 1.7, 0.7)
            .translate(5.5, 66.5, 0)
            .rotateY(Math.PI / 4 + (i * Math.PI) / 2),
        );
      }
    }
    // The long folded legs of a Falcon, and its small steering fins.
    if (id.startsWith("falcon")) {
      const xs = id === "falcon-9" ? [0] : [0, -4.25, 4.25];
      for (const x of xs) {
        for (let i = 0; i < 4; i++) {
          const angle = Math.PI / 4 + (i * Math.PI) / 2;
          add(this.paint("#1b1d20"), leg().rotateY(angle).translate(x, 0, 0));
          add(
            this.paint("#4c5157", true),
            gridFin()
              .translate(0, x ? 39.4 : 45.6, 2)
              .rotateY(angle)
              .translate(x, 0, 0),
          );
        }
      }
    }

    const rocket = new Group();
    [middle, ...sides].forEach((pieces, i) => {
      for (const [material, geometries] of pieces) {
        const mesh = new Mesh(mergeGeometries(geometries), material);
        mesh.castShadow = mesh.receiveShadow = true;
        if (i) mesh.userData.side = i - 1;
        rocket.add(mesh);
        for (const geometry of geometries) geometry.dispose();
      }
    });
    for (const coat of makeCoats(id)) rocket.add(coat);
    for (const word of more.letters ?? []) rocket.add(makeWord(word));
    for (const { y, width, radius, angle = 0 } of more.flags ?? []) {
      rocket.add(makeFlag(y, width, radius, angle));
    }
    return { rocket, width: widthOf(parts) };
  }
}

/** Puts a part in its place. Boosters may lean towards the middle. */
function lean(geometry: BufferGeometry, { bottom, top, x = 0, topX = x }: Part) {
  const places = geometry.getAttribute("position");
  for (let i = 0; i < places.count; i++) {
    const share = (places.getY(i) - bottom) / (top - bottom);
    places.setX(i, places.getX(i) + x + (topX - x) * share);
  }
  return geometry;
}

/** The pieces of a part between the heights where its colour changes. */
export function cutBy(part: Part, tints: NonNullable<Look["tints"]>) {
  const { bottom, top, width, topWidth = width } = part;
  const cuts = tints.flatMap(({ from, to }) => [from, to]);
  const heights = [bottom, ...cuts.filter((y) => y > bottom && y < top), top];
  const widthAt = (y: number) =>
    width + ((topWidth - width) * (y - bottom)) / (top - bottom);
  heights.sort((a, b) => a - b);
  return heights.slice(1).map((high, i) => {
    const low = heights[i];
    const middle = (low + high) / 2;
    return {
      piece: { bottom: low, top: high, width: widthAt(low), topWidth: widthAt(high) },
      colour: tints.find(({ from, to }) => middle > from && middle < to)?.colour,
    };
  });
}

/** Faint streaks and panels, so that paint does not look like plastic. */
export function makeSkin() {
  const next = series(77);
  const texture = paintTexture(1024, 1024, (c, width, height) => {
    c.fillStyle = "#f6f6f6";
    c.fillRect(0, 0, width, height);
    for (let i = 0; i < 520; i++) {
      c.fillStyle = `rgb(40 44 52 / ${(next() * 0.05).toFixed(3)})`;
      c.fillRect(next() * width, next() * height, 1 + next() * 7, 60 + next() * 420);
    }
    for (let x = 0; x < width; x += 64) {
      for (let y = 0; y < height; y += 128) {
        c.fillStyle = `rgb(30 34 42 / ${(next() * 0.055).toFixed(3)})`;
        c.fillRect(x, y, 64, 128);
      }
      c.fillStyle = "rgb(30 34 42 / 0.13)";
      c.fillRect(x, 0, 1.5, height);
    }
  });
  texture.wrapS = texture.wrapT = RepeatWrapping;
  return texture;
}

/** The colour of lines on a hull: a little darker, or lighter on a black one. */
function shade(colour: string) {
  const parts = [1, 3, 5].map((at) => parseInt(colour.slice(at, at + 2), 16));
  const isDark = parts[0] + parts[1] + parts[2] < 200;
  const next = parts.map((part) => Math.round(isDark ? part + 34 : part * 0.7));
  return `#${next.map((part) => part.toString(16).padStart(2, "0")).join("")}`;
}

/** The same shuttle as in its own story, standing on the ground. */
function makeShuttle() {
  const { group } = new ShuttleModel();
  const rocket = new Group();
  group.position.z = 4;
  rocket.add(group);
  return rocket;
}

/** Engine bells in a circle. They stand on the ground and reach up to `long`. */
export function ringOf(count: number, ring: number, width: number, long: number) {
  const curve = Array.from({ length: 9 }, (_, i) => {
    const share = i / 8;
    return new Vector2((width / 2) * (0.34 + 0.66 * (1 - share) ** 0.55), long * share);
  });
  const all = Array.from({ length: count }, (_, i) => {
    const angle = Math.PI / 4 + (i * 2 * Math.PI) / count;
    return new LatheGeometry(curve, 20)
      .translate(Math.cos(angle) * ring, 0, Math.sin(angle) * ring)
      .toNonIndexed();
  });
  return mergeGeometries(all);
}

/** An open frame of crossed bars, as between two stages of a Soviet rocket. */
function frame({ bottom, top, width, topWidth = width }: Part) {
  const count = 12;
  const bars: BufferGeometry[] = [];
  const at = (i: number, y: number, wide: number) => {
    const angle = (i * 2 * Math.PI) / count;
    return new Vector3((Math.cos(angle) * wide) / 2, y, (Math.sin(angle) * wide) / 2);
  };
  for (let i = 0; i < count; i++) {
    for (const step of [1, -1]) {
      const line = new CatmullRomCurve3([
        at(i, bottom, width),
        at(i + step, top, topWidth),
      ]);
      bars.push(new TubeGeometry(line, 1, 0.055, 6).toNonIndexed());
    }
  }
  bars.push(
    new CylinderGeometry(width * 0.28, width * 0.28, top - bottom, 24)
      .translate(0, (top + bottom) / 2, 0)
      .toNonIndexed(),
  );
  return mergeGeometries(bars);
}

/** The line where the two halves of a nose meet, over the part below it too. */
function seamOver(nose: Part, below: Part | undefined, angle: number) {
  const points = curveOf(nose).map(({ x, y }) => new Vector3(0, y, x + 0.012));
  if (below && !below.x && (below.topWidth ?? below.width) === nose.width) {
    points.unshift(new Vector3(0, below.bottom + 0.3, below.width / 2 + 0.012));
  }
  const line = new CatmullRomCurve3(points, false, "centripetal");
  return new TubeGeometry(line, 40, 0.03, 5).rotateY(angle);
}

/** Half of the hull again, just outside it. */
function shell(part: Part, by: number) {
  const curve =
    part.topWidth === 0
      ? curveOf(part)
      : [
          new Vector2(part.width / 2, part.bottom),
          new Vector2((part.topWidth ?? part.width) / 2, part.top),
        ];
  return new LatheGeometry(
    curve.map(({ x, y }) => new Vector2(x + by, y)),
    48,
    0.2,
    Math.PI,
  );
}

/** A folded landing leg: wide below, narrow above, with a raised middle. */
function leg() {
  const shape = new Shape([
    new Vector2(-0.85, 0.7),
    new Vector2(0.85, 0.7),
    new Vector2(0.75, 3.4),
    new Vector2(0.3, 10.4),
    new Vector2(-0.3, 10.4),
    new Vector2(-0.75, 3.4),
  ]);
  const outer = new ExtrudeGeometry(shape, {
    depth: 0.22,
    bevelSize: 0.08,
    bevelThickness: 0.08,
    bevelSegments: 2,
  }).translate(0, 0, 1.78);
  const rib = new BoxGeometry(0.22, 8.6, 0.2).translate(0, 5.4, 2.14).toNonIndexed();
  return mergeGeometries([outer, rib]);
}

/** A steering fin that looks like a waffle, folded against the hull. */
function gridFin() {
  const bars: BufferGeometry[] = [];
  for (let i = 0; i <= 5; i++) {
    const at = i / 5 - 0.5;
    bars.push(
      new BoxGeometry(0.05, 1.55, 0.24).translate(at * 1.35, 0, 0),
      new BoxGeometry(1.4, 0.05, 0.24).translate(0, at * 1.5, 0),
    );
  }
  bars.push(new BoxGeometry(0.4, 0.5, 0.4).translate(0, -0.95, -0.05));
  return mergeGeometries(bars);
}

/** Paint on a curved hull. */
function wrap(texture: Texture, y: number, wide: number, high: number, radius: number) {
  const angle = wide / radius;
  const mesh = new Mesh(
    new CylinderGeometry(
      radius + 0.035,
      radius + 0.035,
      high,
      24,
      1,
      true,
      -angle / 2,
      angle,
    ),
    new MeshStandardMaterial({ map: texture, transparent: true, roughness: 0.5 }),
  );
  mesh.position.y = y;
  return mesh;
}

/** A word from top to bottom, one letter below the other. */
export function makeWord({ text, y, size, radius, colour, angle = 0, x = 0 }: Word) {
  const letters = [...text];
  const texture = paintTexture(96, 96 * letters.length, (c) => {
    c.fillStyle = colour;
    c.font = "700 104px Archivo, Arial, sans-serif";
    c.textAlign = "center";
    c.textBaseline = "middle";
    letters.forEach((letter, i) => c.fillText(letter, 48, 96 * i + 52));
  });
  const mesh = wrap(texture, y, size, size * letters.length, radius);
  mesh.position.x = x;
  mesh.rotation.y = (angle * Math.PI) / 180;
  return mesh;
}

function makeFlag(y: number, width: number, radius: number, angle: number) {
  const texture = paintTexture(256, 152, (c) => {
    for (let i = 0; i < 13; i++) {
      c.fillStyle = i % 2 ? "#f3f4f5" : "#b22a38";
      c.fillRect(0, (152 * i) / 13, 256, 12.5);
    }
    c.fillStyle = "#29386f";
    c.fillRect(0, 0, 108, 82);
  });
  const mesh = wrap(texture, y, width, width * 0.6, radius);
  mesh.rotation.y = (angle * Math.PI) / 180;
  return mesh;
}

/** The same curve as in the drawing: straight up at first, bending to the tip. */
function curveOf({ bottom, top, width }: Part) {
  const low = width / 2;
  return Array.from({ length: 25 }, (_, i) => {
    const t = i / 24;
    const bend = bottom + (top - bottom) * 0.6;
    return new Vector2(
      low * (1 - t) ** 2 + 2 * low * t * (1 - t),
      bottom * (1 - t) ** 2 + 2 * bend * t * (1 - t) + top * t ** 2,
    );
  });
}

function tube(part: Part) {
  const { bottom, top, width, topWidth = width } = part;
  const [low, high] = [width / 2, topWidth / 2];
  if (topWidth > 0) {
    return new CylinderGeometry(high, low, top - bottom, 72).translate(
      0,
      (bottom + top) / 2,
      0,
    );
  }
  return new LatheGeometry(curveOf(part), 72);
}

function plate(
  { bottom, top, width, topWidth = width, x = 0, topX = x }: Part,
  deep: number,
) {
  const shape = new Shape([
    new Vector2(x - width / 2, bottom),
    new Vector2(x + width / 2, bottom),
    new Vector2(topX + topWidth / 2, top),
    new Vector2(topX - topWidth / 2, top),
  ]);
  return new ExtrudeGeometry(shape, { depth: deep, bevelEnabled: false }).translate(
    0,
    0,
    -deep / 2,
  );
}
