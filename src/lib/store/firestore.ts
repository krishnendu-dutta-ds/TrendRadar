import type { DocumentData, Firestore, Query } from "firebase-admin/firestore";
import { FieldValue } from "firebase-admin/firestore";

import { filterAndSortTrends } from "./query";
import {
  dataRetentionCutoff,
  expiresAtFromDateKey,
  expiresAtFromIso,
  lastNDateKeys,
} from "./dates";
import { defaultSettings } from "@/lib/settings";
import type { IdeaQuery, SnapshotQuery, Store } from "./types";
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

const TREND_SCAN_LIMIT = 600;
const SNAPSHOT_SCAN_LIMIT = 300;

function trendFromDocument(data: DocumentData): Trend {
  const { expiresAt: _expiresAt, ...trend } = data;
  return trend as Trend;
}

/**
 * Firestore repository. Queries intentionally avoid composite indexes:
 * documents are filtered by a single equality field and sorted in memory,
 * which keeps first-run setup to "enable Firestore" with no index deploy.
 * Volumes here are small (a few hundred trend documents per country).
 */
export class FirestoreStore implements Store {
  readonly kind = "firestore" as const;

  constructor(private readonly db: Firestore) {}

  private col(name: string) {
    return this.db.collection(name);
  }

  private async deleteBefore(collection: string, field: string, value: string): Promise<void> {
    while (true) {
      const expired = await this.col(collection).where(field, "<", value).limit(400).get();
      if (expired.empty) return;
      const batch = this.db.batch();
      expired.docs.forEach((doc) => batch.delete(doc.ref));
      await batch.commit();
    }
  }

  async pruneHistoricalData(beforeIso: string): Promise<void> {
    const beforeDate = beforeIso.slice(0, 10);
    await Promise.all([
      this.deleteBefore("trends", "lastDetectedAt", beforeIso),
      this.deleteBefore("trendSnapshots", "collectedAt", beforeIso),
      this.deleteBefore("collectionRuns", "finishedAt", beforeIso),
      this.deleteBefore("metrics", "date", beforeDate),
      this.deleteBefore("dailyTop", "date", beforeDate),
      this.deleteBefore("contentIdeas", "date", beforeDate),
    ]);

    const cutoff = new Date(beforeIso).getTime();
    let cursor: FirebaseFirestore.QueryDocumentSnapshot | undefined;
    while (true) {
      let query: Query = this.col("trends")
        .where("lastDetectedAt", ">=", beforeIso)
        .orderBy("lastDetectedAt")
        .limit(400);
      if (cursor) query = query.startAfter(cursor);
      const active = await query.get();
      if (active.empty) return;

      const batch = this.db.batch();
      let updates = 0;
      for (const doc of active.docs) {
        const trend = trendFromDocument(doc.data());
        const snapshots = (trend.snapshots ?? []).filter((point) => new Date(point.at).getTime() >= cutoff);
        const firstDetectedAt = snapshots[0]?.at ?? trend.lastDetectedAt;
        const createdAt = new Date(trend.createdAt).getTime() >= cutoff ? trend.createdAt : firstDetectedAt;
        if (
          snapshots.length !== (trend.snapshots ?? []).length ||
          firstDetectedAt !== trend.firstDetectedAt ||
          createdAt !== trend.createdAt ||
          !doc.get("expiresAt")
        ) {
          batch.set(
            doc.ref,
            {
              snapshots,
              observations: snapshots.length,
              firstDetectedAt,
              createdAt,
              expiresAt: expiresAtFromIso(trend.lastDetectedAt),
            },
            { merge: true },
          );
          updates += 1;
        }
      }
      if (updates > 0) await batch.commit();
      cursor = active.docs[active.docs.length - 1];
      if (active.size < 400) return;
    }
  }

  async listTrends(filter: TrendFilter): Promise<Paginated<Trend>> {
    let query: Query = this.col("trends");
    if (filter.geo) {
      query = query.where("geo", "==", filter.geo).limit(TREND_SCAN_LIMIT);
    } else {
      query = query.orderBy("lastDetectedAt", "desc").limit(TREND_SCAN_LIMIT);
    }
    const snapshot = await query.get();
    const trends = snapshot.docs.map((doc) => trendFromDocument(doc.data()));
    return filterAndSortTrends(trends, filter);
  }

  async getTrend(id: string): Promise<Trend | null> {
    const snapshot = await this.col("trends").doc(id).get();
    return snapshot.exists ? trendFromDocument(snapshot.data() ?? {}) : null;
  }

  async saveTrend(trend: Trend): Promise<void> {
    const cutoff = dataRetentionCutoff().getTime();
    const snapshots = trend.snapshots.filter((point) => new Date(point.at).getTime() >= cutoff);
    const firstDetectedAt = snapshots[0]?.at ?? trend.lastDetectedAt;
    const createdAt = new Date(trend.createdAt).getTime() >= cutoff ? trend.createdAt : firstDetectedAt;
    await this.col("trends")
      .doc(trend.id)
      .set(
        {
          ...trend,
          snapshots,
          observations: snapshots.length,
          firstDetectedAt,
          createdAt,
          expiresAt: expiresAtFromIso(trend.lastDetectedAt),
        },
        { merge: true },
      );
  }

  async saveSnapshot(snapshot: CollectionSnapshot): Promise<void> {
    await this.col("trendSnapshots")
      .doc(snapshot.id)
      .set({ ...snapshot, expiresAt: expiresAtFromIso(snapshot.collectedAt) });
  }

  async listSnapshots(query: SnapshotQuery): Promise<CollectionSnapshot[]> {
    const snapshot = await this.col("trendSnapshots")
      .orderBy("collectedAt", "desc")
      .limit(SNAPSHOT_SCAN_LIMIT)
      .get();
    const since = query.sinceIso ? new Date(query.sinceIso).getTime() : null;
    return snapshot.docs
      .map((doc) => doc.data() as CollectionSnapshot)
      .filter((item) => (query.geo ? item.geo === query.geo : true))
      .filter((item) => (since === null ? true : new Date(item.collectedAt).getTime() >= since))
      .slice(0, query.limit ?? 100);
  }

  async latestSnapshot(geo: string): Promise<CollectionSnapshot | null> {
    const list = await this.listSnapshots({ geo, limit: 1 });
    return list[0] ?? null;
  }

  async saveRun(run: CollectionRun): Promise<void> {
    await this.col("collectionRuns")
      .doc(run.id)
      .set({ ...run, expiresAt: expiresAtFromIso(run.finishedAt) });
  }

  async listRuns(limit: number): Promise<CollectionRun[]> {
    const snapshot = await this.col("collectionRuns")
      .orderBy("finishedAt", "desc")
      .limit(limit)
      .get();
    return snapshot.docs.map((doc) => doc.data() as CollectionRun);
  }

  async saveGeoSummary(summary: GeoSummary): Promise<void> {
    await this.col("geoSummaries").doc(summary.geo).set(summary);
  }

  async listGeoSummaries(): Promise<GeoSummary[]> {
    const snapshot = await this.col("geoSummaries").get();
    return snapshot.docs
      .map((doc) => doc.data() as GeoSummary)
      .sort((a, b) => b.itemCount - a.itemCount);
  }

  async saveMetrics(metrics: DailyMetrics): Promise<void> {
    await this.col("metrics")
      .doc(metrics.id)
      .set({ ...metrics, expiresAt: expiresAtFromDateKey(metrics.date) });
  }

  async listMetrics(geo: string, days: number): Promise<DailyMetrics[]> {
    const ids = lastNDateKeys(days).map((date) => `${geo}_${date}`);
    if (ids.length === 0) return [];
    const refs = ids.map((id) => this.col("metrics").doc(id));
    const docs = await this.db.getAll(...refs);
    return docs
      .filter((doc) => doc.exists)
      .map((doc) => doc.data() as DailyMetrics)
      .sort((a, b) => a.date.localeCompare(b.date));
  }

  async latestMetrics(geo: string): Promise<DailyMetrics | null> {
    const list = await this.listMetrics(geo, 2);
    return list.length > 0 ? list[list.length - 1] : null;
  }

  async getDailyTop(geo: string, date: string): Promise<DailyTop | null> {
    const snapshot = await this.col("dailyTop").doc(`${geo}_${date}`).get();
    return snapshot.exists ? (snapshot.data() as DailyTop) : null;
  }

  async saveDailyTop(top: DailyTop): Promise<void> {
    await this.col("dailyTop")
      .doc(top.id)
      .set({ ...top, expiresAt: expiresAtFromDateKey(top.date) });
  }

  async listDailyTops(geo: string, days: number): Promise<DailyTop[]> {
    const ids = lastNDateKeys(days).map((date) => `${geo}_${date}`);
    if (ids.length === 0) return [];
    const docs = await this.db.getAll(...ids.map((id) => this.col("dailyTop").doc(id)));
    return docs
      .filter((doc) => doc.exists)
      .map((doc) => doc.data() as DailyTop)
      .sort((a, b) => a.date.localeCompare(b.date));
  }

  async listSaved(userId: string): Promise<SavedTrend[]> {
    const snapshot = await this.col("savedTrends").where("userId", "==", userId).limit(200).get();
    return snapshot.docs
      .map((doc) => doc.data() as SavedTrend)
      .sort((a, b) => new Date(b.savedAt).getTime() - new Date(a.savedAt).getTime());
  }

  async saveSaved(item: SavedTrend): Promise<void> {
    await this.col("savedTrends").doc(`${item.userId}_${item.trendId}`).set(item);
  }

  async deleteSaved(userId: string, trendId: string): Promise<void> {
    await this.col("savedTrends").doc(`${userId}_${trendId}`).delete();
  }

  async saveTitleSet(set: TitleSet): Promise<void> {
    await this.col("titleSets").doc(set.id).set(set);
  }

  async listTitleSets(userId: string, limit: number): Promise<TitleSet[]> {
    const snapshot = await this.col("titleSets").where("userId", "==", userId).limit(60).get();
    return snapshot.docs
      .map((doc) => doc.data() as TitleSet)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, limit);
  }

  async deleteTitleSet(userId: string, id: string): Promise<boolean> {
    const ref = this.col("titleSets").doc(id);
    const snapshot = await ref.get();
    if (!snapshot.exists || (snapshot.data() as TitleSet).userId !== userId) return false;
    await ref.delete();
    return true;
  }

  async listSavedTitles(userId: string): Promise<SavedTitle[]> {
    const snapshot = await this.col("savedTitles").where("userId", "==", userId).limit(200).get();
    return snapshot.docs
      .map((doc) => doc.data() as SavedTitle)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  async saveSavedTitle(item: SavedTitle): Promise<void> {
    await this.col("savedTitles").doc(item.id).set(item);
  }

  async deleteSavedTitle(userId: string, id: string): Promise<void> {
    const ref = this.col("savedTitles").doc(id);
    const snapshot = await ref.get();
    if (snapshot.exists && (snapshot.data() as SavedTitle).userId === userId) await ref.delete();
  }

  async saveInsight(insight: AiInsight): Promise<void> {
    await this.col("insights").doc(insight.id).set(insight);
  }

  async listInsights(userId: string, limit: number): Promise<AiInsight[]> {
    const snapshot = await this.col("insights").where("userId", "==", userId).limit(60).get();
    return snapshot.docs
      .map((doc) => doc.data() as AiInsight)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, limit);
  }

  async getInsightForTrend(userId: string, trendId: string): Promise<AiInsight | null> {
    const snapshot = await this.col("insights").where("userId", "==", userId).limit(100).get();
    const match = snapshot.docs
      .map((doc) => doc.data() as AiInsight)
      .filter((item) => item.trendId === trendId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0];
    return match ?? null;
  }

  async saveContentIdeas(items: ContentIdea[]): Promise<void> {
    const batch = this.db.batch();
    for (const idea of items) {
      batch.set(this.col("contentIdeas").doc(`${idea.date}_${idea.trendId}`), {
        ...idea,
        expiresAt: expiresAtFromDateKey(idea.date),
      });
    }
    await batch.commit();
  }

  async listContentIdeas(query: IdeaQuery): Promise<ContentIdea[]> {
    let ref: Query = this.col("contentIdeas");
    if (query.date) ref = ref.where("date", "==", query.date).limit(80);
    else ref = ref.orderBy("createdAt", "desc").limit(80);
    const snapshot = await ref.get();
    return snapshot.docs
      .map((doc) => doc.data() as ContentIdea)
      .filter((idea) => (query.geo ? idea.geo === query.geo : true))
      .sort((a, b) => a.rank - b.rank)
      .slice(0, query.limit ?? 60);
  }

  async listAlerts(userId: string): Promise<AlertRule[]> {
    const snapshot = await this.col("alerts").where("userId", "==", userId).limit(50).get();
    return snapshot.docs
      .map((doc) => doc.data() as AlertRule)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  async listAllAlerts(): Promise<AlertRule[]> {
    const snapshot = await this.col("alerts").where("active", "==", true).limit(200).get();
    return snapshot.docs.map((doc) => doc.data() as AlertRule);
  }

  async saveAlert(alert: AlertRule): Promise<void> {
    await this.col("alerts").doc(alert.id).set(alert);
  }

  async deleteAlert(userId: string, id: string): Promise<void> {
    const ref = this.col("alerts").doc(id);
    const snapshot = await ref.get();
    if (snapshot.exists && (snapshot.data() as AlertRule).userId === userId) {
      await ref.delete();
    }
  }

  async listCustomCategories(userId: string): Promise<CustomCategory[]> {
    const snapshot = await this.col("customCategories").where("userId", "==", userId).limit(50).get();
    return snapshot.docs.map((doc) => doc.data() as CustomCategory);
  }

  async saveCustomCategory(category: CustomCategory): Promise<void> {
    await this.col("customCategories").doc(category.id).set(category);
  }

  async deleteCustomCategory(userId: string, id: string): Promise<void> {
    const ref = this.col("customCategories").doc(id);
    const snapshot = await ref.get();
    if (snapshot.exists && (snapshot.data() as CustomCategory).userId === userId) {
      await ref.delete();
    }
  }

  async addNotification(notification: Notification): Promise<void> {
    await this.col("notifications").doc(notification.id).set(notification);
  }

  async listNotifications(userId: string, limit: number): Promise<Notification[]> {
    const snapshot = await this.col("notifications").where("userId", "==", userId).limit(80).get();
    return snapshot.docs
      .map((doc) => doc.data() as Notification)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, limit);
  }

  async markNotificationsRead(userId: string): Promise<void> {
    const snapshot = await this.col("notifications")
      .where("userId", "==", userId)
      .where("read", "==", false)
      .limit(200)
      .get();
    if (snapshot.empty) return;
    const batch = this.db.batch();
    snapshot.docs.forEach((doc) => batch.update(doc.ref, { read: true }));
    await batch.commit();
  }

  async getSettings(userId: string): Promise<UserSettings> {
    const snapshot = await this.col("settings").doc(userId).get();
    return snapshot.exists ? ({ ...defaultSettings(userId), ...snapshot.data() } as UserSettings) : defaultSettings(userId);
  }

  async saveSettings(settings: UserSettings): Promise<void> {
    await this.col("settings").doc(settings.userId).set(settings, { merge: true });
  }

  async getUsage(userId: string, date: string): Promise<number> {
    const snapshot = await this.col("usage").doc(`${userId}_${date}`).get();
    return snapshot.exists ? Number(snapshot.data()?.aiRequests ?? 0) : 0;
  }

  async incrementUsage(userId: string, date: string): Promise<number> {
    const ref = this.col("usage").doc(`${userId}_${date}`);
    await ref.set(
      { userId, date, aiRequests: FieldValue.increment(1) },
      { merge: true },
    );
    const snapshot = await ref.get();
    return Number(snapshot.data()?.aiRequests ?? 1);
  }

  async getAiModel(userId: string): Promise<string | null> {
    const snapshot = await this.col("aiConfig").doc(userId).get();
    if (!snapshot.exists) return null;
    const value = snapshot.data()?.model;
    return typeof value === "string" && value.trim() ? value.trim() : null;
  }

  async saveAiModel(userId: string, model: string): Promise<void> {
    await this.col("aiConfig")
      .doc(userId)
      .set({ userId, model, provider: "local", updatedAt: new Date().toISOString() }, { merge: true });
  }

  async deleteAiModel(userId: string): Promise<void> {
    await this.col("aiConfig").doc(userId).delete();
  }

  async healthCheck(): Promise<{ ok: boolean; detail: string }> {
    try {
      await this.col("trends").limit(1).get();
      return { ok: true, detail: "Firestore connection healthy" };
    } catch (error) {
      return { ok: false, detail: error instanceof Error ? error.message : "Unknown Firestore error" };
    }
  }
}
