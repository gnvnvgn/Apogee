import { connection } from "next/server";
import { combine, getSatellites } from "@/lib/data/satellites";
import { packSky } from "@/lib/orbit/pack-sky";

let last: { madeFrom: number; at: number; file: Int16Array } | undefined;
const KEEP = 10 * 60_000;

/** Where thousands of satellites are now, small enough for the homepage. */
export async function GET() {
  // Never during a build: a download cut short there would count as a failure and block
  // the next try for a quarter of an hour.
  await connection();
  // The space stations come first, so the first dot is the International Space Station.
  const result = combine([
    ...(await Promise.all([
      getSatellites("stations"),
      getSatellites("starlink"),
      getSatellites("gps"),
      getSatellites("weather"),
    ])),
  ]);
  if (result.status === "unavailable") {
    return Response.json(result, {
      status: 503,
      headers: { "Cache-Control": "no-store" },
    });
  }
  const now = Date.now();
  if (!last || last.madeFrom !== result.fetchedAt || now - last.at > KEEP) {
    last = {
      madeFrom: result.fetchedAt,
      at: now,
      file: packSky(result.data, new Date(now)),
    };
  }
  return new Response(new Uint8Array(last.file.buffer as ArrayBuffer), {
    headers: {
      "Content-Type": "application/octet-stream",
      "Cache-Control": "public, max-age=300",
      "X-Made-At": String(last.at),
      "X-Updated-At": String(result.fetchedAt),
      "X-Status": result.status,
    },
  });
}
