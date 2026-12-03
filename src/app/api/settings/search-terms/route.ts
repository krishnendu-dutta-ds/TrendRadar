import { suggestProfileSearchTerms } from "@/lib/ai/search-terms";
import { resolveLocalModel } from "@/lib/ai/provider";
import { handleRouteError, jsonError, readBody } from "@/lib/api";
import { getApiUser, unauthorized } from "@/lib/auth";
import { CONTENT_TYPES } from "@/lib/settings";
import { normalizeProfileLinks } from "@/lib/profile-links";
import { rateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const maxDuration = 180;

interface SearchTermsBody {
  profileLinks?: unknown;
  contentType?: string;
  youtubeCategory?: string;
  audience?: string;
  language?: string;
  tone?: string;
}

export async function POST(request: Request) {
  try {
    const user = await getApiUser(request);
    if (!user) return unauthorized();

    const body = await readBody<SearchTermsBody>(request);
    if (!body) return jsonError("Invalid request body.");

    const profileLinks = normalizeProfileLinks(body.profileLinks);
    if (!profileLinks.ok) return jsonError(profileLinks.error);
    if (profileLinks.links.length === 0) return jsonError("Add at least one profile link first.");

    const contentType = CONTENT_TYPES.find((item) => item.value === body.contentType)?.value;
    if (!contentType) return jsonError("Choose a valid content type.");

    const limited = rateLimit(`profile-search-terms:${user.uid}`, 2, 60_000);
    if (!limited.ok) {
      return jsonError(`Search terms were generated recently. Try again in ${limited.retryAfter}s.`, 429);
    }

    const model = await resolveLocalModel(user.uid);
    const result = await suggestProfileSearchTerms(
      {
        profileLinks: profileLinks.links,
        contentType,
        youtubeCategory: body.youtubeCategory?.slice(0, 80) || "People & Blogs",
        audience: body.audience?.slice(0, 80) || "General audience",
        language: body.language?.slice(0, 40) || "English",
        tone: body.tone?.slice(0, 40) || "Professional",
      },
      model,
    );

    return Response.json(result);
  } catch (error) {
    return handleRouteError(error);
  }
}
