import { drawings } from "@/lib/rocket-drawings";
import { looks } from "@/lib/rocket-looks";
import { expect, test } from "vitest";
import { liveries } from "./liveries";
import { cutBy } from "./rocket-model";

test("paint only goes on rockets that exist, and stays on a straight part of the hull", () => {
  for (const [id, coats] of Object.entries(liveries)) {
    const drawing = drawings[id];
    expect(drawing, id).toBeDefined();
    for (const { from, to, radius, x = 0 } of coats) {
      expect(to).toBeGreaterThan(from);
      const under = drawing.filter(
        (part) =>
          Math.abs((part.x ?? 0) - x) < 0.6 &&
          part.bottom < to - 0.2 &&
          part.top > from + 0.2,
      );
      expect(under.length, `${id} ${from}`).toBeGreaterThan(0);
      for (const part of under) {
        const widest = Math.max(part.width, part.topWidth ?? part.width) / 2;
        expect(
          widest,
          `${id}: ${part.bottom}-${part.top} under ${from}-${to}`,
        ).toBeLessThan(radius + 0.03);
      }
    }
  }
});

test("a hull in several colours is cut where the colour changes", () => {
  const pieces = cutBy({ bottom: 0, top: 10, width: 4, topWidth: 2 }, [
    { from: 2, to: 4, colour: "#ff0000" },
  ]);
  expect(pieces.map(({ piece, colour }) => [piece.bottom, piece.top, colour])).toEqual([
    [0, 2, undefined],
    [2, 4, "#ff0000"],
    [4, 10, undefined],
  ]);
  expect(pieces[1].piece.width).toBeCloseTo(3.6);
});

test("few rockets are still plain white", () => {
  const plain = Object.entries(looks).filter(
    ([id, look]) =>
      !liveries[id] && !look.tints && !look.bands && new Set(look.colours).size < 2,
  );
  expect(plain.map(([id]) => id).filter((id) => id !== "space-shuttle")).toEqual([]);
});
