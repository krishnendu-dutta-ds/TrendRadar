import { generateQuickYoutubeTitles } from "@/lib/ai/titles";
import { resolveLocalModel } from "@/lib/ai/provider";
import { handleRouteError, jsonError, readBody } from "@/lib/api";
import { getApiUser, unauthorized } from "@/lib/auth";
import { WORLDWIDE_GEO } from "@/lib/countries";
import { getStore } from "@/lib/store";
import { utcDateKey } from "@/lib/store/dates";
import { rateLimit } from "@/lib/rate-limit";
import type { ContentIdea } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 300;

interface KeywordInput {
  keyword?: string;
  trendId?: string;
}

/**
 * Generates YouTube titles for the highest-ranked worldwide keywords that do
 * not have a stored title yet. One model pass per keyword, saved as content
 * ideas (geo = worldwide) so the global table can show them immediately.
 */
export async function POST(request: Request) {
  try {
    const user = await getApiUser(request);
    if (!user) return unauthorized();

    const limited = rateLimit(`global-titles:${user.uid}`, 1, 60_000);
    if (!limited.ok) {
      return jsonError(`Titles were just generated. Try again in ${limited.retryAfter}s.`, 429);
    }

    const body = await readBody<{ keywords?: KeywordInput[] }>(request);
    const requested = (body?.keywords ?? [])
      .map((item) => ({
        keyword: typeof item?.keyword === "string" ? item.keyword.trim().slice(0, 120) : "",
        trendId: typeof item?.trendId === "string" ? item.trendId : "",
      }))
      .filter((item) => item.keyword.length > 0)
      .slice(0, 5);

    const unique = [...new Map(requested.map((item) => [item.keyword.toLowerCase(), item])).values()];
    if (unique.length === 0) return jsonError("Send at least one keyword to generate titles for.");

    const store = getStore();
    const model = await resolveLocalModel(user.uid);
    const date = utcDateKey();
    const ideas: ContentIdea[] = [];
    const errors: string[] = [];

    for (const item of unique) {
      try {
        const trend = item.trendId ? await store.getTrend(item.trendId) : null;
        const result = await generateQuickYoutubeTitles(
          {
            keyword: item.keyword,
            category: trend?.category,
            contextTitles: trend?.news.slice(0, 2).map((news) => news.title) ?? [],
          },
          model,
        );

        ideas.push({
          id: `${date}_${item.trendId || item.keyword}`,
          date,
          trendId: item.trendId,
          keyword: item.keyword,
          geo: WORLDWIDE_GEO,
          category: trend?.category ?? "general",
          rank: trend?.rank ?? 0,
          opportunity: result.opportunity,
          angle: result.angle,
          titles: result.titles.map((title) => ({
            contentType: "youtube" as const,
            text: title.text,
            qualityScore: title.qualityScore,
          })),
          keywords: result.relatedKeywords,
          model: result.model,
          createdAt: new Date().toISOString(),
        });
      } catch (error) {
        errors.push(`${item.keyword}: ${error instanceof Error ? error.message : "unknown error"}`);
      }
    }

    if (ideas.length > 0) await store.saveContentIdeas(ideas);

    return Response.json({
      generated: ideas.length,
      errors,
      keywords: ideas.map((idea) => idea.keyword),
    });
  } catch (error) {
    return handleRouteError(error);
  }
}
