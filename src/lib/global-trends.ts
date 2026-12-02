import { ALL_CATEGORIES } from "@/lib/categories";
import { countryFlag, countryName } from "@/lib/countries";
import type { Trend, TrendStatus } from "@/lib/types";
import { normalizeQuery } from "@/lib/utils";

/**
 * Google Trends publishes its Trending Now feed per country, not as one global
 * feed. The worldwide view therefore combines every stored country feed and
 * ranks keywords by how many country feeds carried them, then by their best
 * position, then by the source's traffic label. It is TrendRadar's own combined
 * ranking, never a Google global rank.
 */
export const GLOBAL_TOP_LIMIT = 100;

const STATUS_ORDER: TrendStatus[] = [
  "accelerating",
  "rising",
  "emerging",
  "peaking",
  "stable",
  "declining",
  "insufficient_data",
];

export interface GlobalSource {
  geo: string;
  name: string;
  flag: string;
  rank: number;
  trendId: string;
  status: TrendStatus;
  approxTrafficLabel: string | null;
}

export interface GlobalTrendItem {
  query: string;
  normalizedQuery: string;
  category: string;
  /** Position in the current view (all categories, or the filtered set). */
  rank: number;
  /** Best position the keyword reached in any single country feed. */
  bestRank: number;
  countryCount: number;
  sources: GlobalSource[];
  /** Trend document used for detail links and saving (best-ranked country). */
  trendId: string;
  geo: string;
  approxTraffic: number | null;
  approxTrafficLabel: string | null;
  observations: number;
  lastDetectedAt: string;
  status: TrendStatus;
}

export interface GlobalCategoryCount {
  category: string;
  label: string;
  color: string;
  count: number;
}

export interface GlobalTrendData {
  /** Combined ranking across every stored country feed. */
  top: GlobalTrendItem[];
  /** Filtered view (category + search), capped at GLOBAL_TOP_LIMIT. */
  items: GlobalTrendItem[];
  categories: GlobalCategoryCount[];
  totalKeywords: number;
  rising: number;
  contributing: { geo: string; name: string; flag: string; count: number }[];
  lastUpdated: string | null;
  hasData: boolean;
}

interface MergedEntry {
  query: string;
  normalizedQuery: string;
  sources: GlobalSource[];
  categoryVotes: Map<string, number>;
  bestRank: number;
  bestCategory: string;
  observations: number;
  approxTraffic: number | null;
  approxTrafficLabel: string | null;
  lastDetectedAt: string;
}

function dominantCategory(entry: MergedEntry): string {
  const ranked = [...entry.categoryVotes.entries()].sort((a, b) => b[1] - a[1]);
  const topCount = ranked[0]?.[1] ?? 0;
  const tied = ranked.filter(([, count]) => count === topCount).map(([id]) => id);
  if (tied.includes(entry.bestCategory)) return entry.bestCategory;
  return tied[0] ?? entry.bestCategory;
}

function combinedStatus(sources: GlobalSource[]): TrendStatus {
  for (const status of STATUS_ORDER) {
    if (sources.some((source) => source.status === status)) return status;
  }
  return "insufficient_data";
}

export function buildGlobalTrends(options: {
  perGeo: { geo: string; trends: Trend[] }[];
  category?: string;
  search?: string;
}): GlobalTrendData {
  const merged = new Map<string, MergedEntry>();

  for (const { geo, trends } of options.perGeo) {
    for (const trend of trends) {
      const key = trend.normalizedQuery || normalizeQuery(trend.query);
      if (!key) continue;

      const source: GlobalSource = {
        geo,
        name: countryName(geo),
        flag: countryFlag(geo),
        rank: trend.rank,
        trendId: trend.id,
        status: trend.status,
        approxTrafficLabel: trend.approxTrafficLabel,
      };

      const entry = merged.get(key);
      if (!entry) {
        merged.set(key, {
          query: trend.query,
          normalizedQuery: key,
          sources: [source],
          categoryVotes: new Map([[trend.category, 1]]),
          bestRank: trend.rank,
          bestCategory: trend.category,
          observations: trend.observations,
          approxTraffic: trend.approxTraffic,
          approxTrafficLabel: trend.approxTrafficLabel,
          lastDetectedAt: trend.lastDetectedAt,
        });
        continue;
      }

      entry.sources.push(source);
      entry.categoryVotes.set(trend.category, (entry.categoryVotes.get(trend.category) ?? 0) + 1);
      if (trend.rank < entry.bestRank) {
        entry.bestRank = trend.rank;
        entry.bestCategory = trend.category;
      }
      if ((trend.approxTraffic ?? -1) > (entry.approxTraffic ?? -1)) {
        entry.approxTraffic = trend.approxTraffic;
        entry.approxTrafficLabel = trend.approxTrafficLabel;
      }
      entry.observations = Math.max(entry.observations, trend.observations);
      if (trend.lastDetectedAt > entry.lastDetectedAt) entry.lastDetectedAt = trend.lastDetectedAt;
    }
  }

  const combined: Omit<GlobalTrendItem, "rank">[] = [...merged.values()].map((entry) => {
    const sources = [...entry.sources].sort((a, b) => a.rank - b.rank || a.geo.localeCompare(b.geo));
    const best = sources[0];
    return {
      query: entry.query,
      normalizedQuery: entry.normalizedQuery,
      category: dominantCategory(entry),
      bestRank: entry.bestRank,
      countryCount: sources.length,
      sources,
      trendId: best.trendId,
      geo: best.geo,
      approxTraffic: entry.approxTraffic,
      approxTrafficLabel: entry.approxTrafficLabel,
      observations: entry.observations,
      lastDetectedAt: entry.lastDetectedAt,
      status: combinedStatus(sources),
    };
  });

  combined.sort(
    (a, b) =>
      b.countryCount - a.countryCount ||
      a.bestRank - b.bestRank ||
      (b.approxTraffic ?? -1) - (a.approxTraffic ?? -1) ||
      a.query.localeCompare(b.query),
  );

  const ranked: GlobalTrendItem[] = combined.map((item, index) => ({ ...item, rank: index + 1 }));
  const top = ranked.slice(0, GLOBAL_TOP_LIMIT);

  const category = options.category && options.category !== "all" ? options.category : null;
  const needle = options.search?.trim() ? normalizeQuery(options.search) : null;
  const filtered = ranked
    .filter((item) => (category ? item.category === category : true))
    .filter((item) => (needle ? item.normalizedQuery.includes(needle) : true))
    .slice(0, GLOBAL_TOP_LIMIT)
    .map((item, index) => ({ ...item, rank: index + 1 }));

  const categories: GlobalCategoryCount[] = ALL_CATEGORIES.map((meta) => ({
    category: meta.id,
    label: meta.label,
    color: meta.color,
    count: ranked.filter((item) => item.category === meta.id).length,
  }));

  const contributing = options.perGeo
    .filter((entry) => entry.trends.length > 0)
    .map((entry) => ({
      geo: entry.geo,
      name: countryName(entry.geo),
      flag: countryFlag(entry.geo),
      count: entry.trends.length,
    }))
    .sort((a, b) => b.count - a.count);

  return {
    top,
    items: filtered,
    categories,
    totalKeywords: ranked.length,
    rising: ranked.filter((item) => item.status === "rising" || item.status === "accelerating" || item.status === "emerging").length,
    contributing,
    lastUpdated: ranked.reduce<string | null>(
      (latest, item) => (latest === null || item.lastDetectedAt > latest ? item.lastDetectedAt : latest),
      null,
    ),
    hasData: ranked.length > 0,
  };
}
