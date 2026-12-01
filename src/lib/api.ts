import { AiNotConfiguredError, AiQuotaError, AiRequestError } from "@/lib/ai/gemini";

export function jsonError(message: string, status = 400) {
  return Response.json({ error: message }, { status });
}

export async function readBody<T>(request: Request): Promise<T | null> {
  try {
    return (await request.json()) as T;
  } catch {
    return null;
  }
}

/** Maps domain errors to safe HTTP responses without leaking internals. */
export function handleRouteError(error: unknown): Response {
  if (error instanceof AiNotConfiguredError) {
    return jsonError(error.message, 503);
  }
  if (error instanceof AiQuotaError) {
    return jsonError(error.message, 429);
  }
  if (error instanceof AiRequestError) {
    if (error.status === 400 || error.status === 401 || error.status === 403) {
      return jsonError(error.message, 400);
    }
    return jsonError(error.message, error.status === 429 ? 429 : 502);
  }
  const message = error instanceof Error ? error.message : "Unexpected server error.";
  console.error("[api]", message);
  return jsonError("Something went wrong on the server. Please try again.", 500);
}

export function isCronAuthorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) {
    // Without a configured secret only local development may trigger cron jobs.
    return process.env.NODE_ENV !== "production";
  }
  const auth = request.headers.get("authorization");
  const explicit = request.headers.get("x-cron-secret");
  const vercelCron = request.headers.get("x-vercel-cron");
  return auth === `Bearer ${secret}` || explicit === secret || Boolean(vercelCron && auth === null);
}

export function csvEscape(value: unknown): string {
  const text = value === null || value === undefined ? "" : String(value);
  if (/[",\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}
