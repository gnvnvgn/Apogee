import type { z } from "zod";

/**
 * Checks a list row by row. A few bad rows are dropped, so one odd record cannot take a
 * page down. If more than 5% fail, the format has probably changed and we refuse it all.
 */
export function parseRows<S extends z.ZodType>(
  schema: S,
  rows: unknown[],
): z.output<S>[] {
  const good: z.output<S>[] = [];
  let firstProblem = "";
  for (const row of rows) {
    const result = schema.safeParse(row);
    if (result.success) good.push(result.data);
    else firstProblem ||= result.error.issues[0]?.path.join(".") ?? "unknown";
  }
  const bad = rows.length - good.length;
  if (rows.length === 0) throw new Error("The provider sent an empty list");
  if (bad > rows.length * 0.05) {
    throw new Error(`${bad} of ${rows.length} rows failed validation (${firstProblem})`);
  }
  return good;
}
