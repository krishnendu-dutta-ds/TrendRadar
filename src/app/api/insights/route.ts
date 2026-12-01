import { randomUUID } from "node:crypto";

import { generateInsight } from "@/lib/ai/insights";
import { AiNotConfiguredError, isLocalAiProvider, resolveGeminiKey } from "@/lib/ai/gemini";
import { retrieveTrendContext } from "@/lib/ai/rag";
import { consumeQuota } from "@/lib/ai/quota";
import { handleRouteError, jsonError, readBody } from "@/lib/api";
import { getApiUser, unauthorized } from "@/lib/auth";
import { getStore } from "@/lib/store";
import { rateLimit } from "@/lib/rate-limit";
import type { AiInsight } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function GET(request: Request) {
  try {
    const user = await getApiUser(request);
    if (!user) return unauthorized();
    return Response.json({ items: await getStore().listInsights(user.uid, 30) });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await getApiUser(request);
    if (!user) return unauthorized();

    const body = await readBody<{ trendId?: string; regenerate?: boolean }>(request);
    if (!body?.trendId) return jsonError("trendId is required.");

    const store = getStore();
    const trend = await store.getTrend(body.trendId);
    if (!trend) return jsonError("Trend not found.", 404);

    if (!body.regenerate) {
      const existing = await store.getInsightForTrend(user.uid, trend.id);
      if (existing) return Response.json({ insight: existing, cached: true });
    }

    const limited = rateLimit(`insights:${user.uid}`, 6, 60_000);
    if (!limited.ok) return jsonError("Please wait a moment before generating more insights.", 429);

    const localProvider = isLocalAiProvider();
    const apiKey = localProvider ? null : await resolveGeminiKey(user.uid);
    if (!localProvider && !apiKey) throw new AiNotConfiguredError();

    await consumeQuota(user.uid);
    const trendPage = await store.listTrends({ geo: trend.geo, sort: "recent", limit: 200 });
    const context = retrieveTrendContext(
      trendPage.items.filter((item) => item.id !== trend.id),
      trend.query,
    );
    const draft = await generateInsight(trend, apiKey, context);

    const insight: AiInsight = {
      id: randomUUID(),
      userId: user.uid,
      trendId: trend.id,
      keyword: trend.query,
      geo: trend.geo,
      category: trend.category,
      status: trend.status,
      meaning: draft.meaning,
      whyTrending: draft.whyTrending,
      audience: draft.audience,
      contentOpportunity: draft.contentOpportunity,
      contentFormats: draft.contentFormats,
      relatedTopics: draft.relatedTopics,
      businessOpportunity: draft.businessOpportunity,
      model: draft.model,
      createdAt: new Date().toISOString(),
    };

    await store.saveInsight(insight);
    return Response.json({ insight });
  } catch (error) {
    return handleRouteError(error);
  }
}
