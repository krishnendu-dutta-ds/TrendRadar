import type { DailyTop } from "@/lib/types";

/**
 * Next-day keyword projection.
 *
 * This is deliberately a transparent calculation over stored observations, not
 * a Google forecast: position today, how consistently the keyword appeared in
 * today's hourly collections, and its best-rank change against earlier stored
 * days. Every reason string is built from those counts, so no number or claim
 * is invented.
 */

export interface TrendProjection {
  query: string;
  trendId: string;
  category: string;
  bestRankToday: number;
  /** Hourly collections today in which the keyword appeared. */
  observations: number;
  /** Hourly collections recorded for that day so far. */
  hoursToday: number;
  /** Stored days (including today) in which the keyword appeared. */
  daysSeen: number;
  /** Positive = climbed versus the most recent earlier day. */
  rankDelta: number | null;
  /** Derived 0-100 score from the three factors above. */
  score: number;
  confidence: "low" | "medium" | "high";
  reason: string;
}

export interface ProjectionResult {
  items: TrendProjection[];
  basis: {
    days: number;
    hoursToday: number;
    method: string;
  };
  insufficientData: boolean;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function plural(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

export function computeProjections(
  history: DailyTop[],
  today: DailyTop | null,
  limit = 6,
): ProjectionResult {
  const past = today ? history.filter((entry) => entry.date < today.date) : history;
  const hoursToday = today?.hours.length ?? 0;
  const basis = {
    days: past.length,
    hoursToday,
    method:
      "Derived from today's hourly collections plus earlier stored days: feed position, appearance consistency and best-rank change. Not a Google forecast.",
  };

  if (!today || past.length === 0 || today.items.length === 0) {
    return { items: [], basis, insufficientData: true };
  }

  const items = today.items
    .map((item) => {
      const previousDays = past
        .filter((entry) => entry.items.some((candidate) => candidate.trendId === item.trendId))
        .sort((a, b) => a.date.localeCompare(b.date));
      const daysSeen = previousDays.length + 1;
      const previous = previousDays[previousDays.length - 1];
      const previousBest = previous?.items.find((candidate) => candidate.trendId === item.trendId)?.bestRank ?? null;
      const rankDelta = previousBest === null ? null : previousBest - item.bestRank;

      const rankComponent = clamp((21 - item.bestRank) / 20, 0, 1);
      const coverage = hoursToday > 0 ? clamp(item.observations / hoursToday, 0, 1) : 0;
      const momentum = rankDelta === null ? 0.5 : clamp(0.5 + rankDelta / 10, 0, 1);
      const score = Math.round(100 * (0.45 * rankComponent + 0.3 * coverage + 0.25 * momentum));

      const movement =
        rankDelta === null
          ? `no earlier stored day to compare yet`
          : rankDelta > 0
            ? `up ${plural(rankDelta, "place")} versus the previous stored day`
            : rankDelta < 0
              ? `down ${plural(Math.abs(rankDelta), "place")} versus the previous stored day`
              : "holding its best rank versus the previous stored day";

      const confidence: TrendProjection["confidence"] =
        daysSeen >= 3 && coverage >= 0.5 && hoursToday >= 3
          ? "high"
          : daysSeen >= 2 || coverage >= 0.5
            ? "medium"
            : "low";

      return {
        query: item.query,
        trendId: item.trendId,
        category: item.category,
        bestRankToday: item.bestRank,
        observations: item.observations,
        hoursToday,
        daysSeen,
        rankDelta,
        score,
        confidence,
        reason: `Best rank #${item.bestRank} today, seen in ${item.observations}/${hoursToday} hourly collections, ${movement}.`,
      } satisfies TrendProjection;
    })
    .sort((a, b) => b.score - a.score || a.bestRankToday - b.bestRankToday)
    .slice(0, limit);

  return { items, basis, insufficientData: false };
}
