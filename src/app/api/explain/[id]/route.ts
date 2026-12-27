import { entries, getEntry } from "@/lib/content/entries";

export const generateStaticParams = () => entries.map(({ id }) => ({ id }));

export async function GET(
  _request: Request,
  { params }: RouteContext<"/api/explain/[id]">,
) {
  const entry = getEntry((await params).id);
  return entry
    ? Response.json(entry)
    : Response.json({ error: "Unknown entry" }, { status: 404 });
}
