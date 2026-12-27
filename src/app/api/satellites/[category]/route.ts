import { isCategoryId } from "@/lib/data/categories";
import { getSatellites } from "@/lib/data/satellites";

export async function GET(
  _request: Request,
  { params }: RouteContext<"/api/satellites/[category]">,
) {
  const { category } = await params;
  if (!isCategoryId(category)) {
    return Response.json({ error: "Unknown category" }, { status: 404 });
  }
  const result = await getSatellites(category);
  const ok = result.status !== "unavailable";
  return Response.json(result, {
    status: ok ? 200 : 503,
    headers: { "Cache-Control": ok ? "public, max-age=600" : "no-store" },
  });
}
