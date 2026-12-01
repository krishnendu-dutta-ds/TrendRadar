import { isCronAuthorized } from "@/lib/api";
import { evaluateAlerts } from "@/lib/alerts";
import { collectAll } from "@/lib/collector";

export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * Scheduled collection. Wired to a Vercel Cron entry every 10 minutes and to
 * the GitHub Actions workflow in .github/workflows/collect.yml for free-tier
 * scheduling.
 */
export async function GET(request: Request) {
  if (!isCronAuthorized(request)) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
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
