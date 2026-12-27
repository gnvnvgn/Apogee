import type { Result } from "@/lib/data/source";

const format = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "long",
  timeStyle: "short",
  timeZone: "UTC",
});

/** Goes on every screen that shows live data. */
export function DataUpdated({ result }: { result: Result<unknown> }) {
  if (result.status === "unavailable") {
    return <p>This data is not available right now. Please try again later.</p>;
  }
  const date = new Date(result.fetchedAt);
  return (
    <p>
      Data last updated{" "}
      <time dateTime={date.toISOString()}>{format.format(date)} UTC</time>.
      {result.status === "stale" &&
        " We could not get all of the newest data, so some of this may be out of date."}
    </p>
  );
}
