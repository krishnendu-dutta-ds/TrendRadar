import { CONTENT_TYPES } from "@/lib/settings";
import type { ContentType, GeneratedTitle } from "@/lib/types";
import { normalizeQuery } from "@/lib/utils";
import { AiRequestError, generateJson, mapWithConcurrency } from "./provider";

export interface TitleRequest {
  keyword: string;
  secondaryKeyword?: string | null;
  contentType: ContentType;
  audience?: string;
  language?: string;
  tone?: string;
  geo: string;
  category?: string;
  contextTitles?: string[];
}

export interface TitleResult {
  titles: GeneratedTitle[];
  searchIntent: string;
  description: string;
  relatedKeywords: string[];
  contentAngle: string;
  model: string;
}

export interface YoutubeSeoPack {
  description: string;
  tags: string[];
  hashtags: string[];
  openingHook: string;
  model: string;
}

const SYSTEM = `You are a senior SEO content strategist and headline copywriter.
You write clear, specific YouTube titles that match real search intent and invite clicks without misleading viewers.
Rules:
- Never promise rankings, traffic numbers, or guaranteed results.
- Never invent facts, dates, statistics or quotes about the news.
- Prefer concrete, benefit-led phrasing over vague hype.
- Write for an international audience. Do not name or assume a country, region, local currency, or local law unless it is explicitly requested in the keywords or target audience.
- Respect the requested language, tone and content type.
- Return ONLY valid JSON matching the requested schema.`;

function titlePrompt(request: TitleRequest): string {
  const context =
    request.contextTitles && request.contextTitles.length > 0
      ? `\nRetrieved related trend context (background only; do not copy or infer a target location from it):\n- ${request.contextTitles.slice(0, 4).join("\n- ")}`
      : "";

  return `Generate exactly 10 YouTube video title options for the topic below.

Keyword: "${request.keyword}"
${request.secondaryKeyword ? `Secondary keyword: "${request.secondaryKeyword}"\n` : ""}
Category: ${request.category ?? "general"}
Target audience: ${request.audience || "General audience"}
Language: ${request.language || "English"}
Tone: ${request.tone || "Professional"}${context}

Return JSON in this exact shape:
{
  "titles": [
    {
      "text": "the title",
      "keywordRelevance": 0-100,
      "qualityScore": 0-100,
      "intent": "informational | commercial | navigational | transactional, plus 4-8 words on the reader's goal"
    }
  ],
  "searchIntent": "2-3 sentences describing what people searching this keyword most likely want",
  "description": "A concise draft YouTube video description (max 500 characters)",
  "relatedKeywords": ["6-8 realistic related search terms"],
  "contentAngle": "2-3 sentences recommending the angle that would make this content stand out"
}

notes:
- keywordRelevance scores how directly the title targets the main keyword (be strict).
- qualityScore is your own editorial heuristic for clarity, specificity and click-worthiness. It is NOT a search ranking prediction.
- Keep each title under 70 characters where the content type allows it.`;
}

export async function generateYoutubeSeoPack(
  input: {
    keyword: string;
    title: string;
    audience: string;
    language: string;
    tone: string;
  },
  modelId?: string | null,
  reviewLocally = false,
): Promise<YoutubeSeoPack> {
  const generated = await generateJson<unknown>({
    system: `You are a YouTube SEO editor. Create accurate, useful metadata for the exact video title supplied.
Do not claim that metadata guarantees views, virality, or a particular search position.
Do not add country-specific details unless present in the keyword or title. Return only valid JSON.`,
    prompt: `Main search keyword: "${input.keyword}"
Selected YouTube title (keep this exact title): "${input.title}"
Target audience: ${input.audience || "General audience"}
Language: ${input.language || "English"}
Tone: ${input.tone || "Professional"}

Create a YouTube publishing pack based on that exact title and keyword. The description must accurately match the title, naturally include the keyword, and avoid keyword stuffing. Provide 8-12 concise search tags (plain phrases, no #), 3-5 relevant hashtags (include #), and one compelling 1-2 sentence opening hook for the video.

Return JSON:
{
  "description": "YouTube description, around 2-4 short sentences",
  "tags": ["tag phrase"],
  "hashtags": ["#hashtag"],
  "openingHook": "spoken opening hook"
}`,
    temperature: 0.65,
    maxOutputTokens: 700,
    model: modelId,
  });

  let data = generated.data;
  let model = generated.model;
  if (reviewLocally) {
    const review = await generateJson<unknown>({
      system: "Review and improve YouTube metadata for clarity, search relevance, and viewer appeal. Preserve truthfulness and the selected title. Return only valid JSON.",
      prompt: `Improve this YouTube publishing pack for the exact selected title and main keyword. Preserve the title's meaning, avoid keyword stuffing, and do not claim guaranteed views or ranking.
Keyword: "${input.keyword}"
Selected title: "${input.title}"
Current pack:
${JSON.stringify(data)}

Return the complete revised object with this exact shape:
{"description":"...","tags":["8-12 concise plain search phrases"],"hashtags":["3-5 relevant hashtags beginning with #"],"openingHook":"a compelling 1-2 sentence spoken hook"}`,
      temperature: 0.35,
      maxOutputTokens: 700,
      model: modelId,
    });
    data = review.data;
    model = review.model;
  }

  if (!data || typeof data !== "object") {
    throw new AiRequestError("The model returned an invalid YouTube SEO pack.");
  }
  const payload = data as Record<string, unknown>;
  const description = asString(payload.description);
  const openingHook = asString(payload.openingHook);
  const tags = asStringArray(payload.tags, 12);
  const hashtags = asStringArray(payload.hashtags, 5)
    .map((tag) => tag.startsWith("#") ? tag : `#${tag.replace(/\s+/g, "")}`);

  if (!description || !openingHook || tags.length === 0 || hashtags.length === 0) {
    throw new AiRequestError("The model did not return a complete YouTube SEO pack. Please try again.");
  }

  return { description, tags, hashtags, openingHook, model };
}

function clampScore(value: unknown, fallback: number): number {
  const numeric = typeof value === "number" ? value : Number.parseFloat(String(value ?? ""));
  if (!Number.isFinite(numeric)) return fallback;
  return Math.max(0, Math.min(100, Math.round(numeric)));
}

function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" && value.trim() ? value.trim() : fallback;
}

function asStringArray(value: unknown, max = 10): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => (typeof item === "string" ? item.trim() : ""))
    .filter(Boolean)
    .slice(0, max);
}

function isValidContentType(value: unknown): value is ContentType {
  return CONTENT_TYPES.some((item) => item.value === value);
}

function normalize(raw: unknown, request: TitleRequest): Omit<TitleResult, "model"> {
  if (!raw || typeof raw !== "object") {
    throw new AiRequestError("The local model returned an unexpected response shape.");
  }
  const payload = raw as Record<string, unknown>;
  const rawTitles = Array.isArray(payload.titles) ? payload.titles : [];

  const titles: GeneratedTitle[] = rawTitles
    .map((entry) => {
      if (!entry || typeof entry !== "object") return null;
      const item = entry as Record<string, unknown>;
      const text = asString(item.text);
      if (!text) return null;
      return {
        text,
        contentType: isValidContentType(item.contentType) ? item.contentType : request.contentType,
        keywordRelevance: clampScore(item.keywordRelevance, 70),
        qualityScore: clampScore(item.qualityScore, 70),
        intent: asString(item.intent, "Informational"),
      };
    })
    .filter((entry): entry is GeneratedTitle => entry !== null)
    .slice(0, 10);

  if (titles.length === 0) {
    throw new AiRequestError("The local model did not return any usable titles. Try regenerating.");
  }

  return {
    titles,
    searchIntent: asString(payload.searchIntent, "Search intent was not returned by the model."),
    description: asString(payload.description),
    relatedKeywords: asStringArray(payload.relatedKeywords, 8),
    contentAngle: asString(payload.contentAngle, "Content angle was not returned by the model."),
  };
}

export async function generateTitles(request: TitleRequest, model?: string | null): Promise<TitleResult> {
  const first = await generateJson<unknown>({
    system: SYSTEM,
    prompt: titlePrompt(request),
    temperature: 0.8,
    maxOutputTokens: 2048,
    model,
  });

  let result = normalize(first.data, request);

  if (result.titles.length < 10) {
    const missing = 10 - result.titles.length;
    const existingTitles = result.titles.map((title) => `- ${title.text}`).join("\n");
    const retry = await generateJson<unknown>({
      system: SYSTEM,
      prompt: `${titlePrompt(request)}\n\nReturn exactly ${missing} additional distinct titles as JSON. Do not repeat or closely rephrase these existing titles:\n${existingTitles}\nReturn only the titles array; no other fields are needed.`,
      temperature: 0.9,
      maxOutputTokens: 768,
      model,
    });
    const second = normalize(retry.data, request);
    const seen = new Set(result.titles.map((title) => title.text.toLowerCase()));
    const merged = [...result.titles];
    for (const title of second.titles) {
      if (merged.length >= 10) break;
      if (seen.has(title.text.toLowerCase())) continue;
      merged.push(title);
      seen.add(title.text.toLowerCase());
    }
    result = { ...result, titles: merged };
  }

  const review = await generateJson<unknown>({
    system: "You are a YouTube title editor. Improve titles for clarity, specificity, and honest viewer appeal. Never invent claims. Return only valid JSON.",
    prompt: `Review these YouTube title suggestions for the keyword "${request.keyword}" and improve wording for search relevance and viewer interest. Keep them accurate, non-misleading, under 70 characters where possible, and internationally applicable unless the keyword itself specifies a place. Keep exactly ${result.titles.length} distinct options and preserve their intended meaning.
Titles:
${JSON.stringify(result.titles.map((title) => title.text))}

Return only JSON in this shape:
{"titles":["revised title 1","revised title 2"]}`,
    temperature: 0.35,
    maxOutputTokens: 900,
  });
  if (!review.data || typeof review.data !== "object" || !Array.isArray((review.data as Record<string, unknown>).titles)) {
    throw new AiRequestError("The local Qwen title review returned an invalid response.");
  }
  const reviewedTitles = (review.data as { titles: unknown[] }).titles
    .map((item) => typeof item === "string" ? item.trim() : asString((item as Record<string, unknown> | null)?.text))
    .filter(Boolean);
  if (reviewedTitles.length !== result.titles.length) {
    throw new AiRequestError("The local Qwen review did not return the full title list. Please regenerate.");
  }
  result = {
    ...result,
    titles: result.titles.map((title, index) => ({ ...title, text: reviewedTitles[index] })),
  };

  return { ...result, model: first.model };
}

const QUICK_YOUTUBE_SYSTEM = `You write YouTube titles for trending search keywords.
Rules:
- Never invent facts, dates, statistics or quotes about the news.
- Never promise views, virality, or a particular search ranking.
- Stay internationally applicable: do not assume a country, region, currency or law unless the keyword names one.
- Return ONLY valid JSON.`;

export interface QuickYoutubeTitlesResult {
  titles: { text: string; qualityScore: number }[];
  opportunity: string;
  angle: string;
  relatedKeywords: string[];
  model: string;
}

/**
 * One model pass per keyword: a few YouTube titles plus the editorial angle.
 * Used by the worldwide table action, so it stays fast enough to complete for
 * a handful of keywords in a single request.
 */
export async function generateQuickYoutubeTitles(
  input: { keyword: string; category?: string; contextTitles?: string[] },
  model?: string | null,
): Promise<QuickYoutubeTitlesResult> {
  const context =
    input.contextTitles && input.contextTitles.length > 0
      ? `\nRelated stored headlines (background only; do not copy them):\n- ${input.contextTitles.slice(0, 2).join("\n- ")}`
      : "";

  const { data, model: usedModel } = await generateJson<unknown>({
    system: QUICK_YOUTUBE_SYSTEM,
    prompt: `Trending search keyword: "${input.keyword}"
Category: ${input.category ?? "general"}${context}

Write exactly 3 YouTube video title options for this exact keyword, aimed at a worldwide audience.
Each title MUST contain the keyword "${input.keyword}" verbatim. Never change, translate or drop the keyword; if you cannot use it, return an empty titles array.

Return JSON:
{
  "titles": [
    { "text": "YouTube title under 70 characters", "qualityScore": 0-100 }
  ],
  "opportunity": "1-2 sentences on the content opportunity behind this search",
  "angle": "1-2 sentences on an angle that would differentiate the video",
  "relatedKeywords": ["5-8 realistic related search keywords"]
}
qualityScore is your own editorial estimate of clarity and click-worthiness. It is NOT a ranking prediction.`,
    temperature: 0.75,
    maxOutputTokens: 700,
    model,
  });

  if (!data || typeof data !== "object") {
    throw new AiRequestError("The local model returned an invalid YouTube title response.");
  }
  const payload = data as Record<string, unknown>;
  const rawTitles = Array.isArray(payload.titles) ? payload.titles : [];
  const titles = rawTitles
    .map((entry) => {
      if (!entry || typeof entry !== "object") return null;
      const item = entry as Record<string, unknown>;
      const text = asString(item.text);
      if (!text) return null;
      return { text, qualityScore: clampScore(item.qualityScore, 70) };
    })
    .filter((entry): entry is { text: string; qualityScore: number } => entry !== null)
    .slice(0, 3);

  const opportunity = asString(payload.opportunity);
  const angle = asString(payload.angle);
  const relatedKeywords = asStringArray(payload.relatedKeywords, 8);

  // Drop titles that ignore the keyword: the local model can drift off-topic
  // on multilingual keywords, and an unrelated title is worse than none.
  const needle = normalizeQuery(input.keyword);
  const relevant = titles.filter((title) => normalizeQuery(title.text).includes(needle));

  // Reject titles that invent a year the keyword or context never mentioned
  // (the small model likes adding stale "2023 Edition" style claims).
  const contextYears = new Set(
    `${input.keyword} ${(input.contextTitles ?? []).join(" ")}`.match(/\b(19|20)\d{2}\b/g) ?? [],
  );
  const grounded = relevant.filter((title) =>
    (title.text.match(/\b(19|20)\d{2}\b/g) ?? []).every((year) => contextYears.has(year)),
  );

  if (grounded.length === 0 || !opportunity || !angle) {
    throw new AiRequestError(
      `The local model did not return titles containing "${input.keyword}". Try a more specific keyword or a larger local model.`,
    );
  }

  return { titles: grounded, opportunity, angle, relatedKeywords, model: usedModel };
}

/** Generates daily content ideas (5 titles) for many keywords with concurrency. */
export interface IdeaRequest {
  keyword: string;
  geo: string;
  countryName: string;
  category: string;
  contextTitles: string[];
}

export interface IdeaResult {
  opportunity: string;
  angle: string;
  titles: { contentType: ContentType; text: string; qualityScore: number }[];
  model: string;
}

const IDEA_TYPES: ContentType[] = ["seo_blog", "youtube", "social", "news_headline", "marketing"];

const IDEA_SYSTEM = `You are an editorial planner for a search trends intelligence product.
For each trending keyword you propose one content opportunity and five titles, one per channel.
Never invent facts or statistics. Do not promise search rankings. Return ONLY valid JSON.`;

function ideaPrompt(request: IdeaRequest): string {
  return `Trending keyword: "${request.keyword}"
Country: ${request.countryName}
Category: ${request.category}
Related headlines and stored trend context (background only):
- ${request.contextTitles.slice(0, 3).join("\n- ") || "none provided"}

Return JSON:
{
  "opportunity": "2-3 sentences explaining the content opportunity and who it serves",
  "angle": "1-2 sentences on the angle that would differentiate the content",
  "titles": [
    { "contentType": "seo_blog", "text": "...", "qualityScore": 0-100 },
    { "contentType": "youtube", "text": "...", "qualityScore": 0-100 },
    { "contentType": "social", "text": "...", "qualityScore": 0-100 },
    { "contentType": "news_headline", "text": "...", "qualityScore": 0-100 },
    { "contentType": "marketing", "text": "...", "qualityScore": 0-100 }
  ]
}
qualityScore is an editorial heuristic, not a ranking prediction.`;
}

function normalizeIdea(raw: unknown): Omit<IdeaResult, "model"> {
  if (!raw || typeof raw !== "object") throw new AiRequestError("Unexpected idea response.");
  const payload = raw as Record<string, unknown>;
  const rawTitles = Array.isArray(payload.titles) ? payload.titles : [];

  const titles = rawTitles
    .map((entry) => {
      if (!entry || typeof entry !== "object") return null;
      const item = entry as Record<string, unknown>;
      const text = asString(item.text);
      if (!text) return null;
      const contentType = isValidContentType(item.contentType) ? item.contentType : "seo_blog";
      return { contentType, text, qualityScore: clampScore(item.qualityScore, 70) };
    })
    .filter((entry): entry is IdeaResult["titles"][number] => entry !== null);

  if (titles.length === 0 || !asString(payload.opportunity)) {
    throw new AiRequestError("The local model did not return a usable content idea.");
  }

  return {
    opportunity: asString(payload.opportunity),
    angle: asString(payload.angle, "No angle returned."),
    titles: titles.slice(0, 5),
  };
}

export async function generateContentIdea(request: IdeaRequest, model?: string | null): Promise<IdeaResult> {
  const { data, model: usedModel } = await generateJson<unknown>({
    system: IDEA_SYSTEM,
    prompt: ideaPrompt(request),
    temperature: 0.75,
    maxOutputTokens: 1024,
    model,
  });
  return { ...normalizeIdea(data), model: usedModel };
}

/** Generates ideas for a batch of keywords with bounded concurrency. */
export async function generateIdeasBatch(
  requests: IdeaRequest[],
  concurrency = 3,
  model?: string | null,
): Promise<{ results: { request: IdeaRequest; result: IdeaResult }[]; errors: string[] }> {
  const errors: string[] = [];
  const results: { request: IdeaRequest; result: IdeaResult }[] = [];

  await mapWithConcurrency(requests, concurrency, async (request) => {
    try {
      const result = await generateContentIdea(request, model);
      results.push({ request, result });
    } catch (error) {
      errors.push(`${request.keyword}: ${error instanceof Error ? error.message : "unknown error"}`);
    }
  });

  return { results, errors };
}

export { IDEA_TYPES };
