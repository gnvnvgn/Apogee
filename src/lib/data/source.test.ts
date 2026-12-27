// @vitest-environment node
import { beforeEach, describe, expect, test, vi } from "vitest";
import { HttpError, NotUpdatedError, parseRetryAfter } from "./http";
import { createSource } from "./source";
import type { Store } from "./store";

const MINUTE = 60_000;

function setup(load: () => Promise<string>, files = new Map<string, unknown>()) {
  let time = 1_000_000;
  const store: Store = {
    read: async (key) => files.get(key),
    write: async (key, value) => void files.set(key, structuredClone(value)),
  };
  const make = () =>
    createSource({ key: "k", ttlMs: 60 * MINUTE, load, store, now: () => time });
  return { get: make(), restart: make, wait: (ms: number) => (time += ms) };
}

beforeEach(() => void vi.spyOn(console, "warn").mockImplementation(() => {}));

describe("createSource", () => {
  test("calls the provider once while data is fresh, even with many visitors", async () => {
    const load = vi.fn(async () => "a");
    const { get } = setup(load);
    const results = await Promise.all([get(), get(), get()]);
    await get();
    expect(load).toHaveBeenCalledTimes(1);
    expect(results[2]).toMatchObject({ status: "fresh", data: "a" });
  });

  test("serves the last good copy with its real date during an outage", async () => {
    const load = vi.fn(async () => "a");
    const { get, wait } = setup(load);
    await get();
    load.mockRejectedValue(new TypeError("fetch failed"));
    wait(61 * MINUTE);
    expect(await get()).toEqual({ status: "stale", data: "a", fetchedAt: 1_000_000 });
  });

  test("says unavailable when there has never been any data", async () => {
    const { get } = setup(async () => Promise.reject(new HttpError(500)));
    expect(await get()).toEqual({ status: "unavailable" });
  });

  test("waits longer after each failure, then recovers", async () => {
    const load = vi.fn(async (): Promise<string> => Promise.reject(new HttpError(503)));
    const { get, wait } = setup(load);
    await get();
    wait(14 * MINUTE);
    await get();
    expect(load).toHaveBeenCalledTimes(1);
    wait(2 * MINUTE);
    await get();
    expect(load).toHaveBeenCalledTimes(2);
    wait(20 * MINUTE); // The second wait is 30 minutes.
    await get();
    expect(load).toHaveBeenCalledTimes(2);
    wait(11 * MINUTE);
    load.mockResolvedValue("b");
    expect(await get()).toMatchObject({ status: "fresh", data: "b" });
  });

  test("obeys Retry-After on HTTP 429", async () => {
    const load = vi.fn(async (): Promise<string> =>
      Promise.reject(new HttpError(429, 50 * MINUTE)),
    );
    const { get, wait } = setup(load);
    await get();
    wait(49 * MINUTE);
    await get();
    expect(load).toHaveBeenCalledTimes(1);
    wait(2 * MINUTE);
    await get();
    expect(load).toHaveBeenCalledTimes(2);
  });

  test("does not download again, or forget a backoff, after a restart", async () => {
    const load = vi.fn(async () => "a");
    const { get, restart, wait } = setup(load);
    await get();
    expect(await restart()()).toMatchObject({ status: "fresh", data: "a" });
    expect(load).toHaveBeenCalledTimes(1);
    load.mockRejectedValue(new HttpError(500));
    wait(61 * MINUTE);
    await get();
    expect(await restart()()).toMatchObject({ status: "stale", data: "a" });
    expect(load).toHaveBeenCalledTimes(2);
  });

  test("treats 'not updated yet' as success", async () => {
    const load = vi.fn(async () => "a");
    const { get, wait } = setup(load);
    await get();
    load.mockRejectedValue(new NotUpdatedError());
    wait(61 * MINUTE);
    expect(await get()).toMatchObject({ status: "fresh", data: "a" });
  });

  test("ignores a damaged cache file", async () => {
    const { get } = setup(async () => "a", new Map([["k", { nonsense: true }]]));
    expect(await get()).toMatchObject({ status: "fresh", data: "a" });
  });
});

test("reads Retry-After as seconds or as a date", () => {
  expect(parseRetryAfter("120", 0)).toBe(120_000);
  expect(parseRetryAfter("Thu, 01 Jan 1970 00:01:00 GMT", 0)).toBe(60_000);
  expect(parseRetryAfter("soon", 0)).toBeUndefined();
  expect(parseRetryAfter(null, 0)).toBeUndefined();
});
