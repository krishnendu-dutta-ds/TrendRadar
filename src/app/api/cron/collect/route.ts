import { isCronAuthorized } from "@/lib/api";
import { evaluateAlerts } from "@/lib/alerts";
import { collectAll } from "@/lib/collector";

export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * Scheduled collection. Wired to a Vercel Cron entry every hour and to
 * the GitHub Actions workflow in .github/workflows/collect.yml for free-tier
 * scheduling.
 */
export async function GET(request: Request) {
  if (!isCronAuthorized(request)) {
    // A scheduler that brings a token but is still rejected tells us which side
    // needs fixing: a missing server secret or a mismatched pair of secrets.
    // Anonymous callers get no configuration details.
    const presented = Boolean(request.headers.get("authorization") || request.headers.get("x-cron-secret"));
    const configured = Boolean(process.env.CRON_SECRET?.trim());
    const hint = presented
      ? configured
        ? "The bearer token does not match this deployment's CRON_SECRET."
        : "CRON_SECRET is not set on this deployment, so scheduled calls are rejected in production."
      : undefined;

    return Response.json({ error: "Unauthorized", ...(hint ? { hint } : {}) }, { status: 401 });
  }

  const geoParam = new URL(request.url).searchParams.get("geo");
  const geos = geoParam ? [geoParam.toUpperCase()] : undefined;

  const result = await collectAll(geos);
  const alerts = await evaluateAlerts(result.trends);

  return Response.json(
    {
      ok: result.ok,
      collectedAt: new Date().toISOString(),
      alertsTriggered: alerts.triggered,
      runs: result.runs,
      errors: result.errors,
    },
    { status: result.ok ? 200 : 502 },
  );
}

export const POST = GET;
