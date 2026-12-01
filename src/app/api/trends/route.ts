import { handleRouteError } from "@/lib/api";
import { getApiUser, unauthorized } from "@/lib/auth";
import { DEFAULT_GEO, isSupportedGeo } from "@/lib/countries";
import { getStore } from "@/lib/store";
import { isoDaysAgo } from "@/lib/utils";
import type { TrendFilter, TrendStatus } from "@/lib/types";

export const runtime = "nodejs";

const STATUSES: (TrendStatus | "hot")[] = [
  "emerging",
  "rising",
  "accelerating",
  "peaking",
  "declining",
  "stable",
  "insufficient_data",
  "hot",
];

export async function GET(request: Request) {
  try {
    const user = await getApiUser(request);
    if (!user) return unauthorized();

    const url = new URL(request.url);
    const geoParam = url.searchParams.get("geo") ?? DEFAULT_GEO;
    const geo = isSupportedGeo(geoParam) ? geoParam.toUpperCase() : DEFAULT_GEO;
    const statusParam = url.searchParams.get("status") ?? "";
    const days = Number.parseInt(url.searchParams.get("days") ?? "7", 10);
    const limit = Number.parseInt(url.searchParams.get("limit") ?? "50", 10);

    const filter: TrendFilter = {
      geo,
      category: url.searchParams.get("category") ?? undefined,
      status: STATUSES.includes(statusParam as TrendStatus | "hot") ? (statusParam as TrendStatus | "hot") : undefined,
      search: url.searchParams.get("search") ?? undefined,
      since: isoDaysAgo(Number.isFinite(days) ? Math.min(Math.max(days, 1), 30) : 7),
      sort: (url.searchParams.get("sort") as TrendFilter["sort"]) ?? "rank",
      limit: Number.isFinite(limit) ? Math.min(Math.max(limit, 1), 200) : 50,
    };

    const result = await getStore().listTrends(filter);
    return Response.json(result);
  } catch (error) {
    return handleRouteError(error);
  }
}
