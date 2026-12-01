import { csvEscape, handleRouteError } from "@/lib/api";
import { getApiUser, unauthorized } from "@/lib/auth";
import { isSupportedGeo, DEFAULT_GEO } from "@/lib/countries";
import { getStore } from "@/lib/store";
import { isoDaysAgo } from "@/lib/utils";
import { statusLabel } from "@/lib/trend-analysis";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const user = await getApiUser(request);
    if (!user) return unauthorized();

    const url = new URL(request.url);
    const geoParam = url.searchParams.get("geo") ?? DEFAULT_GEO;
    const geo = isSupportedGeo(geoParam) ? geoParam.toUpperCase() : DEFAULT_GEO;
    const days = Math.min(Math.max(Number.parseInt(url.searchParams.get("days") ?? "7", 10) || 7, 1), 30);

    const store = getStore();
    const { items } = await store.listTrends({ geo, since: isoDaysAgo(days), sort: "rank", limit: 500 });

    const header = [
      "Rank",
      "Keyword",
      "Country",
      "Geo",
      "Category",
      "Trend status",
      "Approx traffic label (source)",
      "Rank index (derived)",
      "Growth %",
      "First detected",
      "Last detected",
      "Source updated",
      "Observations",
      "Provider",
    ];

    const rows = items.map((trend) =>
      [
        trend.rank,
        trend.query,
        trend.country,
        trend.geo,
        trend.category,
        statusLabel(trend.status),
        trend.approxTrafficLabel ?? "",
        trend.rankIndex,
        trend.growthPct === null ? "" : Math.round(trend.growthPct * 10) / 10,
        trend.firstDetectedAt,
        trend.lastDetectedAt,
        trend.sourceUpdatedAt ?? "",
        trend.observations,
        trend.providerLabel,
      ]
        .map(csvEscape)
        .join(","),
    );

    const csv = [header.join(","), ...rows].join("\n");
    const filename = `trendradar-${geo}-${new Date().toISOString().slice(0, 10)}.csv`;

    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return handleRouteError(error);
  }
}
