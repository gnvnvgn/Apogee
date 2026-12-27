"use client";

import type { Pass } from "@/lib/orbit/passes";
import type { OrbitRecord } from "@/lib/orbit/position";
import { useEffect, useState } from "react";
import { type Place, passesFrom } from "./passes";

export interface BrightPasses {
  passes: { orbit: OrbitRecord; pass: Pass }[];
  isDone: boolean;
}

/** Below this a pass is behind houses and trees for most people. */
const HIGH_ENOUGH = 30;
/** Milliseconds of work before the page gets a turn. */
const SLICE = 12;

/**
 * Looks through the brightest satellites for passes that people can see. That is a lot of
 * work, so it goes in small pieces and the page never stands still.
 */
export function useBrightPasses(
  orbits: readonly OrbitRecord[] | undefined,
  place: Place | undefined,
): BrightPasses {
  const [found, setFound] = useState<BrightPasses & { of?: unknown; at?: Place }>({
    passes: [],
    isDone: false,
  });

  useEffect(() => {
    if (!orbits || !place) return;
    let timer: ReturnType<typeof setTimeout>;
    let next = 0;
    const passes: BrightPasses["passes"] = [];
    const work = () => {
      const start = performance.now();
      while (next < orbits.length && performance.now() - start < SLICE) {
        const orbit = orbits[next++];
        for (const pass of passesFrom(orbit, place)) {
          if (pass.visible && pass.peak.elevation >= HIGH_ENOUGH)
            passes.push({ orbit, pass });
        }
      }
      if (next < orbits.length) {
        timer = setTimeout(work, 4);
        return;
      }
      passes.sort((a, b) => a.pass.start.at.getTime() - b.pass.start.at.getTime());
      setFound({ passes, isDone: true, of: orbits, at: place });
    };
    timer = setTimeout(work, 60);
    return () => clearTimeout(timer);
  }, [orbits, place]);

  // The answer for the last place is not an answer for this one.
  return found.of === orbits && found.at === place
    ? found
    : { passes: [], isDone: false };
}
