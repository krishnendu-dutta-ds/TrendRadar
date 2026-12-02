import { translateKeywordToEnglish } from "@/lib/ai/translate";
import { resolveLocalModel } from "@/lib/ai/provider";
import { handleRouteError, jsonError, readBody } from "@/lib/api";
import { getApiUser, unauthorized } from "@/lib/auth";
import { getStore } from "@/lib/store";
import { rateLimit } from "@/lib/rate-limit";
import { normalizeQuery } from "@/lib/utils";

export const runtime = "nodejs";
export const maxDuration = 60;

function needsEnglishQuery(keyword: string): boolean {
  // ASCII-only (Latin script) keywords are treated as English for display.
  // Scripts outside basic ASCII (Devanagari, Arabic, CJK, Cyrillic, …) are routed
  // to the translation flow.
  const isAscii = /^[\x20-\x7E]*$/.test(keyword);
  return !isAscii;
}

export async function POST(request: Request) {
  try {
    const user = await getApiUser(request);
    if (!user) return unauthorized();

    const body = await readBody<{ trendId?: string }>(request);
    if (!body?.trendId) return jsonError("trendId is required.");

    const store = getStore();
    const trend = await store.getTrend(body.trendId);
    if (!trend) return jsonError("Trend not found.", 404);

    // Cached translations: a stored string is served until the trend is
    // refreshed; null means the keyword is already English or a translation is pending.
    if (typeof trend.englishQuery === "string") {
      return Response.json({ english: trend.englishQuery });
    }

    if (!needsEnglishQuery(trend.query)) {
      await store.saveTrend({ ...trend, englishQuery: null });
      return Response.json({ english: null });
    }

    const limited = rateLimit(`translate:${user.uid}`, 6, 60_000);
    if (!limited.ok) return jsonError("Please wait a moment before translating more keywords.", 429);

    const model = await resolveLocalModel(user.uid);
    const { english } = await translateKeywordToEnglish(trend.query, model);
    const translation =
      normalizeQuery(english) !== normalizeQuery(trend.query) ? english : null;

    await store.saveTrend({ ...trend, englishQuery: translation });
    return Response.json({ english: translation });
  } catch (error) {
    return handleRouteError(error);
  }
}
