import { AiRequestError, generateJson } from "./provider";

/**
 * Translates a trending keyword from whatever language the source feed uses
 * into plain English for display on keyword pages.
 *
 * Uses the same local, offline model as the title and insight generators, so no
 * hosted translation or API key is involved. Keywords are already English when
 * the local model echoes the input back unchanged.
 */
export async function translateKeywordToEnglish(
  keyword: string,
  model?: string | null,
): Promise<{ english: string; model: string }> {
  const { data, model: usedModel } = await generateJson<unknown>({
    system: `You are a keyword translator. Translate the given search keyword into clear, natural English.\nRules:\n- Keep the meaning identical. Do not add facts, dates or statistics.\n- Keep recognizable proper nouns (people, brands, places) in their usual English form.\n- Return ONLY valid JSON in this exact shape:\n{"english":"the translated keyword in English"}`,
    prompt: `Search keyword in another language: "${keyword}"\n\nReturn only the JSON object.`,
    temperature: 0.1,
    maxOutputTokens: 160,
    model,
  });

  if (!data || typeof data !== "object") {
    throw new AiRequestError("The local model returned an unexpected translation response.");
  }
  const payload = data as Record<string, unknown>;
  const english =
    typeof payload.english === "string" ? payload.english.trim().replace(/\s+/g, " ").replace(/^"|"$/g, "") : "";
  if (!english || english.length > 120) {
    throw new AiRequestError("The local model did not return a usable English translation.");
  }

  return { english, model: usedModel };
}
