import { isCronAuthorized, jsonError } from "@/lib/api";
import { generateDailyContentIdeas } from "@/lib/ai/content-ideas";
import { isAiConfigured } from "@/lib/ai/gemini";

export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * Daily "Daily Content Ideas" job: top 20 eligible keywords for the primary
 * country, five titles each. Existing results are not regenerated.
 */
export async function GET(request: Request) {
  if (!isCronAuthorized(request)) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isAiConfigured()) {
    return jsonError("GEMINI_API_KEY is not configured, so content ideas cannot be generated.", 503);
  }

  const url = new URL(request.url);
  const limit = Number.parseInt(url.searchParams.get("limit") ?? "20", 10);
  const geo = url.searchParams.get("geo") ?? undefined;

  const result = await generateDailyContentIdeas({
    geo,
    limit: Number.isFinite(limit) ? limit : 20,
    force: url.searchParams.get("force") === "1",
  });

  return Response.json(result, { status: result.errors.length === 0 ? 200 : 207 });
}

export const POST = GET;
