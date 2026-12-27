import "server-only";
import { z } from "zod";
import { fetchText, HttpError } from "./http";

/** A town or city, with just enough to tell it from others with the same name. */
export interface FoundPlace {
  id: number;
  name: string;
  /** Region and country, such as "Ohio, United States". */
  area: string;
  latitude: number;
  longitude: number;
}

export type PlaceResult =
  { status: "ok"; places: FoundPlace[] } | { status: "unavailable" };

const answer = z.object({
  results: z
    .array(
      z.object({
        id: z.number(),
        name: z.string().min(1),
        latitude: z.number().min(-90).max(90),
        longitude: z.number().min(-180).max(180),
        admin1: z.string().optional(),
        country: z.string().optional(),
      }),
    )
    // Left out when nothing has that name.
    .default([]),
});

export const parsePlaces = (text: string): FoundPlace[] =>
  answer
    .parse(JSON.parse(text))
    .results.map(({ id, name, latitude, longitude, admin1, country }) => ({
      id,
      name,
      area: [admin1, country].filter((part) => part && part !== name).join(", "),
      latitude,
      longitude,
    }));

export const cleanName = (value: unknown) =>
  typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";

const KEEP = 24 * 60 * 60_000;
const MOST_NAMES = 500;
const MINUTE = 60_000;
/** Open-Meteo allows 600 a minute and 10,000 a day. We stay far below both. */
const PER_MINUTE = 60;
const PER_DAY = 5000;

/**
 * Looks up a name with Open-Meteo. Answers are kept for a day, and only in memory: they say
 * where our visitors are. Open-Meteo sees the name and our server, not the visitor.
 */
export function createPlaceSearch(
  load = (name: string) =>
    fetchText(
      `https://geocoding-api.open-meteo.com/v1/search?${new URLSearchParams({
        name,
        count: "6",
        language: "en",
        format: "json",
      })}`,
    ),
  now = Date.now,
) {
  const kept = new Map<string, { at: number; places: FoundPlace[] }>();
  let requests: number[] = [];
  let notBefore = 0;

  return async (name: string): Promise<PlaceResult> => {
    const key = name.toLowerCase();
    const known = kept.get(key);
    if (known && now() - known.at < KEEP) return { status: "ok", places: known.places };
    requests = requests.filter((at) => now() - at < 24 * 60 * MINUTE);
    const lately = requests.filter((at) => now() - at < MINUTE).length;
    if (now() < notBefore || lately >= PER_MINUTE || requests.length >= PER_DAY) {
      return { status: "unavailable" };
    }
    requests.push(now());
    try {
      const places = parsePlaces(await load(name));
      kept.delete(key);
      kept.set(key, { at: now(), places });
      if (kept.size > MOST_NAMES) kept.delete(kept.keys().next().value!);
      return { status: "ok", places };
    } catch (error) {
      const wait =
        error instanceof HttpError && error.status === 429 ? 15 * MINUTE : 5000;
      const asked = error instanceof HttpError ? (error.retryAfterMs ?? 0) : 0;
      notBefore = now() + Math.max(wait, asked);
      console.warn(`[data] places: ${error instanceof HttpError ? error : "failed"}`);
      return { status: "unavailable" };
    }
  };
}

export const searchPlaces = createPlaceSearch();
