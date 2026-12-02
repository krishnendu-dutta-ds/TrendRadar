import type {
  AlertRule,
  AiInsight,
  AppUser,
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

export interface SnapshotQuery {
  geo?: string;
  sinceIso?: string;
  limit?: number;
}

export interface IdeaQuery {
  date?: string;
  geo?: string;
  limit?: number;
}

/**
 * Storage contract shared by the Firestore repository (production) and the
 * local file repository (development / demo mode).
 */
export interface Store {
  readonly kind: "firestore" | "local";

  listTrends(filter: TrendFilter): Promise<Paginated<Trend>>;
  getTrend(id: string): Promise<Trend | null>;
  saveTrend(trend: Trend): Promise<void>;

  saveSnapshot(snapshot: CollectionSnapshot): Promise<void>;
  listSnapshots(query: SnapshotQuery): Promise<CollectionSnapshot[]>;
  latestSnapshot(geo: string): Promise<CollectionSnapshot | null>;
  pruneHistoricalData(beforeIso: string): Promise<void>;

  saveRun(run: CollectionRun): Promise<void>;
  listRuns(limit: number): Promise<CollectionRun[]>;

  saveGeoSummary(summary: GeoSummary): Promise<void>;
  listGeoSummaries(): Promise<GeoSummary[]>;

  saveMetrics(metrics: DailyMetrics): Promise<void>;
  listMetrics(geo: string, days: number): Promise<DailyMetrics[]>;
  latestMetrics(geo: string): Promise<DailyMetrics | null>;

  /** Date-wise top searches, overwritten by each hourly collection. */
  getDailyTop(geo: string, date: string): Promise<DailyTop | null>;
  saveDailyTop(top: DailyTop): Promise<void>;
  listDailyTops(geo: string, days: number): Promise<DailyTop[]>;

  listSaved(userId: string): Promise<SavedTrend[]>;
  saveSaved(item: SavedTrend): Promise<void>;
  deleteSaved(userId: string, trendId: string): Promise<void>;

  saveTitleSet(set: TitleSet): Promise<void>;
  listTitleSets(userId: string, limit: number): Promise<TitleSet[]>;
  deleteTitleSet(userId: string, id: string): Promise<boolean>;

  listSavedTitles(userId: string): Promise<SavedTitle[]>;
  saveSavedTitle(item: SavedTitle): Promise<void>;
  deleteSavedTitle(userId: string, id: string): Promise<void>;

  saveInsight(insight: AiInsight): Promise<void>;
  listInsights(userId: string, limit: number): Promise<AiInsight[]>;
  getInsightForTrend(userId: string, trendId: string): Promise<AiInsight | null>;

  saveContentIdeas(items: ContentIdea[]): Promise<void>;
  listContentIdeas(query: IdeaQuery): Promise<ContentIdea[]>;

  listAlerts(userId: string): Promise<AlertRule[]>;
  listAllAlerts(): Promise<AlertRule[]>;
  saveAlert(alert: AlertRule): Promise<void>;
  deleteAlert(userId: string, id: string): Promise<void>;

  listCustomCategories(userId: string): Promise<CustomCategory[]>;
  saveCustomCategory(category: CustomCategory): Promise<void>;
  deleteCustomCategory(userId: string, id: string): Promise<void>;

  addNotification(notification: Notification): Promise<void>;
  listNotifications(userId: string, limit: number): Promise<Notification[]>;
  markNotificationsRead(userId: string): Promise<void>;

  getSettings(userId: string): Promise<UserSettings>;
  saveSettings(settings: UserSettings): Promise<void>;

  getUsage(userId: string, date: string): Promise<number>;
  incrementUsage(userId: string, date: string): Promise<number>;

  /** Per-user local model choice. Read server-side before each generation. */
  getAiModel(userId: string): Promise<string | null>;
  saveAiModel(userId: string, model: string): Promise<void>;
  deleteAiModel(userId: string): Promise<void>;

  healthCheck(): Promise<{ ok: boolean; detail: string }>;
}

export function emptyUser(userId: string, email: string | null, name: string | null): AppUser {
  return {
    uid: userId,
    email,
    name,
    picture: null,
    demo: false,
    plan: "free",
  };
}
