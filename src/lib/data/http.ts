import "server-only";

export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly retryAfterMs?: number,
  ) {
    super(`HTTP ${status}`);
  }
}

/** The provider says our copy is already the newest one. */
export class NotUpdatedError extends Error {}

export function parseRetryAfter(value: string | null, now: number): number | undefined {
  if (!value) return undefined;
  const seconds = Number(value);
  const ms = Number.isFinite(seconds) ? seconds * 1000 : Date.parse(value) - now;
  return Number.isFinite(ms) && ms > 0 ? ms : undefined;
}

/** Node's fetch asks for compressed responses by default, as CelesTrak requires. */
export async function fetchText(
  url: string,
  headers: Record<string, string> = {},
): Promise<string> {
  const response = await fetch(url, {
    headers,
    cache: "no-store",
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) {
    const body = await response.text().catch(() => "");
    if (response.status === 403 && body.includes("has not updated")) {
      throw new NotUpdatedError();
    }
    throw new HttpError(
      response.status,
      parseRetryAfter(response.headers.get("retry-after"), Date.now()),
    );
  }
  return response.text();
}
