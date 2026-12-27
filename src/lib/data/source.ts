import "server-only";
import { HttpError, NotUpdatedError } from "./http";
import { defaultStore, type Store } from "./store";

const MINUTE = 60_000;
const MAX_BACKOFF = 6 * 60 * MINUTE;

export type Result<T> =
  /** `stale` means the last refresh failed and this is the last good copy. */
  { status: "fresh" | "stale"; data: T; fetchedAt: number } | { status: "unavailable" };

interface State<T> {
  saved?: { data: T; fetchedAt: number };
  /** Do not contact the provider before this time. */
  nextFetchAt: number;
  failures: number;
}

interface SourceOptions<T> {
  /** Also the cache file name. Raise the version when the shape of T changes. */
  key: string;
  ttlMs: number;
  /** Wait after a first failure. Doubles with each further failure. */
  retryMs?: number;
  load: () => Promise<T>;
  store?: Store;
  now?: () => number;
}

// Shared by all server bundles in this process, so each source has one download at a time.
const shared = globalThis as typeof globalThis & {
  __apogeeRefreshes?: Map<string, Promise<unknown>>;
};
const defaultRefreshes = (shared.__apogeeRefreshes ??= new Map());

function isState(value: unknown): value is State<unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as State<unknown>).nextFetchAt === "number" &&
    typeof (value as State<unknown>).failures === "number"
  );
}

export function createSource<T>(options: SourceOptions<T>): () => Promise<Result<T>> {
  const { key, ttlMs, load, retryMs = 15 * MINUTE, now = Date.now } = options;
  const store = options.store ?? defaultStore;
  const refreshes = options.store
    ? new Map<string, Promise<unknown>>()
    : defaultRefreshes;
  let memory: State<T> = { nextFetchAt: 0, failures: 0 };

  function toResult(state: State<T>): Result<T> {
    if (!state.saved) return { status: "unavailable" };
    return { status: state.failures > 0 ? "stale" : "fresh", ...state.saved };
  }

  function backoff(error: unknown, failures: number): number {
    const growing = Math.min(retryMs * 2 ** (failures - 1), MAX_BACKOFF);
    if (!(error instanceof HttpError)) return growing;
    // A refused or missing address gives the same answer until the data changes.
    const refused = error.status === 403 || error.status === 404 ? ttlMs : 0;
    return Math.max(growing, refused, error.retryAfterMs ?? 0);
  }

  async function refresh(): Promise<State<T>> {
    // Another process, or this one before a restart, may already have newer data.
    const onDisk = await store.read(key);
    let state = memory;
    if (isState(onDisk) && onDisk.nextFetchAt > state.nextFetchAt) {
      state = onDisk as State<T>;
    }
    if (now() < state.nextFetchAt) return (memory = state);

    try {
      const data = await load();
      const fetchedAt = now();
      state = { saved: { data, fetchedAt }, nextFetchAt: fetchedAt + ttlMs, failures: 0 };
    } catch (error) {
      if (error instanceof NotUpdatedError && state.saved) {
        state = { saved: state.saved, nextFetchAt: now() + ttlMs, failures: 0 };
      } else {
        const failures = state.failures + 1;
        const wait = error instanceof NotUpdatedError ? ttlMs : backoff(error, failures);
        state = { saved: state.saved, nextFetchAt: now() + wait, failures };
        console.warn(
          `[data] ${key}: ${error}. Next try in ${Math.round(wait / 1000)} s.`,
        );
      }
    }
    memory = state;
    await store.write(key, state).catch((error) => {
      console.warn(`[data] ${key}: could not save the cache. ${error}`);
    });
    return state;
  }

  return async () => {
    if (now() < memory.nextFetchAt) return toResult(memory);
    let running = refreshes.get(key) as Promise<State<T>> | undefined;
    if (!running) {
      running = refresh().finally(() => refreshes.delete(key));
      refreshes.set(key, running);
    }
    return toResult(await running);
  };
}
