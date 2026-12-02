import { ALL_CATEGORIES, getCategory } from "@/lib/categories";
import { collectionGeos, countryFlag, countryName, DEFAULT_GEO } from "@/lib/countries";
import { getStore } from "@/lib/store";
import { utcDateKey } from "@/lib/store/dates";
import { buildGlobalTrends, type GlobalTrendData } from "@/lib/global-trends";
import { computeProjections, type ProjectionResult } from "@/lib/prediction";
import { buildActivitySeries, categoryDistribution, isHotStatus, type ActivityPoint } from "@/lib/trend-analysis";
import type {
  CollectionRun,
  CollectionSnapshot,
  ContentIdea,
  DailyTop,
  GeoSummary,
  SavedTrend,
  Trend,
  TrendStatus,
} from "@/lib/types";
import { isoDaysAgo, normalizeQuery, startOfDay } from "@/lib/utils";

export interface KpiSet {
  totalKeywords: number;
  rising: number;
  newToday: number;
  aiOpportunities: number;
  ideasToday: number;
}

export interface DashboardData {
  geo: string;
  days: number;
  since: string;
  trends: Trend[];
  total: number;
  kpis: KpiSet;
  activity: ActivityPoint[];
  interest: { label: string; interest: number }[];
  categories: { category: string; label: string; count: number; color: string }[];
  countries: { geo: string; name: string; flag: string; count: number }[];
  latestSnapshot: CollectionSnapshot | null;
  lastRun: CollectionRun | null;
  ideaTitleCounts: Record<string, number>;
  ideasToday: ContentIdea[];
  savedTrendIds: string[];
  dailyTop: DailyTop | null;
  projections: ProjectionResult;
  hasData: boolean;
}

function dayStartIso(): string {
  return startOfDay(new Date()).toISOString();
}

export async function getDashboardData(options: {
  userId: string;
  geo?: string;
  days?: number;
}): Promise<DashboardData> {
  const geo = options.geo ?? DEFAULT_GEO;
  const days = Math.min(Math.max(options.days ?? 7, 1), 30);
  const since = isoDaysAgo(days);
  const store = getStore();

  const today = utcDateKey();
  const [page, metrics, ideasToday, summaries, latestSnapshot, runs, saved, dailyTop, dailyHistory] =
    await Promise.all([
      store.listTrends({ geo, since, sort: "rank", limit: 200 }),
      store.listMetrics(geo, days),
      store.listContentIdeas({ date: today, geo, limit: 40 }),
      store.listGeoSummaries(),
      store.latestSnapshot(geo),
      store.listRuns(1),
      store.listSaved(options.userId),
      store.getDailyTop(geo, today),
      store.listDailyTops(geo, 7),
    ]);

  const trends = page.items;
  const todayStart = new Date(dayStartIso()).getTime();

  const kpis: KpiSet = {
    totalKeywords: page.total,
    rising: trends.filter((trend) => isHotStatus(trend.status)).length,
    newToday: trends.filter((trend) => new Date(trend.firstDetectedAt).getTime() >= todayStart).length,
    aiOpportunities: ideasToday.length,
    ideasToday: ideasToday.length,
  };

  const ideaTitleCounts: Record<string, number> = {};
  for (const idea of ideasToday) {
    if (!idea.trendId) continue;
    ideaTitleCounts[idea.trendId] = idea.titles.length;
  }

  const categoryCounts = categoryDistribution(trends);
  const categories = categoryCounts.map((entry) => {
    const meta = getCategory(entry.category);
    return { category: entry.category, label: meta.label, count: entry.count, color: meta.color };
  });
  // Include configured categories with zero results so the chart legend is stable.
  for (const category of ALL_CATEGORIES) {
    if (!categories.some((entry) => entry.category === category.id)) {
      categories.push({ category: category.id, label: category.label, count: 0, color: category.color });
    }
  }

  const countryMap = new Map<string, GeoSummary>();
  for (const summary of summaries) countryMap.set(summary.geo, summary);
  if (latestSnapshot && !countryMap.has(latestSnapshot.geo)) {
    countryMap.set(latestSnapshot.geo, {
      geo: latestSnapshot.geo,
      country: latestSnapshot.country,
      itemCount: latestSnapshot.itemCount,
      collectedAt: latestSnapshot.collectedAt,
      sourceUpdatedAt: latestSnapshot.sourceUpdatedAt,
      topQueries: latestSnapshot.items.slice(0, 3).map((item) => item.query),
      avgRankIndex: 0,
    });
  }
  for (const configured of collectionGeos()) {
    if (!countryMap.has(configured)) {
      countryMap.set(configured, {
        geo: configured,
        country: countryName(configured),
        itemCount: 0,
        collectedAt: "",
        sourceUpdatedAt: null,
        topQueries: [],
        avgRankIndex: 0,
      });
    }
  }

  const countries = [...countryMap.values()]
    .map((summary) => ({
      geo: summary.geo,
      name: countryName(summary.geo),
      flag: countryFlag(summary.geo),
      count: summary.itemCount,
    }))
    .sort((a, b) => b.count - a.count);

  const activity = buildActivitySeries(
    metrics.map((metric) => ({
      date: metric.date,
      total: metric.totalToday,
      rising: metric.hours.reduce((max, hour) => Math.max(max, hour.rising), 0),
      avgRankIndex:
        metric.hours.length > 0
          ? metric.hours.reduce((sum, hour) => sum + hour.avgRankIndex, 0) / metric.hours.length
          : 0,
    })),
  );

  const latestMetrics = metrics[metrics.length - 1];
  const interest =
    latestMetrics && latestMetrics.hours.length > 0
      ? latestMetrics.hours.map((hour) => ({
          label: `${String(hour.hour).padStart(2, "0")}:00`,
          interest: Math.round(hour.avgRankIndex),
        }))
      : activity.map((point) => ({ label: point.label, interest: point.avgInterest }));

  return {
    geo,
    days,
    since,
    trends,
    total: page.total,
    kpis,
    activity,
    interest,
    categories,
    countries,
    latestSnapshot,
    lastRun: runs[0] ?? null,
    ideaTitleCounts,
    ideasToday,
    savedTrendIds: saved.map((item) => item.trendId),
    dailyTop,
    projections: computeProjections(dailyHistory, dailyTop),
    hasData: trends.length > 0,
  };
}

export interface GlobalYouTubeTitle {
  text: string;
  model: string;
  /** Where the stored generation came from. */
  source: "ideas" | "titles";
  qualityScore: number | null;
  keywords: string[];
  createdAt: string;
}

export interface GlobalOverviewData extends GlobalTrendData {
  savedTrendIds: string[];
  /** Stored YouTube titles keyed by normalized keyword. */
  youtubeTitles: Record<string, GlobalYouTubeTitle>;
  lastRun: CollectionRun | null;
}

/**
 * Worldwide view: combines every country feed collected in the last day. The
 * Google Trends RSS feed is per country, so a global list is an aggregate of
 * stored feeds, ranked by how widely each keyword trended.
 */
export async function getGlobalOverviewData(options: {
  userId: string;
  category?: string;
  search?: string;
}): Promise<GlobalOverviewData> {
  const store = getStore();
  const since = isoDaysAgo(1);
  const summaries = await store.listGeoSummaries();
  const recentCutoff = Date.now() - 36 * 60 * 60 * 1000;

  const geos = new Set<string>();
  for (const summary of summaries) {
    if (!summary.collectedAt) continue;
    if (new Date(summary.collectedAt).getTime() >= recentCutoff) geos.add(summary.geo);
  }
  // Before the first worldwide run, fall back to the configured feed list.
  if (geos.size === 0) for (const geo of collectionGeos()) geos.add(geo);

  const [perGeo, saved, runs, ideaList, titleSets] = await Promise.all([
    Promise.all(
      [...geos].map(async (geo) => ({
        geo,
        trends: (await store.listTrends({ geo, since, limit: 200 })).items,
      })),
    ),
    store.listSaved(options.userId),
    store.listRuns(1),
    store.listContentIdeas({ limit: 80 }),
    store.listTitleSets(options.userId, 40),
  ]);

  // Generated YouTube titles are joined by keyword so the global table can show
  // what already exists instead of generating the same keyword twice.
  const youtubeTitles: Record<string, GlobalYouTubeTitle> = {};

  for (const set of titleSets) {
    if (set.contentType !== "youtube") continue;
    const best = [...set.titles].sort((a, b) => b.qualityScore - a.qualityScore)[0];
    if (!best?.text) continue;
    const key = normalizeQuery(set.keyword);
    const current = youtubeTitles[key];
    if (current && new Date(current.createdAt).getTime() >= new Date(set.createdAt).getTime()) continue;
    youtubeTitles[key] = {
      text: best.text,
      model: set.model,
      source: "titles",
      qualityScore: best.qualityScore,
      keywords: [],
      createdAt: set.createdAt,
    };
  }

  for (const idea of ideaList) {
    const title = [...idea.titles]
      .filter((entry) => entry.contentType === "youtube" && entry.text)
      .sort((a, b) => b.qualityScore - a.qualityScore)[0];
    if (!title) continue;
    const key = normalizeQuery(idea.keyword);
    if (youtubeTitles[key]) continue;
    youtubeTitles[key] = {
      text: title.text,
      model: idea.model,
      source: "ideas",
      qualityScore: title.qualityScore,
      keywords: idea.keywords ?? [],
      createdAt: idea.createdAt,
    };
  }

  return {
    ...buildGlobalTrends({ perGeo, category: options.category, search: options.search }),
    savedTrendIds: saved.map((item) => item.trendId),
    youtubeTitles,
    lastRun: runs[0] ?? null,
  };
}

export interface ExploreFilters {
  geo: string;
  category?: string;
  status?: TrendStatus | "hot";
  search?: string;
  days?: number;
  sort?: "rank" | "recent" | "growth" | "traffic";
  limit?: number;
}

export interface ExploreData {
  trends: Trend[];
  total: number;
  latestSnapshot: CollectionSnapshot | null;
  savedTrendIds: string[];
}

export async function getExploreData(userId: string, filters: ExploreFilters): Promise<ExploreData> {
  const store = getStore();
  const since = filters.days ? isoDaysAgo(filters.days) : undefined;
  const [page, latestSnapshot, saved] = await Promise.all([
    store.listTrends({
      geo: filters.geo,
      category: filters.category,
      status: filters.status,
      search: filters.search,
      since,
      sort: filters.sort ?? "rank",
      limit: filters.limit ?? 60,
    }),
    store.latestSnapshot(filters.geo),
    store.listSaved(userId),
  ]);

  return {
    trends: page.items,
    total: page.total,
    latestSnapshot,
    savedTrendIds: saved.map((item) => item.trendId),
  };
}

export interface TrendDetailData {
  trend: Trend;
  saved: boolean;
  insight: Awaited<ReturnType<ReturnType<typeof getStore>["getInsightForTrend"]>>;
  titles: Awaited<ReturnType<ReturnType<typeof getStore>["listTitleSets"]>>;
}

export async function getTrendPageData(userId: string, trendId: string) {
  const store = getStore();
  const trend = await store.getTrend(trendId);
  if (!trend) return null;

  const [saved, insight, titleSets, ideas] = await Promise.all([
    store.listSaved(userId),
    store.getInsightForTrend(userId, trendId),
    store.listTitleSets(userId, 20),
    store.listContentIdeas({ geo: trend.geo, limit: 60 }),
  ]);

  return {
    trend,
    saved: saved.some((item) => item.trendId === trendId),
    insight,
    titleSets: titleSets.filter((set) => set.trendId === trendId),
    contentIdea: ideas.find((idea) => idea.trendId === trendId) ?? null,
  };
}

export interface HistoryRow {
  trend: Trend;
  points: { at: string; rank: number; approxTraffic: number | null }[];
}

export interface HistoryData {
  trends: Trend[];
  snapshotCount: number;
  firstCollectedAt: string | null;
  lastCollectedAt: string | null;
  days: number;
  geo: string;
  runs: CollectionRun[];
}

export async function getHistoryData(options: {
  geo: string;
  days: number;
}): Promise<HistoryData> {
  const store = getStore();
  const since = isoDaysAgo(options.days);
  const [page, snapshots, runs] = await Promise.all([
    store.listTrends({ geo: options.geo, since, sort: "recent", limit: 100 }),
    store.listSnapshots({ geo: options.geo, sinceIso: since, limit: 200 }),
    store.listRuns(20),
  ]);

  return {
    trends: page.items,
    snapshotCount: snapshots.length,
    firstCollectedAt: snapshots.length > 0 ? snapshots[snapshots.length - 1].collectedAt : null,
    lastCollectedAt: snapshots.length > 0 ? snapshots[0].collectedAt : null,
    days: options.days,
    geo: options.geo,
    runs: runs.filter((run) => run.geo === options.geo),
  };
}

export interface SavedData {
  items: (SavedTrend & { trendStatus: TrendStatus | null })[];
}

export async function getSavedData(userId: string): Promise<SavedData> {
  const store = getStore();
  const items = await store.listSaved(userId);
  const trends = await Promise.all(items.map((item) => store.getTrend(item.trendId)));
  return {
    items: items.map((item, index) => ({
      ...item,
      trendStatus: trends[index]?.status ?? null,
    })),
  };
}

export async function getReportsData(options: { geo: string; days: number }) {
  const store = getStore();
  const since = isoDaysIso(options.days);
  const [page, ideas, summaries, runs] = await Promise.all([
    store.listTrends({ geo: options.geo, since, sort: "rank", limit: 300 }),
    store.listContentIdeas({ geo: options.geo, limit: 100 }),
    store.listGeoSummaries(),
    store.listRuns(10),
  ]);

  const trends = page.items;
  const categories = categoryDistribution(trends).map((entry) => ({
    ...entry,
    label: getCategory(entry.category).label,
  }));
  const top = trends.filter((trend) => trend.approxTraffic !== null).sort((a, b) => (b.approxTraffic ?? 0) - (a.approxTraffic ?? 0)).slice(0, 10);

  return {
    geo: options.geo,
    days: options.days,
    trends,
    total: page.total,
    categories,
    top,
    ideas,
    summaries,
    runs,
    generatedAt: new Date().toISOString(),
  };
}

function isoDaysIso(days: number): string {
  return isoDaysAgo(days);
}
