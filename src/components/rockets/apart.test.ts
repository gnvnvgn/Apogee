// @vitest-environment node
import { BoxGeometry, Texture } from "three";
import { expect, test, vi } from "vitest";
import { drawings } from "@/lib/rocket-drawings";
import { coreOf, piecesOf } from "@/lib/rocket-pieces";
import { slice, takeApart } from "./apart";
import { RocketBuilder } from "./rocket-model";

// The paint needs a canvas, which there is not here. The shapes do not.
vi.mock("./liveries", () => ({ makeCoats: () => [] }));
vi.mock("../three/studio", async (load) => ({
  ...(await load<object>()),
  paintTexture: () => new Texture(),
}));

const open = Object.keys(drawings).filter((id) => piecesOf(id));

test.each(open)("the pieces of %s follow each other without a hole", (id) => {
  const pieces = piecesOf(id)!;
  const middle = pieces.filter(({ kind }) => kind !== "booster");
  expect(middle[0].from).toBe(0);
  middle.slice(1).forEach(({ from }, i) => expect(from).toBe(middle[i].to));
  expect(middle.at(-1)!.to).toBe(Math.max(...drawings[id].map(({ top }) => top)));
  expect(new Set(pieces.map(({ kind }) => kind)).size).toBe(pieces.length);
  if (middle.length < pieces.length) {
    const beside = drawings[id].filter(({ x }) => x);
    expect(beside.every(({ x = 0 }) => Math.abs(x) > coreOf(id))).toBe(true);
  }
});

test("a cut keeps one side and closes on the line", () => {
  const box = new BoxGeometry(2, 2, 2);
  const half = slice(box, 1, 0.5, 1)!;
  half.computeBoundingBox();
  expect(half.boundingBox!.min.y).toBeCloseTo(0.5);
  expect(half.boundingBox!.max.y).toBeCloseTo(1);
  expect(Object.keys(half.attributes).toSorted()).toEqual(["normal", "position", "uv"]);
  expect(slice(box, 1, 3, 1)).toBeUndefined();
});

test.each(["falcon-heavy", "h3", "starship"])("%s comes apart in order", (id) => {
  const pieces = piecesOf(id)!;
  const { rocket } = new RocketBuilder(new Texture()).build(id, true);
  const loose = takeApart(rocket, id, pieces, new Texture());
  const sides = loose.filter(({ piece }) => pieces[piece].kind === "booster");
  const hasSides = pieces[0].kind === "booster";
  expect(sides).toHaveLength(hasSides ? 2 : 0);
  expect(loose).toHaveLength(pieces.length + (hasSides ? 1 : 0));
  for (const { group, width, height } of loose) {
    expect(group.children.length).toBeGreaterThan(0);
    expect(width).toBeGreaterThan(1);
    expect(height).toBeGreaterThan(1);
  }
  const nose = loose.at(-1)!;
  expect(Boolean(nose.halves)).toBe(pieces.at(-1)!.kind === "fairing");
});
