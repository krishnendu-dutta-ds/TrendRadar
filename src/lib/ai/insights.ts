import type { AiInsight, Trend } from "@/lib/types";
import { AiRequestError, generateJson } from "./provider";

export type InsightDraft = Omit<AiInsight, "id" | "userId" | "createdAt" | "model" | "trendId" | "keyword" | "geo" | "category" | "status">;

const SYSTEM = `You are a market research analyst who explains why search topics are trending and what content or business opportunities they create.
Rules:
- Do not invent facts, dates, statistics, quotes or events. If the provided context does not explain the trend, say that clearly instead of guessing.
- Be concrete and useful for a content marketer.
- No promises about rankings, traffic or revenue.
- Return ONLY valid JSON matching the requested schema.`;

function prompt(trend: Trend, relatedContext: string[]): string {
  const headlines = trend.news.map((item) => `- ${item.title} (${item.source})`).join("\n") || "- none provided";
  const related = relatedContext.length > 0 ? `\nSimilar stored trend context (background only):\n- ${relatedContext.join("\n- ")}` : "";
  return `Analyse this trending search keyword.

Keyword: "${trend.query}"
Country: ${trend.country} (${trend.geo})
Category: ${trend.category}
Provider rank in feed: ${trend.rank}
Provider approximate traffic label: ${trend.approxTrafficLabel ?? "not provided"}
TrendRadar classification: ${trend.status}
Observations collected: ${trend.observations}
Growth in approximate traffic vs earlier observations: ${trend.growthPct === null ? "not available" : `${trend.growthPct.toFixed(1)}%`}
Related headlines:
${headlines}${related}

Return JSON:
{
  "meaning": "1-2 sentences explaining what this keyword refers to",
  "whyTrending": "2-3 sentences on likely reasons it is trending, grounded only in the provided context. If the context is insufficient, say so explicitly.",
  "audience": "Who is searching for this and what they want",
  "contentOpportunity": "2-3 sentences on the content opportunity, with a specific angle",
  "contentFormats": ["4-6 formats such as explainer video, comparison post, FAQ"],
  "relatedTopics": ["5-8 adjacent topics worth covering"],
  "businessOpportunity": "2-3 sentences on commercial or product opportunities"
}`;
}

function text(value: unknown, fallback: string): string {
  return typeof value === "string" && value.trim() ? value.trim() : fallback;
}

function list(value: unknown, max: number): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => (typeof item === "string" ? item.trim() : ""))
    .filter(Boolean)
    .slice(0, max);
}

export async function generateInsight(
  trend: Trend,
  model?: string | null,
  relatedContext: string[] = [],
): Promise<InsightDraft & { model: string }> {
  const { data, model: usedModel } = await generateJson<unknown>({
    system: SYSTEM,
    prompt: prompt(trend, relatedContext),
    temperature: 0.6,
    maxOutputTokens: 1600,
    model,
  });

  if (!data || typeof data !== "object") {
    throw new AiRequestError("The local model returned an unexpected insight response.");
  }
  const payload = data as Record<string, unknown>;

  const insufficient = trend.observations < 3;
  const whyTrending = text(
    payload.whyTrending,
    "The model did not return an explanation for this trend.",
  );

  return {
    meaning: text(payload.meaning, "No definition returned."),
    whyTrending: insufficient
      ? `Insufficient data: only ${trend.observations} observation${trend.observations === 1 ? "" : "s"} collected so far, so the reason this is trending cannot be established from TrendRadar's data. The model's context-based reading: ${whyTrending}`
      : whyTrending,
    audience: text(payload.audience, "Audience not returned."),
    contentOpportunity: text(payload.contentOpportunity, "Content opportunity not returned."),
    contentFormats: list(payload.contentFormats, 6),
    relatedTopics: list(payload.relatedTopics, 8),
    businessOpportunity: text(payload.businessOpportunity, "Business opportunity not returned."),
    model: usedModel,
  };
}
