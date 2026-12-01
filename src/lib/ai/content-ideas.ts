import { DEFAULT_GEO, countryName } from "@/lib/countries";
import { getStore } from "@/lib/store";
import { utcDateKey } from "@/lib/store/dates";
import type { ContentIdea, Trend } from "@/lib/types";
import { isLocalAiProvider } from "./gemini";
import { retrieveTrendContext } from "./rag";
import { generateIdeasBatch, type IdeaRequest } from "./titles";

export interface DailyIdeasResult {
  date: string;
  geo: string;
  generated: number;
  skipped: number;
  eligible: number;
  errors: string[];
}

function isEligible(trend: Trend): boolean {
  // "Eligible" means we have something to reason about: a traffic label or
  // at least one related headline. No fabricated keywords are added.
  return trend.approxTraffic !== null || trend.news.length > 0;
}

export async function generateDailyContentIdeas(options: {
  geo?: string;
  date?: string;
  limit?: number;
  force?: boolean;
  apiKey?: string | null;
} = {}): Promise<DailyIdeasResult> {
  const geo = options.geo ?? process.env.TRENDRADAR_IDEA_GEO ?? DEFAULT_GEO;
  const date = options.date ?? utcDateKey();
  const maxBatchSize = isLocalAiProvider() ? 1 : 20;
  const limit = Math.min(Math.max(options.limit ?? maxBatchSize, 1), maxBatchSize);
  const store = getStore();

  const page = await store.listTrends({ geo, sort: "rank", limit: 200 });
  const eligible = page.items.filter(isEligible).slice(0, limit);

  if (eligible.length === 0) {
    return { date, geo, generated: 0, skipped: 0, eligible: 0, errors: [] };
  }

  const existing = await store.listContentIdeas({ date, geo, limit: 100 });
  const existingIds = new Set(existing.map((idea) => idea.trendId));

  const targets = options.force ? eligible : eligible.filter((trend) => !existingIds.has(trend.id));
  const skipped = eligible.length - targets.length;

  if (targets.length === 0) {
    return { date, geo, generated: 0, skipped, eligible: eligible.length, errors: [] };
  }

  const requests: IdeaRequest[] = targets.map((trend) => ({
    keyword: trend.query,
    geo,
    countryName: countryName(geo),
    category: trend.category,
    contextTitles: [
      ...trend.news.slice(0, 2).map((item) => item.title),
      ...retrieveTrendContext(page.items.filter((item) => item.id !== trend.id), trend.query, 2),
    ],
  }));

  const { results, errors } = await generateIdeasBatch(requests, isLocalAiProvider() ? 1 : 3, options.apiKey);

  const ideas: ContentIdea[] = results.map(({ request, result }) => {
    const trend = targets.find((item) => item.query === request.keyword);
    return {
      id: `${date}_${trend?.id ?? request.keyword}`,
      date,
      trendId: trend?.id ?? "",
      keyword: request.keyword,
      geo,
      category: request.category,
      rank: trend?.rank ?? 0,
      opportunity: result.opportunity,
      angle: result.angle,
      titles: result.titles,
      model: result.model,
      createdAt: new Date().toISOString(),
    };
  });

  if (ideas.length > 0) await store.saveContentIdeas(ideas);

  return {
    date,
    geo,
    generated: ideas.length,
    skipped,
    eligible: eligible.length,
    errors,
  };
}
