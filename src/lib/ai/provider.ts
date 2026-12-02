/**
 * Local-only AI provider.
 *
 * Every generation runs on this server with Hugging Face transformers.js
 * (ONNX, CPU). No hosted model API is called and no API key is required.
 *
 * The model a user picked is stored in Firestore (`aiConfig/{userId}`) by the
 * Settings page; `resolveLocalModel()` reads it before each generation and
 * falls back to HF_LOCAL_MODEL.
 */
import { getStore } from "@/lib/store";

export const DEFAULT_LOCAL_MODEL = "onnx-community/Qwen3-0.6B-ONNX";

/** Deployment default, used until a user saves their own model. */
export const LOCAL_MODEL = process.env.HF_LOCAL_MODEL?.trim() || DEFAULT_LOCAL_MODEL;

export type AiProvider = "local";
export type AiModelSource = "saved" | "default";

export function getAiProvider(): AiProvider {
  return "local";
}

/** Kept for callers that branch on the provider; this build is always local. */
export function isLocalAiProvider(): boolean {
  return true;
}

export function getAiModel(): string {
  return LOCAL_MODEL;
}

export function getLocalAiModel(): string {
  return LOCAL_MODEL;
}

export function isAiConfigured(): boolean {
  return true;
}

export class AiRequestError extends Error {
  status: number | null;
  constructor(message: string, status: number | null = null) {
    super(message);
    this.name = "AiRequestError";
    this.status = status;
  }
}

/** Hugging Face repo id, e.g. `onnx-community/Qwen3-0.6B-ONNX`. */
export function isValidLocalModelId(value: string): boolean {
  const trimmed = value.trim();
  if (trimmed.length < 3 || trimmed.length > 120) return false;
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]*\/[A-Za-z0-9][A-Za-z0-9._-]*$/.test(trimmed)) return false;
  return true;
}

export async function getSavedLocalModel(userId: string): Promise<string | null> {
  try {
    const stored = await getStore().getAiModel(userId);
    return stored?.trim() || null;
  } catch {
    // A storage hiccup should not break generation; fall back to the default.
    return null;
  }
}

/** Model for this request: the user's saved choice, else the deployment default. */
export async function resolveLocalModel(userId: string | null | undefined): Promise<string> {
  if (userId) {
    const saved = await getSavedLocalModel(userId);
    if (saved) return saved;
  }
  return LOCAL_MODEL;
}

export async function getAiModelState(
  userId: string,
): Promise<{ model: string; source: AiModelSource; defaultModel: string }> {
  const saved = await getSavedLocalModel(userId);
  return {
    model: saved ?? LOCAL_MODEL,
    source: saved ? "saved" : "default",
    defaultModel: LOCAL_MODEL,
  };
}

/** Local inference is always available — there is no key or hosted quota. */
export async function hasAiAccess(_userId: string): Promise<boolean> {
  return true;
}

export interface GenerateOptions {
  system: string;
  prompt: string;
  temperature?: number;
  maxOutputTokens?: number;
  /** Overrides the deployment default for this request. */
  model?: string | null;
}

interface LocalChatMessage {
  role: string;
  content: string;
}

type LocalTextPipeline = (
  messages: LocalChatMessage[],
  options: {
    max_new_tokens: number;
    temperature: number;
    do_sample: boolean;
    return_full_text: boolean;
  },
) => Promise<{ generated_text: string | LocalChatMessage[] }[]>;

/** One loaded pipeline per model id, shared across requests in the process. */
const pipelines = new Map<string, Promise<LocalTextPipeline>>();

/** transformers.js is CPU-bound, so generations run one at a time. */
let generationQueue: Promise<void> = Promise.resolve();

function getLocalTextPipeline(model: string): Promise<LocalTextPipeline> {
  const existing = pipelines.get(model);
  if (existing) return existing;

  const loading = import("@huggingface/transformers").then(async ({ pipeline }) =>
    (await pipeline("text-generation", model, { device: "cpu", dtype: "q4f16" })) as unknown as LocalTextPipeline,
  );
  pipelines.set(model, loading);
  loading.catch(() => {
    if (pipelines.get(model) === loading) pipelines.delete(model);
  });
  return loading;
}

function extractJson(text: string): unknown {
  const cleaned = text
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/```\s*$/i, "")
    .trim();

  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start >= 0 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1));
    }
    throw new AiRequestError("The local model returned a response that was not valid JSON.");
  }
}

function messageText(generated: string | LocalChatMessage[] | undefined): string {
  if (typeof generated === "string") return generated;
  return generated?.findLast((message) => message.role === "assistant")?.content ?? "";
}

async function runLocal<T>(
  options: GenerateOptions,
  model: string,
  strict: boolean,
): Promise<{ data: T; model: string }> {
  const run = generationQueue.then(async () => {
    const generator = await getLocalTextPipeline(model).catch((error: unknown) => {
      const detail = error instanceof Error ? ` ${error.message.slice(0, 240)}` : "";
      throw new AiRequestError(`Local model ${model} failed to load.${detail}`, 503);
    });

    let output: { generated_text: string | LocalChatMessage[] }[];
    try {
      output = await generator(
        [
          {
            role: "system",
            content: strict
              ? `${options.system}\nReturn ONLY the JSON object. No prose, no markdown fences.`
              : options.system,
          },
          { role: "user", content: `${options.prompt}\n/no_think` },
        ],
        {
          max_new_tokens: Math.min(options.maxOutputTokens ?? 1024, 1024),
          temperature: options.temperature ?? 0.7,
          do_sample: (options.temperature ?? 0.7) > 0,
          return_full_text: false,
        },
      );
    } catch (error) {
      const detail = error instanceof Error ? ` ${error.message.slice(0, 240)}` : "";
      throw new AiRequestError(`Local model ${model} failed to generate a response.${detail}`, 503);
    }

    const text = messageText(output[0]?.generated_text);
    if (!text.trim()) throw new AiRequestError("The local model returned an empty response.");
    return { data: extractJson(text) as T, model };
  });

  generationQueue = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

/**
 * Generates JSON with the local model. A malformed response is retried once
 * with a stricter instruction, since small models occasionally add prose.
 */
export async function generateJson<T>(options: GenerateOptions): Promise<{ data: T; model: string }> {
  const model = options.model?.trim() || LOCAL_MODEL;
  try {
    return await runLocal<T>(options, model, false);
  } catch (error) {
    const retryable =
      error instanceof AiRequestError && /not valid JSON/i.test(error.message) && error.status === null;
    if (!retryable) throw error;
    return runLocal<T>(options, model, true);
  }
}

/** Splits a list into ordered chunks and runs each chunk concurrently. */
export async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  mapper: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let cursor = 0;

  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (cursor < items.length) {
      const index = cursor;
      cursor += 1;
      results[index] = await mapper(items[index], index);
    }
  });

  await Promise.all(workers);
  return results;
}
