import { generateDailyContentIdeas } from "@/lib/ai/content-ideas";
import { AiNotConfiguredError, isLocalAiProvider, resolveGeminiKey } from "@/lib/ai/gemini";
import { consumeQuota } from "@/lib/ai/quota";
import { handleRouteError, jsonError, readBody } from "@/lib/api";
import { getApiUser, unauthorized } from "@/lib/auth";
import { DEFAULT_GEO, isSupportedGeo } from "@/lib/countries";
import { getStore } from "@/lib/store";
import { rateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function GET(request: Request) {
  try {
    const user = await getApiUser(request);
    if (!user) return unauthorized();
    const url = new URL(request.url);
    const geo = url.searchParams.get("geo") ?? DEFAULT_GEO;
    const date = url.searchParams.get("date") ?? undefined;
    const items = await getStore().listContentIdeas({ geo, date, limit: 40 });
    return Response.json({ items });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await getApiUser(request);
    if (!user) return unauthorized();

    const limited = rateLimit(`ideas:${user.uid}`, 1, 120_000);
    if (!limited.ok) {
      return jsonError(`Content ideas were generated recently. Try again in ${limited.retryAfter}s.`, 429);
    }

    const body = await readBody<{ geo?: string; limit?: number; force?: boolean }>(request);
    const geo = body?.geo && isSupportedGeo(body.geo) ? body.geo.toUpperCase() : DEFAULT_GEO;
    const limit = Math.min(Math.max(body?.limit ?? 20, 1), 20);

    const localProvider = isLocalAiProvider();
    const apiKey = localProvider ? null : await resolveGeminiKey(user.uid);
    if (!localProvider && !apiKey) throw new AiNotConfiguredError();
    await consumeQuota(user.uid);

    const result = await generateDailyContentIdeas({ geo, limit, force: body?.force ?? false, apiKey });
    return Response.json(result);
  } catch (error) {
    return handleRouteError(error);
  }
}
