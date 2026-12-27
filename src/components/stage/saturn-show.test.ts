// @vitest-environment node
import story from "../../../content/saturn-v-story.json";
import { expect, test } from "vitest";
import { saturnMoments } from "./saturn-show";

test("every step of the story has its own pose", () => {
  for (const { state } of story.beats)
    expect(saturnMoments[state]).toBeTypeOf("function");
});

test("the ladder is out before Neil climbs down, and the words come last", () => {
  const steps = Array.from({ length: 101 }, (_, i) => saturnMoments.step(i / 100));
  for (const { climb, ladder } of steps)
    if (climb > 0) expect(ladder).toBeGreaterThan(0.95);
  for (const { climb, quote } of steps)
    if (quote > 0) expect(climb).toBeGreaterThan(0.95);
  expect(steps.at(-1)).toMatchObject({ climb: 1, quote: 1, above: 0 });
});
