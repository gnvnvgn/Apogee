/**
 * Works out which dots on the homepage's Earth are land, once, so that visitors do not have
 * to. Run it with `node scripts/make-land-dots.mjs` after changing the number of dots.
 */
import { writeFileSync, readFileSync } from "node:fs";
import { geoPath, geoEquirectangular } from "d3-geo";
import { feature } from "topojson-client";

const count = 90_000;
const world = JSON.parse(readFileSync("node_modules/world-atlas/land-50m.json", "utf8"));

/** Rows of a map, filled by drawing the outline of the land. Quicker than asking per dot. */
const [width, height] = [2160, 1080];
const rows = Array.from({ length: height }, () => []);
const map = geoEquirectangular()
  .scale(width / 2 / Math.PI)
  .translate([width / 2, height / 2]);
let start;
let last;
const edge = ([x1, y1], [x2, y2]) => {
  const [top, bottom] = y1 < y2 ? [y1, y2] : [y2, y1];
  for (let row = Math.max(0, Math.ceil(top - 0.5)); row + 0.5 < bottom; row++) {
    if (row >= height || y1 === y2) continue;
    rows[row].push(x1 + ((row + 0.5 - y1) / (y2 - y1)) * (x2 - x1));
  }
};
geoPath(map, {
  beginPath() {},
  moveTo(x, y) {
    start = last = [x, y];
  },
  lineTo(x, y) {
    edge(last, [x, y]);
    last = [x, y];
  },
  closePath() {
    edge(last, start);
  },
})(feature(world, world.objects.land));
for (const row of rows) row.sort((a, b) => a - b);

const bits = new Uint8Array(Math.ceil(count / 8));
const golden = Math.PI * (3 - Math.sqrt(5));
let land = 0;
for (let i = 0; i < count; i++) {
  const z = 1 - (2 * (i + 0.5)) / count;
  const longitude = (((i * golden) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  const x = ((longitude / (2 * Math.PI) + 0.5) % 1) * width;
  const y = (0.5 - Math.asin(z) / Math.PI) * height;
  const crossings = rows[Math.min(height - 1, Math.floor(y))].filter((at) => at < x);
  if (crossings.length % 2) {
    bits[i >> 3] |= 1 << (i & 7);
    land++;
  }
}
writeFileSync(
  "src/components/home/land-dots.json",
  `${JSON.stringify({ count, land, bits: Buffer.from(bits).toString("base64") }, null, 2)}\n`,
);
console.log(`${land} of ${count} dots are land (${((land / count) * 100).toFixed(1)}%)`);
