import { connection } from "next/server";
import { getIssNow } from "@/lib/data/iss";

export async function GET() {
  await connection();
  const result = await getIssNow();
  return Response.json(result, {
    status: result.status === "unavailable" ? 503 : 200,
    headers: { "Cache-Control": "no-store" },
  });
}
