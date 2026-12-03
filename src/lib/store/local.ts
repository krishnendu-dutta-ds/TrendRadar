import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";

import { filterAndSortTrends } from "./query";
import { dateKeyDaysAgo, lastNDateKeys, utcDateKey } from "./dates";
import { defaultSettings } from "@/lib/settings";
import type { SnapshotQuery, Store, IdeaQuery } from "./types";
import type {
  AlertRule,
  AiInsight,
  CollectionRun,
  CollectionSnapshot,
  ContentIdea,
  CustomCategory,
  DailyMetrics,
  DailyTop,
  GeoSummary,
  Notification,
  Paginated,
  SavedTitle,
  SavedTrend,
  TitleSet,
  Trend,
  TrendFilter,
  UserSettings,
} from "@/lib/types";

interface LocalDb {
  trends: Record<string, Trend>;
  snapshots: CollectionSnapshot[];
  runs: CollectionRun[];
  geoSummaries: Record<string, GeoSummary>;
  metrics: Record<string, DailyMetrics>;
  dailyTop: Record<string, DailyTop>;
  saved: Record<string, SavedTrend>;
  titleSets: TitleSet[];
  savedTitles: Record<string, SavedTitle>;
  insights: AiInsight[];
  ideas: Record<string, ContentIdea>;
  alerts: Record<string, AlertRule>;
  notifications: Notification[];
  settings: Record<string, UserSettings>;
  usage: Record<string, number>;
  aiModels: Record<string, string>;
  customCategories: Record<string, CustomCategory>;
}

const MAX_SNAPSHOTS = 800;
const MAX_RUNS = 300;
const MAX_NOTIFICATIONS = 300;

function emptyDb(): LocalDb {
  return {
    trends: {},
    snapshots: [],
    runs: [],
    geoSummaries: {},
    metrics: {},
    dailyTop: {},
    saved: {},
    titleSets: [],
    savedTitles: {},
    insights: [],
    ideas: {},
    alerts: {},
    notifications: [],
    settings: {},
    usage: {},
    aiModels: {},
    customCategories: {},
  };
}

function dataDir(): string {
  if (process.env.TRENDRADAR_DATA_DIR) return process.env.TRENDRADAR_DATA_DIR;
  // Serverless platforms only allow writes to the temp directory. Demo data is
  // ephemeral there by design; Firestore is the supported production store.
  if (process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME) {
    return path.join(os.tmpdir(), "trendradar");
  }
  return path.join(process.cwd(), ".data");
}

function dataFile(): string {
  return path.join(dataDir(), "trendradar.json");
}

export function localStorePath(): string {
  return dataFile();
}

/**
 * File-backed store for local development and demo mode.
 * Writes are serialized through a promise chain and the file is replaced
 * atomically so concurrent route handlers cannot corrupt it.
 */
export class LocalStore implements Store {
  readonly kind = "local" as const;

  private db: LocalDb | null = null;
  private loading: Promise<LocalDb> | null = null;
  private queue: Promise<unknown> = Promise.resolve();

  private async load(): Promise<LocalDb> {
    if (this.db) return this.db;
    if (this.loading) return this.loading;

    this.loading = (async () => {
      try {
        const raw = await fs.readFile(dataFile(), "utf8");
        const parsed = JSON.parse(raw) as Partial<LocalDb>;
        this.db = { ...emptyDb(), ...parsed };
      } catch {
        this.db = emptyDb();
      }
      return this.db;
    })();

    return this.loading;
  }

  private async mutate<T>(fn: (db: LocalDb) => T | Promise<T>): Promise<T> {
    const run = this.queue.then(async () => {
      const db = await this.load();
      const result = await fn(db);
      await this.persist(db);
      return result;
    });
    // Keep the chain alive even if a mutation rejects.
    this.queue = run.catch(() => undefined);
    return run;
  }

  private async persist(db: LocalDb): Promise<void> {
    const dir = dataDir();
    await fs.mkdir(dir, { recursive: true });
    const target = dataFile();
    const temp = `${target}.${process.pid}.tmp`;
    await fs.writeFile(temp, JSON.stringify(db), "utf8");
    await fs.rename(temp, target);
  }

  async listTrends(filter: TrendFilter): Promise<Paginated<Trend>> {
    const db = await this.load();
    return filterAndSortTrends(Object.values(db.trends), filter);
  }

  async getTrend(id: string): Promise<Trend | null> {
    const db = await this.load();
    return db.trends[id] ?? null;
  }

  async saveTrend(trend: Trend): Promise<void> {
    await this.mutate((db) => {
      db.trends[trend.id] = trend;
    });
  }

  async saveSnapshot(snapshot: CollectionSnapshot): Promise<void> {
    await this.mutate((db) => {
      db.snapshots = [snapshot, ...db.snapshots.filter((item) => item.id !== snapshot.id)];
      if (db.snapshots.length > MAX_SNAPSHOTS) db.snapshots.length = MAX_SNAPSHOTS;
    });
  }

  async listSnapshots(query: SnapshotQuery): Promise<CollectionSnapshot[]> {
    const db = await this.load();
    const since = query.sinceIso ? new Date(query.sinceIso).getTime() : null;
    return db.snapshots
      .filter((snapshot) => (query.geo ? snapshot.geo === query.geo : true))
      .filter((snapshot) =>
        since === null ? true : new Date(snapshot.collectedAt).getTime() >= since,
      )
      .sort((a, b) => new Date(b.collectedAt).getTime() - new Date(a.collectedAt).getTime())
      .slice(0, query.limit ?? 100);
  }

  async latestSnapshot(geo: string): Promise<CollectionSnapshot | null> {
    const list = await this.listSnapshots({ geo, limit: 1 });
    return list[0] ?? null;
  }

  async pruneHistoricalData(beforeIso: string): Promise<void> {
    const cutoff = new Date(beforeIso).getTime();
    const beforeDate = beforeIso.slice(0, 10);
    await this.mutate((db) => {
      for (const [id, trend] of Object.entries(db.trends)) {
        if (new Date(trend.lastDetectedAt).getTime() < cutoff) {
          delete db.trends[id];
          continue;
        }

        const snapshots = trend.snapshots.filter((point) => new Date(point.at).getTime() >= cutoff);
        const firstDetectedAt = snapshots[0]?.at ?? trend.lastDetectedAt;
        db.trends[id] = {
          ...trend,
          snapshots,
          observations: snapshots.length,
          firstDetectedAt,
          createdAt: new Date(trend.createdAt).getTime() >= cutoff ? trend.createdAt : firstDetectedAt,
        };
      }

      db.snapshots = db.snapshots.filter((snapshot) => new Date(snapshot.collectedAt).getTime() >= cutoff);
      db.runs = db.runs.filter((run) => new Date(run.finishedAt).getTime() >= cutoff);
      for (const [id, metric] of Object.entries(db.metrics)) {
        if (metric.date < beforeDate) delete db.metrics[id];
      }
      for (const [id, top] of Object.entries(db.dailyTop)) {
        if (top.date < beforeDate) delete db.dailyTop[id];
      }
      for (const [id, idea] of Object.entries(db.ideas)) {
        if (idea.date < beforeDate) delete db.ideas[id];
      }
    });
  }

  async saveRun(run: CollectionRun): Promise<void> {
    await this.mutate((db) => {
      db.runs = [run, ...db.runs.filter((item) => item.id !== run.id)];
      if (db.runs.length > MAX_RUNS) db.runs.length = MAX_RUNS;
    });
  }

  async listRuns(limit: number): Promise<CollectionRun[]> {
    const db = await this.load();
    return db.runs.slice(0, limit);
  }

  async saveGeoSummary(summary: GeoSummary): Promise<void> {
    await this.mutate((db) => {
      db.geoSummaries[summary.geo] = summary;
    });
  }

  async listGeoSummaries(): Promise<GeoSummary[]> {
    const db = await this.load();
    return Object.values(db.geoSummaries).sort((a, b) => b.itemCount - a.itemCount);
  }

  async saveMetrics(metrics: DailyMetrics): Promise<void> {
    await this.mutate((db) => {
      db.metrics[metrics.id] = metrics;
    });
  }

  async listMetrics(geo: string, days: number): Promise<DailyMetrics[]> {
    const db = await this.load();
    const keys = new Set(lastNDateKeys(days));
    return Object.values(db.metrics)
      .filter((metrics) => metrics.geo === geo && keys.has(metrics.date))
      .sort((a, b) => a.date.localeCompare(b.date));
  }

  async latestMetrics(geo: string): Promise<DailyMetrics | null> {
    const db = await this.load();
    const today = utcDateKey();
    return db.metrics[`${geo}_${today}`] ?? null;
  }

  async getDailyTop(geo: string, date: string): Promise<DailyTop | null> {
    const db = await this.load();
    return db.dailyTop[`${geo}_${date}`] ?? null;
  }

  async saveDailyTop(top: DailyTop): Promise<void> {
    await this.mutate((db) => {
      db.dailyTop[top.id] = top;
    });
  }

  async listDailyTops(geo: string, days: number): Promise<DailyTop[]> {
    const db = await this.load();
    const keys = new Set(lastNDateKeys(days));
    return Object.values(db.dailyTop)
      .filter((top) => top.geo === geo && keys.has(top.date))
      .sort((a, b) => a.date.localeCompare(b.date));
  }

  async listSaved(userId: string): Promise<SavedTrend[]> {
    const db = await this.load();
    return Object.values(db.saved)
      .filter((item) => item.userId === userId)
      .sort((a, b) => new Date(b.savedAt).getTime() - new Date(a.savedAt).getTime());
  }

  async saveSaved(item: SavedTrend): Promise<void> {
    await this.mutate((db) => {
      db.saved[`${item.userId}_${item.trendId}`] = item;
    });
  }

  async deleteSaved(userId: string, trendId: string): Promise<void> {
    await this.mutate((db) => {
      delete db.saved[`${userId}_${trendId}`];
    });
  }

  async saveTitleSet(set: TitleSet): Promise<void> {
    await this.mutate((db) => {
      db.titleSets = [set, ...db.titleSets.filter((item) => item.id !== set.id)].slice(0, 500);
    });
  }

  async listTitleSets(userId: string, limit: number): Promise<TitleSet[]> {
    const db = await this.load();
    return db.titleSets
      .filter((item) => item.userId === userId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, limit);
  }

  async deleteTitleSet(userId: string, id: string): Promise<boolean> {
    let deleted = false;
    await this.mutate((db) => {
      const set = db.titleSets.find((item) => item.id === id && item.userId === userId);
      if (!set) return;
      db.titleSets = db.titleSets.filter((item) => item.id !== id);
      deleted = true;
    });
    return deleted;
  }

  async listSavedTitles(userId: string): Promise<SavedTitle[]> {
    const db = await this.load();
    return Object.values(db.savedTitles)
      .filter((item) => item.userId === userId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  async saveSavedTitle(item: SavedTitle): Promise<void> {
    await this.mutate((db) => {
      db.savedTitles[item.id] = item;
    });
  }

  async deleteSavedTitle(userId: string, id: string): Promise<void> {
    await this.mutate((db) => {
      if (db.savedTitles[id]?.userId === userId) delete db.savedTitles[id];
    });
  }

  async saveInsight(insight: AiInsight): Promise<void> {
    await this.mutate((db) => {
      db.insights = [insight, ...db.insights.filter((item) => item.id !== insight.id)].slice(0, 500);
    });
  }

  async listInsights(userId: string, limit: number): Promise<AiInsight[]> {
    const db = await this.load();
    return db.insights
      .filter((item) => item.userId === userId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, limit);
  }

  async getInsightForTrend(userId: string, trendId: string): Promise<AiInsight | null> {
    const db = await this.load();
    return (
      db.insights.find((item) => item.userId === userId && item.trendId === trendId) ?? null
    );
  }

  async saveContentIdeas(items: ContentIdea[]): Promise<void> {
    await this.mutate((db) => {
      for (const idea of items) db.ideas[`${idea.date}_${idea.trendId}`] = idea;
    });
  }

  async listContentIdeas(query: IdeaQuery): Promise<ContentIdea[]> {
    const db = await this.load();
    return Object.values(db.ideas)
      .filter((idea) => (query.date ? idea.date === query.date : true))
      .filter((idea) => (query.geo ? idea.geo === query.geo : true))
      .sort((a, b) => a.rank - b.rank)
      .slice(0, query.limit ?? 60);
  }

  async listAlerts(userId: string): Promise<AlertRule[]> {
    const db = await this.load();
    return Object.values(db.alerts)
      .filter((alert) => alert.userId === userId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  async listAllAlerts(): Promise<AlertRule[]> {
    const db = await this.load();
    return Object.values(db.alerts).filter((alert) => alert.active);
  }

  async saveAlert(alert: AlertRule): Promise<void> {
    await this.mutate((db) => {
      db.alerts[alert.id] = alert;
    });
  }

  async deleteAlert(userId: string, id: string): Promise<void> {
    await this.mutate((db) => {
      if (db.alerts[id]?.userId === userId) delete db.alerts[id];
    });
  }

  async listCustomCategories(userId: string): Promise<CustomCategory[]> {
    const db = await this.load();
    return Object.values(db.customCategories).filter((category) => category.userId === userId);
  }

  async saveCustomCategory(category: CustomCategory): Promise<void> {
    await this.mutate((db) => {
      db.customCategories[category.id] = category;
    });
  }

  async deleteCustomCategory(userId: string, id: string): Promise<void> {
    await this.mutate((db) => {
      if (db.customCategories[id]?.userId === userId) delete db.customCategories[id];
    });
  }

  async addNotification(notification: Notification): Promise<void> {
    await this.mutate((db) => {
      db.notifications = [notification, ...db.notifications].slice(0, MAX_NOTIFICATIONS);
    });
  }

  async listNotifications(userId: string, limit: number): Promise<Notification[]> {
    const db = await this.load();
    return db.notifications
      .filter((item) => item.userId === userId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, limit);
  }

  async markNotificationsRead(userId: string): Promise<void> {
    await this.mutate((db) => {
      db.notifications = db.notifications.map((item) =>
        item.userId === userId ? { ...item, read: true } : item,
      );
    });
  }

  async getSettings(userId: string): Promise<UserSettings> {
    const db = await this.load();
    return { ...defaultSettings(userId), ...db.settings[userId] };
  }

  async saveSettings(settings: UserSettings): Promise<void> {
    await this.mutate((db) => {
      db.settings[settings.userId] = settings;
    });
  }

  async getUsage(userId: string, date: string): Promise<number> {
    const db = await this.load();
    return db.usage[`${userId}_${date}`] ?? 0;
  }

  async incrementUsage(userId: string, date: string): Promise<number> {
    return this.mutate((db) => {
      const key = `${userId}_${date}`;
      db.usage[key] = (db.usage[key] ?? 0) + 1;
      return db.usage[key];
    });
  }

  async getAiModel(userId: string): Promise<string | null> {
    const db = await this.load();
    return db.aiModels[userId] ?? null;
  }

  async saveAiModel(userId: string, model: string): Promise<void> {
    await this.mutate((db) => {
      db.aiModels[userId] = model;
    });
  }

  async deleteAiModel(userId: string): Promise<void> {
    await this.mutate((db) => {
      delete db.aiModels[userId];
    });
  }

  async healthCheck(): Promise<{ ok: boolean; detail: string }> {
    try {
      await this.load();
      return { ok: true, detail: `Local file store (${dataFile()})` };
    } catch (error) {
      return { ok: false, detail: error instanceof Error ? error.message : "Unknown error" };
    }
  }
}

export function listMetricsDates(geo: string, days: number): string[] {
  return lastNDateKeys(days).map((date) => `${geo}_${date}`);
}

export function yesterdayKey(): string {
  return dateKeyDaysAgo(1);
}
