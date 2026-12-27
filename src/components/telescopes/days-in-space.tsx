"use client";

import { HeaderStatus } from "@/components/header-status";
import { useSyncExternalStore } from "react";

const DAY = 86_400_000;
const never = () => () => {};

const daysSince = (launched: string) =>
  Math.floor((Date.now() - Date.parse(launched)) / DAY);

/** How long the telescope has been flying, on the visitor's clock. */
export function DaysInSpace({ launched, date }: { launched: string; date: string }) {
  const days = useSyncExternalStore(
    never,
    () => daysSince(launched),
    () => null,
  );
  return (
    <>
      In space since {date}
      {days !== null && (
        <HeaderStatus>
          <span aria-hidden="true">Day {days}</span>
        </HeaderStatus>
      )}
    </>
  );
}
