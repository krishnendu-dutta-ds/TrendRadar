import { generateYoutubeSeoPack } from "@/lib/ai/titles";
import { AiNotConfiguredError, resolveGeminiKey } from "@/lib/ai/gemini";
import { consumeHostedQuota } from "@/lib/ai/quota";
import { getApiUser, unauthorized } from "@/lib/auth";
import { handleRouteError, jsonError, readBody } from "@/lib/api";
import { rateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const maxDuration = 180;

interface SeoPackBody {
  keyword?: string;
  title?: string;
  audience?: string;
  language?: string;
  tone?: string;
}

export async function POST(request: Request) {
  try {
    const user = await getApiUser(request);
    if (!user) return unauthorized();

    const body = await readBody<SeoPackBody>(request);
    const keyword = body?.keyword?.trim();
    const title = body?.title?.trim();
    if (!keyword || !title) return jsonError("A keyword and selected title are required.");
    if (keyword.length > 120 || title.length > 120) {
      return jsonError("The keyword and title must each be 120 characters or fewer.");
    }

    const limited = rateLimit(`youtube-seo-pack:${user.uid}`, 5, 60_000);
    if (!limited.ok) return jsonError("You are generating SEO packs too quickly. Wait a moment.", 429);

    const apiKey = await resolveGeminiKey(user.uid);
    if (!apiKey) throw new AiNotConfiguredError();

    await consumeHostedQuota(user.uid);
    const pack = await generateYoutubeSeoPack(
      {
        keyword,
        title,
        audience: body?.audience?.trim() || "General audience",
        language: body?.language?.trim() || "English",
        tone: body?.tone?.trim() || "Professional",
      },
      apiKey,
      true,
    );

    return Response.json({ pack });
  } catch (error) {
    return handleRouteError(error);
  }
}
