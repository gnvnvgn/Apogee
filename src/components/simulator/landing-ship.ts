import {
  BoxGeometry,
  type BufferGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  RepeatWrapping,
  Shape,
  SphereGeometry,
  TorusGeometry,
} from "three";
import { DECK } from "@/lib/simulator/landing";
import { add, bar, type Kit, tube } from "../stage/kit";
import { paintTexture, series } from "../three/studio";

/** How far the deck lies above the water. */
export const FREEBOARD = 5;
const HALF = DECK + 13;
const WIDE = 26;
/** The hull is narrower than the deck: two wings stick out on struts. */
const HULL = 17;

/** Steel plates with welds, worn paint, rust and the marks to aim for. */
function deckTexture() {
  const next = series(12);
  const [w, h] = [4096, Math.round((4096 * WIDE) / HALF)];
  const metre = w / (HALF * 2);
  return paintTexture(w, h, (c) => {
    c.fillStyle = "#33383d";
    c.fillRect(0, 0, w, h);
    const plate = 3 * metre;
    for (let x = 0; x < w; x += plate) {
      for (let y = 0; y < h; y += plate * 1.5) {
        const tone = 46 + next() * 13;
        c.fillStyle = `rgb(${tone} ${tone + 4} ${tone + 8})`;
        c.fillRect(x + 2, y + 2, plate - 4, plate * 1.5 - 4);
        c.fillStyle = "rgb(190 200 206 / 0.09)";
        c.fillRect(x + 2, y + 2, plate - 4, 2);
      }
    }
    // Salt, puddles and rust.
    for (let i = 0; i < 900; i++) {
      const [x, y, r] = [next() * w, next() * h, 8 + next() ** 2 * 150];
      const kind = next();
      const tint = kind < 0.3 ? "126 74 42" : kind < 0.5 ? "196 204 206" : "10 12 14";
      const spot = c.createRadialGradient(x, y, 0, x, y, r);
      spot.addColorStop(0, `rgb(${tint} / ${kind < 0.5 ? 0.12 : 0.2})`);
      spot.addColorStop(1, `rgb(${tint} / 0)`);
      c.fillStyle = spot;
      c.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (let i = 0; i < 30_000; i++) {
      c.fillStyle = `rgb(${next() < 0.5 ? "12 13 15" : "206 212 216"} / ${(next() * 0.13).toFixed(3)})`;
      c.fillRect(next() * w, next() * h, 1 + next() * 3, 1 + next() * 3);
    }
    const [mx, my] = [w / 2, h / 2];
    const circle = (r: number, thick: number, colour: string) => {
      c.strokeStyle = colour;
      c.lineWidth = thick * metre;
      c.beginPath();
      c.arc(mx, my, r * metre, 0, Math.PI * 2);
      c.stroke();
    };
    circle(20, 0.9, "#dfe4e5");
    circle(11.5, 0.7, "#d8b23c");
    // The arc and the rocket of our own logo, as a mark to aim for.
    c.strokeStyle = "#e9edee";
    c.lineCap = "round";
    c.lineWidth = 1.5 * metre;
    c.beginPath();
    c.arc(mx, my, 6.2 * metre, Math.PI * 1.08, Math.PI * 1.92);
    c.moveTo(mx, my - 3 * metre);
    c.lineTo(mx, my + 5.4 * metre);
    c.stroke();
    c.lineCap = "butt";
    // Yellow and black stripes along the edge.
    const edge = 1.1 * metre;
    c.save();
    c.beginPath();
    c.rect(0, 0, w, h);
    c.rect(edge, edge, w - 2 * edge, h - 2 * edge);
    c.clip("evenodd");
    c.fillStyle = "#c79b2c";
    c.fillRect(0, 0, w, h);
    c.fillStyle = "#1a1c1f";
    for (let at = -h; at < w + h; at += edge * 2.4) {
      c.beginPath();
      c.moveTo(at, 0);
      c.lineTo(at + edge * 1.2, 0);
      c.lineTo(at + edge * 1.2 + h, h);
      c.lineTo(at + h, h);
      c.fill();
    }
    c.restore();
    c.fillStyle = "#dfe4e5";
    c.font = `800 ${3.4 * metre}px Archivo, Arial, sans-serif`;
    c.textAlign = "center";
    c.fillText("APOGEE", mx, h - 2.4 * metre);
    c.save();
    c.translate(mx, 2.4 * metre);
    c.rotate(Math.PI);
    c.fillText("APOGEE", 0, 0);
    c.restore();
    // Earlier landings burnt the middle.
    for (let i = 0; i < 26; i++) {
      const [x, y] = [mx + (next() - 0.5) * 9 * metre, my + (next() - 0.5) * 9 * metre];
      const r = (5 + next() * 13) * metre;
      const burn = c.createRadialGradient(x, y, 0, x, y, r);
      burn.addColorStop(0, "rgb(7 7 8 / 0.13)");
      burn.addColorStop(1, "rgb(7 7 8 / 0)");
      c.fillStyle = burn;
      c.fillRect(x - r, y - r, r * 2, r * 2);
    }
  });
}

/** The side of the hull: grey above, a red band at the water, and streaks of rust. */
function hullTexture() {
  const next = series(44);
  const texture = paintTexture(1024, 512, (c, w, h) => {
    c.fillStyle = "#2c3239";
    c.fillRect(0, 0, w, h);
    c.fillStyle = "#6e2a22";
    c.fillRect(0, h * 0.6, w, h * 0.4);
    c.fillStyle = "#c8cdcf";
    c.fillRect(0, h * 0.585, w, h * 0.02);
    for (let x = 0; x < w; x += 128) {
      c.fillStyle = "rgb(8 10 12 / 0.55)";
      c.fillRect(x, 0, 3, h);
      c.fillStyle = "rgb(210 220 226 / 0.08)";
      c.fillRect(x + 3, 0, 2, h);
    }
    for (let i = 0; i < 150; i++) {
      const [x, y, long] = [next() * w, next() * h * 0.4, 40 + next() * 240];
      const run = c.createLinearGradient(0, y, 0, y + long);
      run.addColorStop(0, `rgb(146 82 44 / ${(0.1 + next() * 0.35).toFixed(2)})`);
      run.addColorStop(1, "rgb(146 82 44 / 0)");
      c.fillStyle = run;
      c.fillRect(x, y, 2 + next() * 9, long);
    }
  });
  texture.wrapS = RepeatWrapping;
  return texture;
}

/** A steel box as on a cargo ship, with ribs in its walls and doors at one end. */
function container(long: number, x: number, y: number, z: number) {
  const parts: BufferGeometry[] = [
    new BoxGeometry(2.36, 2.56, long - 0.1).translate(0, 1.3, 0),
  ];
  const ribs = Math.round(long / 0.42);
  for (let i = 0; i < ribs; i++) {
    const at = -long / 2 + ((i + 0.5) * long) / ribs;
    parts.push(new BoxGeometry(2.44, 2.3, 0.2).translate(0, 1.3, at));
  }
  for (const [dx, dy] of [
    [-1, 0.08],
    [1, 0.08],
    [-1, 2.52],
    [1, 2.52],
  ]) {
    parts.push(new BoxGeometry(0.2, 0.2, long).translate(dx * 1.14, dy, 0));
  }
  for (const dx of [-0.75, -0.3, 0.3, 0.75]) {
    parts.push(new BoxGeometry(0.06, 2.3, 0.08).translate(dx, 1.3, long / 2 + 0.04));
  }
  return parts.map((part) => part.translate(x, y, z));
}

/** The flat ship at sea on which the main stage lands. The top of its deck lies at 0. */
export function makeLandingShip(kit: Kit) {
  const ship = new Group();
  const steel = kit.paint("#878d92", { metal: 0.7, rough: 0.45 });
  const dark = kit.paint("#2a2f35", { metal: 0.35, rough: 0.6 });
  const white = kit.paint("#dfe3e5", { rough: 0.5 });
  const blue = kit.paint("#2c587d", { rough: 0.55 });
  const rust = kit.paint("#8d4a2e", { rough: 0.65 });
  const yellow = kit.paint("#c99a2a", { rough: 0.55 });
  const rubber = kit.paint("#15171a", { rough: 0.95, plain: true });
  const glass = kit.paint("#16222e", { rough: 0.12, metal: 0.4, plain: true });
  const box = (w: number, h: number, d: number, x: number, y: number, z: number) =>
    new BoxGeometry(w, h, d).translate(x, y, z);
  const lamps = new MeshStandardMaterial({
    color: "#fff6de",
    emissive: "#ffd9a0",
    emissiveIntensity: 2.5,
  });

  // The hull slopes up at both ends, so that it can be towed.
  const side = new Shape()
    .moveTo(-HALF, -0.12)
    .lineTo(HALF, -0.12)
    .lineTo(HALF, -2.4)
    .lineTo(HALF - 7.5, -8.4)
    .lineTo(7.5 - HALF, -8.4)
    .lineTo(-HALF, -2.4)
    .closePath();
  const body = new ExtrudeGeometry(side, { depth: HULL * 2, bevelEnabled: false });
  const at = body.getAttribute("position");
  const uv = body.getAttribute("uv");
  const out = body.getAttribute("normal");
  for (let i = 0; i < at.count; i++) {
    const across = Math.abs(out.getZ(i)) > 0.5 ? at.getX(i) : at.getZ(i);
    uv.setXY(i, across / 17, 1 + at.getY(i) / 8.4);
  }
  const hull = new Mesh(
    body.translate(0, 0, -HULL),
    new MeshStandardMaterial({ map: hullTexture(), roughness: 0.62, metalness: 0.25 }),
  );
  hull.castShadow = hull.receiveShadow = true;
  ship.add(hull);

  const deck = new Mesh(
    new PlaneGeometry(HALF * 2, WIDE * 2).rotateX(-Math.PI / 2),
    new MeshStandardMaterial({ map: deckTexture(), roughness: 0.72, metalness: 0.3 }),
  );
  deck.receiveShadow = true;
  ship.add(deck);
  const wall = 0.9;
  add(
    ship,
    dark,
    box(HALF * 2, wall, 0.3, 0, -wall / 2 - 0.02, WIDE - 0.15),
    box(HALF * 2, wall, 0.3, 0, -wall / 2 - 0.02, 0.15 - WIDE),
    box(HALF * 2, 0.4, WIDE * 2 - 0.4, 0, -0.24, 0),
    ...[-1, 1].map((x) =>
      box(0.3, wall, WIDE * 2, x * (HALF - 0.15), -wall / 2 - 0.02, 0),
    ),
  );
  // Struts carry the wings.
  const struts: BufferGeometry[] = [];
  for (const z of [-1, 1]) {
    for (let i = 0; i <= 12; i++) {
      const x = -HALF + 4 + (i * (HALF * 2 - 8)) / 12;
      struts.push(
        bar([x, -4, z * HULL], [x, -0.6, z * (WIDE - 0.8)], 0.22, 0.22, 8),
        box(0.35, 0.7, WIDE - HULL, x, -0.7, (z * (WIDE + HULL)) / 2),
      );
      if (i < 12) {
        const next = x + (HALF * 2 - 8) / 12;
        struts.push(bar([x, -4, z * HULL], [next, -0.6, z * (WIDE - 0.8)], 0.1, 0.1, 6));
      }
    }
    // Old tyres keep other ships off the hull.
    const tyres = Array.from({ length: 15 }, (_, i) =>
      new TorusGeometry(0.75, 0.3, 8, 18).translate(
        -HALF + 10 + (i * (HALF * 2 - 20)) / 14,
        -3.4,
        z * (HULL + 0.3),
      ),
    );
    add(ship, rubber, ...tyres);
  }
  add(ship, steel, ...struts);

  const railing = (points: [number, number][]) => {
    const parts: BufferGeometry[] = [];
    for (let i = 1; i < points.length; i++) {
      const [[ax, az], [bx, bz]] = [points[i - 1], points[i]];
      const count = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 1.6));
      for (let n = 0; n <= count; n++) {
        const [x, z] = [ax + ((bx - ax) * n) / count, az + ((bz - az) * n) / count];
        parts.push(box(0.06, 1.1, 0.06, x, 0.55, z));
      }
      for (const y of [0.38, 0.74, 1.1]) {
        parts.push(bar([ax, y, az], [bx, y, bz], 0.03, 0.03, 5));
      }
    }
    return parts;
  };

  for (const end of [-1, 1]) {
    const x = (inside: number) => end * (HALF - inside);
    // A thick wall with ribs protects what stands at the ends from the fire.
    const ribs = Array.from({ length: 15 }, (_, i) =>
      box(0.5, 4.6, 0.22, x(9.1), 2.3, -16.8 + i * 2.4),
    );
    add(ship, dark, box(0.3, 4.8, 36, x(9.6), 2.4, 0));
    add(
      ship,
      steel,
      ...ribs,
      box(0.6, 0.25, 36.2, x(9.4), 4.85, 0),
      ...[-14, -7, 0, 7, 14].map((z) => bar([x(9.4), 4.4, z], [x(6.9), 0.1, z], 0.13)),
    );
    // Power, computers and fuel, in steel boxes.
    add(
      ship,
      white,
      ...container(6.06, x(5.2), 0, -11.6),
      ...container(6.06, x(5.2), 2.6, -11.6),
    );
    add(ship, end > 0 ? blue : rust, ...container(6.06, x(5.2), 0, -4.6));
    add(ship, end > 0 ? rust : blue, ...container(6.06, x(5.2), 0, 8.4));
    add(
      ship,
      dark,
      box(2.5, 2.3, 4.6, x(5.2), 1.2, 2.2),
      ...[0.6, 1.4, 2.2, 3, 3.8].map((z) => box(2.6, 1.3, 0.3, x(5.2), 1.4, z)),
    );
    add(
      ship,
      steel,
      tube(0.17, 2.3, 4.3).translate(x(5.5), 0, 1),
      tube(0.17, 2.3, 4.3).translate(x(5.5), 0, 1.9),
      ...[-15.7, 12.6].map((z) =>
        new CylinderGeometry(1, 1, 3.4, 24)
          .rotateX(Math.PI / 2)
          .translate(x(5.2), 1.3, z),
      ),
    );
    // White domes hide the dishes that keep contact with satellites.
    add(
      ship,
      white,
      new SphereGeometry(1.15, 28, 20).translate(x(5.2), 6.7, -13.2),
      tube(0.7, 5.2, 5.9).translate(x(5.2), 0, -13.2),
      new SphereGeometry(0.62, 22, 16).translate(x(5.2), 6.1, -10),
      tube(0.34, 5.2, 5.7).translate(x(5.2), 0, -10),
    );
    // A mast of crossed bars with radar, lights and cameras.
    const [mx, mz] = [x(5.2), 16.4];
    const mast: BufferGeometry[] = [];
    const corner = (i: number, y: number) => {
      const r = 0.85 - y * 0.035;
      const angle = Math.PI / 4 + (i * Math.PI) / 2;
      return [mx + Math.cos(angle) * r, y, mz + Math.sin(angle) * r] as const;
    };
    for (let i = 0; i < 4; i++) {
      mast.push(bar(corner(i, 0), corner(i, 14), 0.08));
      for (let y = 0; y < 14; y += 2) {
        mast.push(
          bar(corner(i, y), corner(i + 1, y + 2), 0.035, 0.035, 5),
          bar(corner(i, y + 2), corner(i + 1, y + 2), 0.035, 0.035, 5),
        );
      }
    }
    add(ship, steel, ...mast);
    add(
      ship,
      white,
      box(0.35, 0.35, 3, mx, 14.5, mz),
      box(0.12, 2.4, 0.12, mx, 15.6, mz),
    );
    add(ship, dark, box(1.9, 0.12, 1.9, mx, 14.05, mz));
    // Water cannons put out what still burns.
    for (const z of [-20.6, 20.6]) {
      add(
        ship,
        rust,
        tube(0.32, 0, 1.6).translate(x(8), 0, z),
        bar([x(8), 1.7, z], [x(10.2), 2.7, z * 0.95], 0.2, 0.12),
      );
    }
    // Four motors in the corners keep it in its place.
    for (const z of [-1, 1]) {
      const zz = z * (HULL + 3.6);
      add(
        ship,
        blue,
        box(3.6, 2.7, 3.2, x(3), 1.35, zz),
        tube(0.62, -8.2, 0).translate(x(-0.9), 0, zz),
        box(3.4, 0.7, 1.9, x(0.4), 0.9, zz),
      );
      add(
        ship,
        dark,
        box(3.7, 0.18, 3.3, x(3), 2.8, zz),
        box(1.7, 1.1, 0.1, x(3), 1.6, zz + z * 1.62),
      );
      add(ship, yellow, box(3.66, 0.3, 3.26, x(3), 0.32, zz));
    }
    add(
      ship,
      yellow,
      ...railing([
        [x(9), z20(1)],
        [x(0.3), z20(1)],
        [x(0.3), z20(-1)],
        [x(9), z20(-1)],
      ]),
    );
    // Bollards for the ropes.
    add(
      ship,
      dark,
      ...[-23.4, 23.4].flatMap((z) =>
        [11, 12.4].map((inside) =>
          new CylinderGeometry(0.32, 0.26, 0.9, 16).translate(x(inside), 0.45, z),
        ),
      ),
    );
    // Floodlights on poles.
    for (const z of [-18.4, 18.4]) {
      add(ship, steel, bar([x(9.6), 4.8, z], [x(9.6), 8.4, z], 0.09));
      add(ship, lamps, box(0.3, 0.5, 1.5, x(9.8), 8.5, z));
    }
  }
  // A row of lights along the edge.
  add(
    ship,
    lamps,
    ...Array.from(
      { length: 15 },
      (_, i) => -HALF + 12 + (i * (HALF * 2 - 24)) / 14,
    ).flatMap((x) =>
      [-1, 1].map((z) => box(0.42, 0.14, 0.24, x, 0.08, z * (WIDE - 1.4))),
    ),
  );
  ship.add(makeTender({ white, blue, dark, glass, steel, rust, lamps }));
  return { ship, lamps, half: HALF, wide: HULL };
}

const z20 = (sign: number) => sign * (WIDE - 0.4);

/** The ship that watches from a safe distance, with the crew on board. */
function makeTender(
  m: Record<
    "white" | "blue" | "dark" | "glass" | "steel" | "rust" | "lamps",
    MeshStandardMaterial
  >,
) {
  const tender = new Group();
  const box = (w: number, h: number, d: number, x: number, y: number, z: number) =>
    new BoxGeometry(w, h, d).translate(x, y, z);
  const plan = (grow: number) =>
    new Shape()
      .moveTo(-26, -5.6 + grow)
      .lineTo(13, -5.6 + grow)
      .quadraticCurveTo(23, -4.6 + grow, 28 - grow, 0)
      .quadraticCurveTo(23, 4.6 - grow, 13, 5.6 - grow)
      .lineTo(-26, 5.6 - grow)
      .closePath();
  const slab = (grow: number, from: number, to: number) =>
    new ExtrudeGeometry(plan(grow), { depth: to - from, bevelEnabled: false })
      .rotateX(-Math.PI / 2)
      .translate(0, from, 0);
  add(tender, m.blue, slab(0, 0.5, 4));
  add(tender, m.rust, slab(0.2, -3, 0.5));
  add(tender, m.white, slab(-0.05, 3.9, 4.2), box(1, 1.6, 9, 13, 4.9, 0));
  add(tender, m.dark, box(24, 0.12, 9.6, -13, 4.25, 0));
  add(
    tender,
    m.white,
    box(13, 3, 9.4, 6, 5.6, 0),
    box(10.5, 2.8, 8.4, 6.6, 8.5, 0),
    box(7.5, 2.7, 7.4, 7.6, 11.2, 0),
    box(8.4, 0.3, 8.4, 7.6, 12.7, 0),
  );
  add(
    tender,
    m.glass,
    box(7.7, 1.1, 7.6, 7.6, 11.6, 0),
    ...[2, 4.4, 6.8, 9.2].map((x) => box(1.1, 0.8, 8.5, x, 8.8, 0)),
  );
  add(
    tender,
    m.steel,
    bar([7, 12.8, 0], [7, 19, 0], 0.2, 0.08),
    box(0.3, 0.3, 3.4, 7, 16.4, 0),
  );
  add(tender, m.rust, box(2, 3.4, 2, 1.6, 9, 2.6), box(2, 3.4, 2, 1.6, 9, -2.6));
  add(
    tender,
    m.steel,
    bar([-10, 4.2, 3.6], [-10, 9.5, 3.6], 0.35),
    bar([-10, 9.4, 3.6], [-20, 12.5, 2], 0.25, 0.14),
  );
  add(tender, m.lamps, box(0.3, 0.4, 0.4, 7, 19.1, 0), box(0.2, 0.3, 5, 11.4, 12.5, 0));
  tender.position.set(-150, -FREEBOARD, -260);
  tender.rotation.y = 0.5;
  return tender;
}
