"use client";

import { type Exactness, splitTime } from "@/lib/countdown";
import { useNow } from "@/lib/use-now";
import { type ReactNode, useEffect, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";

const never = () => () => {};
const findPlace = () => document.getElementById("header-status");

/** Shows something about the page inside the header, which itself is on every page. */
export function HeaderStatus({ children }: { children: ReactNode }) {
  const place = useSyncExternalStore(never, findPlace, () => null);
  return place && createPortal(children, place);
}

const short = (value: number) => String(value).padStart(2, "0");

/** The countdown moves into the header once the large one has scrolled out of view. */
export function HeaderCountdown({
  time,
  exact,
  now: serverNow,
}: {
  time: string;
  exact: Exactness;
  now: number;
}) {
  const now = useNow(serverNow, 1000);
  const [isAway, setIsAway] = useState(false);

  useEffect(() => {
    const frame = document.querySelector("[data-frame]");
    if (!frame || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([{ isIntersecting }]) =>
      setIsAway(!isIntersecting),
    );
    observer.observe(frame);
    return () => observer.disconnect();
  }, []);

  const left = Date.parse(time) - now;
  if (!isAway || left <= 0) return null;
  const parts = splitTime(left, exact);
  const text =
    exact === "hour"
      ? `about ${parts.map(({ value, unit }) => `${value} ${unit}`).join(" ")}`
      : parts
          .map(({ value, unit }) => (unit.startsWith("day") ? `${value}d` : short(value)))
          .join(":")
          .replace("d:", "d ");
  return (
    <HeaderStatus>
      <a href="#content" aria-label="Back to the countdown">
        {text}
      </a>
    </HeaderStatus>
  );
}
