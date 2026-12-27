import { findEntry, type LiveName } from "@/lib/content/entries";
import { Term } from "./term";

const general = {
  rocket: "rocket",
  provider: "launch-provider",
  orbit: "orbit",
  mission: "mission-type",
  status: "launch-status",
} as const satisfies Record<LiveName["kind"], string>;

/** A clickable name from live data. Says so honestly when we have not explained it yet. */
export function LiveTerm(live: LiveName) {
  const entry = findEntry(live);
  // "Unknown" is a label for missing data, not a name we still have to explain.
  const unwritten = live.name === "Unknown" ? undefined : live.name;
  return entry ? (
    <Term id={entry.id}>{live.name}</Term>
  ) : (
    <Term id={general[live.kind]} unwritten={unwritten}>
      {live.name}
    </Term>
  );
}
