"use client";

import { useEffect, useState } from "react";

/**
 * The current time, refreshed at the start of every `step` milliseconds. Leave out
 * `serverNow` only in parts that are never drawn on the server.
 */
export function useNow(serverNow: number | undefined, step: number) {
  const [now, setNow] = useState(() => serverNow ?? Date.now());

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const wait = () => {
      timer = setTimeout(
        () => {
          setNow(Date.now());
          wait();
        },
        step - (Date.now() % step),
      );
    };
    wait();
    return () => clearTimeout(timer);
  }, [step]);

  return now;
}
