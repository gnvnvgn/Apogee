import { expect, test, vi } from "vitest";
import { HttpError } from "./http";
import { cleanName, createPlaceSearch, parsePlaces } from "./places";

vi.mock("server-only", () => ({}));

const answer = JSON.stringify({
  results: [
    {
      id: 2759794,
      name: "Amsterdam",
      latitude: 52.37403,
      longitude: 4.88969,
      admin1: "North Holland",
      country: "Netherlands",
      population: 741636,
    },
    {
      id: 1,
      name: "Singapore",
      latitude: 1.28967,
      longitude: 103.85007,
      country: "Singapore",
    },
  ],
});

test("a place keeps its name, area and position", () => {
  const [amsterdam, singapore] = parsePlaces(answer);
  expect(amsterdam).toEqual({
    id: 2759794,
    name: "Amsterdam",
    area: "North Holland, Netherlands",
    latitude: 52.37403,
    longitude: 4.88969,
  });
  expect(singapore.area).toBe("");
  expect(parsePlaces("{}")).toEqual([]);
  expect(() => parsePlaces('{"results":[{"id":1,"name":"X","latitude":200}]}')).toThrow();
});

test("the same name is looked up once a day", async () => {
  let time = 0;
  const load = vi.fn(async () => answer);
  const search = createPlaceSearch(load, () => time);
  await search("Amsterdam");
  await search("amsterdam");
  expect(load).toHaveBeenCalledTimes(1);
  time = 25 * 3_600_000;
  await search("Amsterdam");
  expect(load).toHaveBeenCalledTimes(2);
});

test("it stops asking when there are too many requests", async () => {
  let time = 1;
  const load = vi.fn(async () => answer);
  const search = createPlaceSearch(load, () => time);
  for (let i = 0; i < 70; i++) await search(`place ${i}`);
  expect(load).toHaveBeenCalledTimes(60);
  time += 61_000;
  expect((await search("place 65")).status).toBe("ok");
});

test("it waits after HTTP 429", async () => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  let time = 1;
  const load = vi.fn(async () => {
    throw new HttpError(429);
  });
  const search = createPlaceSearch(load, () => time);
  expect((await search("Paris")).status).toBe("unavailable");
  time += 10 * 60_000;
  await search("Paris");
  expect(load).toHaveBeenCalledTimes(1);
  time += 6 * 60_000;
  await search("Paris");
  expect(load).toHaveBeenCalledTimes(2);
});

test("names are cleaned up", () => {
  expect(cleanName("  New   York ")).toBe("New York");
  expect(cleanName(3)).toBe("");
});
