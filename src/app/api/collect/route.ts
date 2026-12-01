import { handleRouteError, jsonError, readBody } from "@/lib/api";
import { evaluateAlerts } from "@/lib/alerts";
import { getApiUser, unauthorized } from "@/lib/auth";
import { collectAll } from "@/lib/collector";
import { collectionGeos, isSupportedGeo, WORLDWIDE_GEO } from "@/lib/countries";
import { rateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const maxDuration = 60;

/** Manual collection trigger used by the "Collect now" button. */
export async function POST(request: Request) {
  try {
    const user = await getApiUser(request);
    if (!user) return unauthorized();

    const limited = rateLimit(`collect:${user.uid}`, 1, 90_000);
    if (!limited.ok) {
      return jsonError(`A collection already ran recently. Try again in ${limited.retryAfter}s.`, 429);
    }

    const body = await readBody<{ geo?: string }>(request);
    let requested = collectionGeos();
    if (body?.geo?.trim()) {
      const geo = body.geo.trim().toUpperCase();
      if (!isSupportedGeo(geo)) {
        return jsonError(
          geo === "WW" || geo === WORLDWIDE_GEO
            ? "Google Trends does not publish a worldwide RSS feed. Select a country to collect trends; worldwide title generation can still use trends across all stored countries."
            : `Unsupported Google Trends country code: ${geo}.`,
        );
      }
      requested = [geo];
    }

    const result = await collectAll(requested);
    const alerts = await evaluateAlerts(result.trends);

    return Response.json({
      ok: result.ok,
      errors: result.errors,
      alertsTriggered: alerts.triggered,
      runs: result.runs.map((run) => ({
        geo: run.geo,
        ok: run.ok,
        collected: run.collected,
        inserted: run.inserted,
        updated: run.updated,
        error: run.error,
      })),
    });
  } catch (error) {
    return handleRouteError(error);
  }
}
