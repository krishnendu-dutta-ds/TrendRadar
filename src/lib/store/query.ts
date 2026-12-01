import { normalizeQuery } from "@/lib/utils";
import { isHotStatus } from "@/lib/trend-analysis";
import type { Paginated, Trend, TrendFilter } from "@/lib/types";

/** Filtering + sorting shared by every Store implementation. */
export function filterAndSortTrends(trends: Trend[], filter: TrendFilter): Paginated<Trend> {
  let items = [...trends];

  if (filter.geo) {
    items = items.filter((trend) => trend.geo === filter.geo);
  }

  if (filter.category) {
    items = items.filter((trend) => trend.category === filter.category);
  }

  if (filter.status) {
    items =
      filter.status === "hot"
        ? items.filter((trend) => isHotStatus(trend.status))
        : items.filter((trend) => trend.status === filter.status);
  }

  if (filter.since) {
    const cutoff = new Date(filter.since).getTime();
    if (Number.isFinite(cutoff)) {
      items = items.filter((trend) => new Date(trend.lastDetectedAt).getTime() >= cutoff);
    }
  }

  if (filter.search) {
    const needle = normalizeQuery(filter.search);
    items = items.filter(
      (trend) =>
        trend.normalizedQuery.includes(needle) ||
        trend.news.some((item) => normalizeQuery(item.title).includes(needle)),
    );
  }

  switch (filter.sort) {
    case "recent":
      items.sort((a, b) => new Date(b.lastDetectedAt).getTime() - new Date(a.lastDetectedAt).getTime());
      break;
    case "growth":
      items.sort((a, b) => (b.growthPct ?? -Infinity) - (a.growthPct ?? -Infinity));
      break;
    case "traffic":
      items.sort((a, b) => (b.approxTraffic ?? -1) - (a.approxTraffic ?? -1));
      break;
    case "rank":
    default:
      items.sort((a, b) => {
        if (a.geo !== b.geo) return a.geo.localeCompare(b.geo);
        return a.rank - b.rank;
      });
      break;
  }

  const total = items.length;
  const limit = filter.limit && filter.limit > 0 ? filter.limit : 50;
  return { items: items.slice(0, limit), total };
}

/** Trends matching a user-defined category's keywords. */
export function matchesCustomCategory(trend: Trend, keywords: string[]): boolean {
  if (keywords.length === 0) return false;
  const haystack = `${trend.query} ${trend.news.map((item) => item.title).join(" ")}`.toLowerCase();
  return keywords.some((keyword) => keyword && haystack.includes(keyword.toLowerCase()));
}
