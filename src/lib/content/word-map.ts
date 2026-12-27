import "server-only";
import { entries } from "./entries";
import { parseText } from "./rich-text";
import type { EntryKind } from "./schema";

/** One word of the glossary, as a star with a place on the map. */
export interface Word {
  id: string;
  name: string;
  kind: EntryKind;
  summary: string;
  x: number;
  y: number;
  /** Positions in the list of the words it is linked with, in either direction. */
  links: number[];
}

/**
 * Lays out all entries so that linked ones lie close together: every pair pushes apart and
 * every link pulls. It starts from a fixed spiral, so the result is always the same.
 */
function makeMap(): Word[] {
  const index = new Map(entries.map(({ id }, at) => [id, at]));
  const links = entries.map(() => new Set<number>());
  entries.forEach(({ explanation }, from) => {
    for (const { id } of explanation.flatMap(parseText)) {
      const to = id === undefined ? undefined : index.get(id);
      if (to === undefined) continue;
      links[from].add(to);
      links[to].add(from);
    }
  });
  const places = entries.map((_, i) => {
    const far = Math.sqrt(i + 0.5) * 40;
    return { x: far * Math.cos(i * 2.399963), y: far * Math.sin(i * 2.399963) };
  });
  for (let round = 0; round < 260; round++) {
    const heat = 26 * (1 - round / 260) + 0.4;
    const pushes = places.map(({ x, y }) => ({ x: -x * 0.012, y: -y * 0.016 }));
    for (let a = 0; a < places.length; a++) {
      for (let b = a + 1; b < places.length; b++) {
        const [dx, dy] = [places[a].x - places[b].x, places[a].y - places[b].y];
        const gap = Math.max(Math.hypot(dx, dy), 1);
        const pull = links[a].has(b) ? gap / 90 : 0;
        const force = (5200 / gap ** 2 - pull) / gap;
        pushes[a].x += dx * force;
        pushes[a].y += dy * force;
        pushes[b].x -= dx * force;
        pushes[b].y -= dy * force;
      }
    }
    places.forEach((place, i) => {
      const size = Math.hypot(pushes[i].x, pushes[i].y);
      const step = Math.min(size, heat) / Math.max(size, 0.001);
      place.x += pushes[i].x * step;
      place.y += pushes[i].y * step;
    });
  }
  return entries.map(({ id, name, kind, summary }, i) => ({
    id,
    name,
    kind,
    summary,
    x: Math.round(places[i].x),
    y: Math.round(places[i].y),
    links: [...links[i]].sort((a, b) => a - b),
  }));
}

export const wordMap = makeMap();
