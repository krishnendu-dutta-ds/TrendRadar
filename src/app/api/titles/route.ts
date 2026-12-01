import { randomUUID } from "node:crypto";

import { generateTitles } from "@/lib/ai/titles";
import { AiNotConfiguredError, resolveGeminiKey } from "@/lib/ai/gemini";
import { retrieveTrendContext } from "@/lib/ai/rag";
import { consumeHostedQuota } from "@/lib/ai/quota";
import { handleRouteError, jsonError, readBody } from "@/lib/api";
import { getApiUser, unauthorized } from "@/lib/auth";
import { DEFAULT_GEO, isSupportedGeo, WORLDWIDE_GEO } from "@/lib/countries";
import { getStore } from "@/lib/store";
import { rateLimit } from "@/lib/rate-limit";
import type { TitleSet } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 180;

export async function GET(request: Request) {
  try {
    const user = await getApiUser(request);
    if (!user) return unauthorized();
    const sets = await getStore().listTitleSets(user.uid, 20);
    return Response.json({ sets });
  } catch (error) {
    return handleRouteError(error);
  }
}

interface TitleBody {
  keyword?: string;
  secondaryKeyword?: string;
  contentType?: string;
  audience?: string;
  language?: string;
  tone?: string;
  geo?: string;
  trendId?: string;
}

export async function POST(request: Request) {
  try {
    const user = await getApiUser(request);
    if (!user) return unauthorized();

    const body = await readBody<TitleBody>(request);
    const keyword = body?.keyword?.trim();
    if (!keyword) return jsonError("A main keyword is required.");
    if (keyword.length > 120) return jsonError("Keywords must be 120 characters or fewer.");

    const limited = rateLimit(`titles:${user.uid}`, 5, 60_000);
    if (!limited.ok) return jsonError("You are generating titles very quickly. Wait a moment.", 429);

    const contentType = "youtube";
    const requestedGeo = body?.geo?.toUpperCase();
    const worldwide = requestedGeo === WORLDWIDE_GEO;
    const geo = worldwide
      ? WORLDWIDE_GEO
      : requestedGeo && isSupportedGeo(requestedGeo)
        ? requestedGeo
        : DEFAULT_GEO;

    const store = getStore();
    const trend = body?.trendId ? await store.getTrend(body.trendId) : null;

    // Resolve the caller's key (their saved key, else the server key) before
    // spending a quota slot, so a missing key costs nothing.
    const apiKey = await resolveGeminiKey(user.uid);
    if (!apiKey) throw new AiNotConfiguredError();

    await consumeHostedQuota(user.uid);
    const trendPage = await store.listTrends({
      ...(worldwide ? {} : { geo }),
      sort: "recent",
      limit: 200,
    });
    const retrievedContext = retrieveTrendContext(
      trendPage.items.filter((item) => item.id !== trend?.id),
      keyword,
    );

    const result = await generateTitles({
      keyword,
      secondaryKeyword: body?.secondaryKeyword?.trim() || null,
      contentType,
      audience: body?.audience?.trim() || "General audience",
      language: body?.language?.trim() || "English",
      tone: body?.tone?.trim() || "Professional",
      geo,
      category: trend?.category,
      contextTitles: [...(trend?.news.slice(0, 2).map((item) => item.title) ?? []), ...retrievedContext].slice(0, 4),
    }, apiKey);

    const set: TitleSet = {
      id: randomUUID(),
      userId: user.uid,
      trendId: trend?.id ?? null,
      keyword,
      secondaryKeyword: body?.secondaryKeyword?.trim() || null,
      contentType,
      audience: body?.audience?.trim() || "General audience",
      language: body?.language?.trim() || "English",
      tone: body?.tone?.trim() || "Professional",
      geo,
      model: result.model,
      titles: result.titles.map((title) => ({ ...title, contentType })),
      searchIntent: result.searchIntent,
      description: result.description,
      relatedKeywords: result.relatedKeywords,
      contentAngle: result.contentAngle,
      createdAt: new Date().toISOString(),
    };

    await store.saveTitleSet(set);

    return Response.json({ set });
  } catch (error) {
    return handleRouteError(error);
  }
}
