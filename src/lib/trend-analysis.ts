import type { TrendPoint, TrendStatus } from "@/lib/types";

/**
 * The provider publishes a ranked list plus an approximate traffic label.
 * These helpers turn that into clearly-labelled derived metrics. Nothing here
 * pretends to be Google's interest-over-time score or an exact search volume.
 */

export function rankToIndex(rank: number, total: number): number {
  if (total <= 1) return 100;
  const clamped = Math.min(Math.max(rank, 1), total);
  return Math.round(100 - ((clamped - 1) / (total - 1)) * 100);
}

export function computeGrowth(current: number | null, previous: number | null): number | null {
  if (current === null || previous === null) return null;
  if (previous <= 0) return null;
  return ((current - previous) / previous) * 100;
}

export const STATUS_META: Record<
  TrendStatus,
  { label: string; tone: string; description: string }
> = {
  emerging: {
    label: "Emerging",
    tone: "bg-sky-50 text-sky-700 ring-sky-200",
    description: "First appeared within the last 24 hours and is still gaining.",
  },
  rising: {
    label: "Rising",
    tone: "bg-emerald-50 text-emerald-700 ring-emerald-200",
    description: "Approximate traffic is up 20% or more since the last observation.",
  },
  accelerating: {
    label: "Accelerating",
    tone: "bg-violet-50 text-violet-700 ring-violet-200",
    description: "Approximate traffic more than doubled between observations.",
  },
  peaking: {
    label: "Peaking",
    tone: "bg-amber-50 text-amber-800 ring-amber-200",
    description: "Holding a top-3 position with flat observed traffic.",
  },
  declining: {
    label: "Declining",
    tone: "bg-rose-50 text-rose-700 ring-rose-200",
    description: "Approximate traffic is down 20% or more since the last observation.",
  },
  stable: {
    label: "Stable",
    tone: "bg-slate-100 text-slate-700 ring-slate-200",
    description: "Observed traffic is moving less than 20% in either direction.",
  },
  insufficient_data: {
    label: "Insufficient data",
    tone: "bg-slate-100 text-slate-600 ring-slate-200",
    description: "Fewer than three observations, so no trend classification is made.",
  },
};

export function statusLabel(status: TrendStatus): string {
  return STATUS_META[status]?.label ?? "Insufficient data";
}

export interface ClassificationInput {
  points: TrendPoint[];
  firstDetectedAt: string;
  rank: number;
  now?: Date;
}

export interface Classification {
  status: TrendStatus;
  growthPct: number | null;
}

/**
 * Classifies a keyword from stored observations only. With fewer than three
 * observations (or no comparable traffic values) it returns
 * "insufficient_data" rather than inventing a trajectory.
 */
export function classifyTrend(input: ClassificationInput): Classification {
  const { points, firstDetectedAt, rank } = input;
  const now = input.now ?? new Date();
  const observations = points.length;

  if (observations < 3) {
    return { status: "insufficient_data", growthPct: null };
  }

  const latest = points[points.length - 1];
  // Compare against the observation two steps back to smooth single-run noise.
  const baseline = points[Math.max(0, observations - 3)];
  const growthPct = computeGrowth(latest.approxTraffic, baseline.approxTraffic);

  const ageHours = (now.getTime() - new Date(firstDetectedAt).getTime()) / 3_600_000;
  const rising = growthPct !== null && growthPct >= 20;
  const falling = growthPct !== null && growthPct <= -20;

  if (growthPct === null) {
    // No traffic labels: fall back to rank movement, which the provider does give.
    const rankGain = baseline.rank - latest.rank;
    if (rank <= 3 && rankGain === 0) return { status: "peaking", growthPct: null };
    if (rankGain >= 3) return { status: "rising", growthPct: null };
    if (rankGain <= -3) return { status: "declining", growthPct: null };
    return { status: ageHours <= 24 ? "emerging" : "stable", growthPct: null };
  }

  if (growthPct >= 150) return { status: "accelerating", growthPct };
  if (rising) return { status: "rising", growthPct };
  if (falling) return { status: "declining", growthPct };
  if (rank <= 3) return { status: "peaking", growthPct };
  if (ageHours <= 24) return { status: "emerging", growthPct };
  return { status: "stable", growthPct };
}

export function isHotStatus(status: TrendStatus): boolean {
  return status === "rising" || status === "accelerating" || status === "emerging";
}

export interface ActivityPoint {
  label: string;
  total: number;
  rising: number;
  avgInterest: number;
}

/** Builds the "keyword activity" chart from daily metric buckets. */
export function buildActivitySeries(
  buckets: { date: string; total: number; rising: number; avgRankIndex: number }[],
): ActivityPoint[] {
  return buckets.map((bucket) => ({
    label: new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" }).format(
      new Date(`${bucket.date}T00:00:00`),
    ),
    total: bucket.total,
    rising: bucket.rising,
    avgInterest: Math.round(bucket.avgRankIndex),
  }));
}

export function categoryDistribution(trends: { category: string }[]): { category: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const trend of trends) {
    counts.set(trend.category, (counts.get(trend.category) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([category, count]) => ({ category, count }))
    .sort((a, b) => b.count - a.count);
}
