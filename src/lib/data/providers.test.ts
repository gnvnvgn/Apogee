// @vitest-environment node
import { mkdtemp, readFile, readdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { issOrbit } from "@/lib/orbit/iss.fixture";
import { positionAt } from "@/lib/orbit/position";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { issFrom } from "./iss";
import { articlesForLaunch } from "./news";
import { combine, parseOrbits } from "./satellites";

const csv = [
  Object.keys(issOrbit).join(","),
  Object.values(issOrbit).join(","),
  Object.values({ ...issOrbit, OBJECT_NAME: '"A, ""B"""', NORAD_CAT_ID: 100057 }).join(
    ",",
  ),
].join("\r\n");

describe("satellite data", () => {
  test("reads CSV, quoted names and catalogue numbers above 99999", () => {
    const orbits = parseOrbits(csv);
    expect(orbits[0]).toEqual(issOrbit);
    expect(orbits[1]).toMatchObject({ OBJECT_NAME: 'A, "B"', NORAD_CAT_ID: 100057 });
    expect(positionAt(orbits[1], new Date("2026-12-25T12:00:00Z"))).not.toBeNull();
  });

  test("refuses an error page or a changed format", () => {
    expect(() => parseOrbits("<html>Sorry</html>")).toThrow();
    expect(() => parseOrbits(csv.replace("MEAN_MOTION", "SOMETHING"))).toThrow();
  });

  test("a partly failed category is stale and shows its oldest date", () => {
    const joined = combine([
      { status: "fresh", data: [1], fetchedAt: 200 },
      { status: "fresh", data: [2], fetchedAt: 100 },
      { status: "unavailable" },
    ]);
    expect(joined).toEqual({ status: "stale", data: [1, 2], fetchedAt: 100 });
  });
});

describe("ISS", () => {
  const now = Date.parse("2026-12-25T15:12:00Z");

  test("keeps the status and download date of the orbit data", () => {
    const stations = { status: "stale", data: [issOrbit], fetchedAt: 5 } as const;
    const iss = issFrom({ ...stations, data: [...stations.data] }, now);
    expect(iss).toMatchObject({ status: "stale", fetchedAt: 5, data: { at: now } });
  });

  test("is unavailable without orbit data for the station", () => {
    expect(issFrom({ status: "unavailable" }, now)).toEqual({ status: "unavailable" });
    const none = { status: "fresh", data: [], fetchedAt: 5 } as const;
    expect(issFrom({ ...none, data: [] }, now)).toEqual({ status: "unavailable" });
  });
});

test("finds the articles for one launch", () => {
  const article = { id: 1, title: "", url: "", site: "", publishedAt: "" };
  const list = [
    { ...article, launchIds: ["a"] },
    { ...article, launchIds: ["b"] },
  ];
  expect(articlesForLaunch(list, "b")).toEqual([list[1]]);
});

describe("a full Launch Library outage, with only the network replaced", () => {
  const launch = {
    id: "x",
    url: "https://ll.thespacedevs.com/2.3.0/launches/x/",
    name: "Test rocket | Test payload",
    status: { id: 1, name: "Go", description: "" },
    last_updated: "2026-12-19T10:26:05Z",
    net: "2026-12-26T11:40:00Z",
    launch_service_provider: { id: 1, name: "P" },
    rocket: { configuration: { id: 1, name: "R", full_name: "R 1" } },
    pad: { name: "Pad", location: { name: "Place" } },
  };
  let dir: string;

  beforeEach(async () => {
    dir = await mkdtemp(path.join(tmpdir(), "apogee-"));
    vi.stubEnv("DATA_CACHE_DIR", dir);
    vi.spyOn(console, "warn").mockImplementation(() => {});
    return () => {
      vi.unstubAllEnvs();
      vi.unstubAllGlobals();
    };
  });

  const freshModule = async () => {
    vi.resetModules();
    return import("./launches");
  };

  test("saved launches survive HTTP 429, and no copy means unavailable", async () => {
    const request = vi.fn(async () => Response.json({ results: [launch] }));
    vi.stubGlobal("fetch", request);
    const first = await (await freshModule()).getUpcomingLaunches();
    expect(first).toMatchObject({ status: "fresh", data: [{ rocket: { name: "R 1" } }] });

    // Make the saved copy due for a refresh, then restart into an outage.
    const file = path.join(dir, (await readdir(dir))[0]);
    const saved = JSON.parse(await readFile(file, "utf8"));
    await writeFile(file, JSON.stringify({ ...saved, nextFetchAt: 1 }));
    request.mockImplementation(async () => new Response("slow down", { status: 429 }));

    const launches = await freshModule();
    const second = await launches.getUpcomingLaunches();
    expect(second).toEqual({ ...first, status: "stale" });
    expect(await launches.getPastLaunches()).toEqual({ status: "unavailable" });
  });
});
