import { classifyQuery } from "@/lib/categories";
import { collectionGeos, countryName } from "@/lib/countries";
import { defaultProvider } from "@/lib/providers/registry";
import { ProviderError, type ProviderResult, type ProviderTrendItem } from "@/lib/providers/types";
import { getStore } from "@/lib/store";
import { dataRetentionCutoff, utcDateKey, utcHour } from "@/lib/store/dates";
import { classifyTrend, computeGrowth, isHotStatus, rankToIndex } from "@/lib/trend-analysis";
import type {
  CollectionRun,
  CollectionSnapshot,
  DailyMetrics,
  DailyTop,
  DailyTopItem,
  GeoSummary,
  Trend,
  TrendPoint,
} from "@/lib/types";
import { normalizeQuery, sanitizeDocId, trendDocId } from "@/lib/utils";

const MAX_ATTEMPTS = 3;
const DAILY_TOP_LIMIT = 20;

export interface CollectGeoResult {
  run: CollectionRun;
  trends: Trend[];
}

export interface CollectAllResult {
  runs: CollectionRun[];
  ok: boolean;
  trends: Trend[];
  errors: string[];
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchWithRetry(geo: string): Promise<{ result: ProviderResult; attempts: number }> {
  let lastError: unknown = null;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    try {
      const result = await defaultProvider.fetchTrending(geo);
      return { result, attempts: attempt };
    } catch (error) {
      lastError = error;
      const retryable = error instanceof ProviderError ? error.retryable : true;
      if (!retryable || attempt === MAX_ATTEMPTS) break;
      await delay(attempt === 1 ? 1200 : 3000);
    }
  }
  throw lastError instanceof Error ? lastError : new Error("Unknown provider failure");
}

function mergeNews(item: ProviderTrendItem) {
  return item.news
    .filter((news) => news.title && news.url)
    .slice(0, 3)
    .map((news) => ({
      title: news.title,
      url: news.url,
      source: news.source || "Google Trends",
      picture: news.picture,
    }));
}

function dedupeItems(items: ProviderTrendItem[]): ProviderTrendItem[] {
  const seen = new Map<string, ProviderTrendItem>();
  for (const item of items) {
    const key = normalizeQuery(item.query);
    if (!key) continue;
    const existing = seen.get(key);
    if (!existing || item.rank < existing.rank) seen.set(key, item);
  }
  return [...seen.values()].sort((a, b) => a.rank - b.rank).map((item, index) => ({
    ...item,
    rank: index + 1,
  }));
}

export async function collectGeo(geo: string): Promise<CollectGeoResult> {
  const store = getStore();
  const startedAt = new Date().toISOString();
  const startedMs = Date.now();

  let providerResult: ProviderResult;
  let attempts = 0;

  try {
    const fetched = await fetchWithRetry(geo);
    providerResult = fetched.result;
    attempts = fetched.attempts;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown provider error";
    const run: CollectionRun = {
      id: sanitizeDocId(`${defaultProvider.id}_${geo}_${startedAt}`),
      provider: defaultProvider.id,
      geo,
      startedAt,
      finishedAt: new Date().toISOString(),
      ok: false,
      collected: 0,
      inserted: 0,
      updated: 0,
      attempts: MAX_ATTEMPTS,
      error: message,
    };
    await store.saveRun(run);
    return { run, trends: [] };
  }

  const collectedAt = new Date().toISOString();
  const sourceUpdatedAt = providerResult.sourceUpdatedAt;
  const items = dedupeItems(providerResult.items);
  const total = items.length;

  const existing = await store.listTrends({ geo, limit: 600 });
  const existingById = new Map(existing.items.map((trend) => [trend.id, trend]));

  let inserted = 0;
  let updated = 0;
  const savedTrends: Trend[] = [];
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const retentionCutoff = dataRetentionCutoff().getTime();

  for (const item of items) {
    const id = trendDocId(geo, item.query);
    const previous = existingById.get(id);
    const rankIndex = rankToIndex(item.rank, total);
    const growthPct = computeGrowth(item.approxTraffic, previous?.approxTraffic ?? null);

    const point: TrendPoint = {
      at: collectedAt,
      rank: item.rank,
      approxTraffic: item.approxTraffic,
      rankIndex,
      growthPct,
    };

    const snapshots = [
      ...(previous?.snapshots ?? []).filter((entry) => new Date(entry.at).getTime() >= retentionCutoff),
      point,
    ];
    const firstDetectedAt = snapshots[0]?.at ?? collectedAt;
    const news = mergeNews(item);
    const category = classifyQuery(item.query, news.map((entry) => entry.title));
    const classification = classifyTrend({
      points: snapshots,
      firstDetectedAt,
      rank: item.rank,
    });

    const trend: Trend = {
      id,
      query: item.query,
      normalizedQuery: normalizeQuery(item.query),
      englishQuery: previous ? previous.englishQuery ?? null : null,
      geo,
      country: countryName(geo),
      category,
      provider: providerResult.provider,
      providerLabel: providerResult.providerLabel,
      status: classification.status,
      rank: item.rank,
      approxTraffic: item.approxTraffic,
      approxTrafficLabel: item.approxTrafficLabel,
      rankIndex,
      growthPct: classification.growthPct ?? growthPct,
      firstDetectedAt,
      lastDetectedAt: collectedAt,
      sourceUpdatedAt: item.sourceUpdatedAt ?? sourceUpdatedAt,
      observations: snapshots.length,
      news: news.length > 0 ? news : (previous?.news ?? []),
      relatedQueries: item.relatedQueries.length > 0 ? item.relatedQueries : (previous?.relatedQueries ?? []),
      picture: item.picture ?? previous?.picture ?? null,
      snapshots,
      createdAt:
        previous && new Date(previous.createdAt).getTime() >= retentionCutoff
          ? previous.createdAt
          : firstDetectedAt,
      updatedAt: collectedAt,
    };

    await store.saveTrend(trend);
    savedTrends.push(trend);
    if (previous) updated += 1;
    else inserted += 1;
  }

  const snapshot: CollectionSnapshot = {
    id: sanitizeDocId(`${geo}_${collectedAt}`),
    provider: providerResult.provider,
    providerLabel: providerResult.providerLabel,
    geo,
    country: countryName(geo),
    collectedAt,
    sourceUpdatedAt,
    itemCount: items.length,
    items: items.map((item) => ({
      query: item.query,
      rank: item.rank,
      approxTraffic: item.approxTraffic,
      approxTrafficLabel: item.approxTrafficLabel,
    })),
    durationMs: Date.now() - startedMs,
    warnings: providerResult.warnings,
  };
  await store.saveSnapshot(snapshot);

  const geoSummary: GeoSummary = {
    geo,
    country: countryName(geo),
    itemCount: items.length,
    collectedAt,
    sourceUpdatedAt,
    topQueries: items.slice(0, 3).map((item) => item.query),
    avgRankIndex: Math.round(
      savedTrends.reduce((sum, trend) => sum + trend.rankIndex, 0) / Math.max(savedTrends.length, 1),
    ),
  };
  await store.saveGeoSummary(geoSummary);

  const hotCount = savedTrends.filter((trend) => isHotStatus(trend.status)).length;
  const existingMetrics = await store.latestMetrics(geo);
  const date = utcDateKey(new Date(collectedAt));
  const hour = utcHour(new Date(collectedAt));
  const previousHours = existingMetrics && existingMetrics.date === date ? existingMetrics.hours : [];
  const hours = [
    ...previousHours.filter((bucket) => bucket.hour !== hour),
    {
      hour,
      total: savedTrends.length,
      rising: hotCount,
      avgRankIndex: geoSummary.avgRankIndex,
    },
  ].sort((a, b) => a.hour - b.hour);

  const detectedToday = [
    ...savedTrends,
    ...existing.items.filter((trend) => !savedTrends.some((saved) => saved.id === trend.id)),
  ].filter((trend) => new Date(trend.lastDetectedAt).getTime() >= todayStart.getTime()).length;

  const metrics: DailyMetrics = {
    id: `${geo}_${date}`,
    geo,
    date,
    hours,
    totalToday: detectedToday,
    updatedAt: collectedAt,
  };
  await store.saveMetrics(metrics);

  // Date-wise top searches: merge this hourly collection into today's document
  // so the day keeps the best rank each keyword reached.
  const previousTop = await store.getDailyTop(geo, date);
  const merged = new Map<string, DailyTopItem>();
  for (const item of previousTop?.items ?? []) merged.set(item.trendId, item);

  for (const trend of savedTrends) {
    const current = merged.get(trend.id);
    merged.set(trend.id, {
      query: trend.query,
      trendId: trend.id,
      category: trend.category,
      status: trend.status,
      bestRank: Math.min(current?.bestRank ?? trend.rank, trend.rank),
      lastRank: trend.rank,
      approxTraffic: trend.approxTraffic ?? current?.approxTraffic ?? null,
      approxTrafficLabel: trend.approxTrafficLabel ?? current?.approxTrafficLabel ?? null,
      observations: (current?.observations ?? 0) + 1,
      firstSeenAt: current?.firstSeenAt ?? collectedAt,
      lastSeenAt: collectedAt,
    });
  }

  const dailyTopItems = [...merged.values()]
    .sort((a, b) => a.bestRank - b.bestRank || a.lastRank - b.lastRank)
    .slice(0, DAILY_TOP_LIMIT);

  const dailyTop: DailyTop = {
    id: `${geo}_${date}`,
    geo,
    country: countryName(geo),
    date,
    hours: [...new Set([...(previousTop?.hours ?? []), hour])].sort((a, b) => a - b),
    itemCount: dailyTopItems.length,
    items: dailyTopItems,
    updatedAt: collectedAt,
  };
  await store.saveDailyTop(dailyTop);

  const run: CollectionRun = {
    id: sanitizeDocId(`${providerResult.provider}_${geo}_${collectedAt}`),
    provider: providerResult.provider,
    geo,
    startedAt,
    finishedAt: new Date().toISOString(),
    ok: true,
    collected: items.length,
    inserted,
    updated,
    attempts,
    error: providerResult.warnings.length > 0 ? providerResult.warnings.join(" | ") : null,
  };
  await store.saveRun(run);

  return { run, trends: savedTrends };
}

/** Feeds fetched in parallel; keeps a worldwide run inside a serverless timeout. */
const CONCURRENT_FEEDS = 3;

/**
 * Collects every configured country (the whole supported list by default, i.e.
 * the worldwide aggregate). Failures in one country never block the others;
 * each attempt is logged to collectionRuns with its error message.
 */
export async function collectAll(geos?: string[]): Promise<CollectAllResult> {
  const store = getStore();
  await store.pruneHistoricalData(dataRetentionCutoff().toISOString());
  const targets = geos && geos.length > 0 ? geos : collectionGeos();
  const runs: CollectionRun[] = [];
  const trends: Trend[] = [];
  const errors: string[] = [];

  for (let start = 0; start < targets.length; start += CONCURRENT_FEEDS) {
    const batch = targets.slice(start, start + CONCURRENT_FEEDS);
    const results = await Promise.all(batch.map((geo) => collectGeo(geo)));
    for (const result of results) {
      runs.push(result.run);
      trends.push(...result.trends);
      if (!result.run.ok && result.run.error) errors.push(`${result.run.geo}: ${result.run.error}`);
    }
  }

  return {
    runs,
    ok: runs.some((run) => run.ok),
    trends,
    errors,
  };
}
