"use client";

import type { CategoryId } from "@/lib/data/categories";
import type { Result } from "@/lib/data/source";
import type { OrbitRecord } from "@/lib/orbit/position";
import { useCallback, useEffect, useState } from "react";

type Orbits = Result<OrbitRecord[]>;

/** Loads each group once, when it is first needed. Undefined while it loads. */
export function useSatellites(needed: readonly CategoryId[]) {
  const [results, setResults] = useState<Partial<Record<CategoryId, Orbits>>>({});
  const missing = needed.find((id) => !results[id]);

  useEffect(() => {
    if (!missing) return;
    const stop = new AbortController();
    const load = async (): Promise<Orbits> => {
      try {
        const response = await fetch(`/api/satellites/${missing}`, {
          signal: stop.signal,
        });
        if (response.ok) return (await response.json()) as Orbits;
      } catch {
        // Offline or the server is down: the page says so.
      }
      return { status: "unavailable" };
    };
    void load().then((result) => {
      if (!stop.signal.aborted) {
        setResults((previous) => ({ ...previous, [missing]: result }));
      }
    });
    return () => stop.abort();
  }, [missing]);

  const retry = useCallback(
    (id: CategoryId) => setResults((previous) => ({ ...previous, [id]: undefined })),
    [],
  );
  return { results, retry };
}
