import { cleanName, searchPlaces } from "@/lib/data/places";

/** The name comes in the body, so it does not end up in the logs of web servers. */
export async function POST(request: Request) {
  const body: unknown = await request.json().catch(() => null);
  const name = cleanName((body as { name?: unknown } | null)?.name);
  if (name.length < 2 || name.length > 80) {
    return Response.json({ error: "Give a name of 2 to 80 letters" }, { status: 400 });
  }
  const result = await searchPlaces(name);
  return Response.json(result, {
    status: result.status === "ok" ? 200 : 503,
    headers: { "Cache-Control": "no-store" },
  });
}
