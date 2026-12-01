/** Shared server-side generation client: local Hugging Face inference by default, optional Gemini REST. */
import { getStore } from "@/lib/store";

const DEFAULT_GEMINI_MODEL = "gemini-3.8-flash";
const DEFAULT_LOCAL_MODEL = "onnx-community/Qwen3-0.6B-ONNX";
const LOCAL_MODEL = process.env.HF_LOCAL_MODEL?.trim() || DEFAULT_LOCAL_MODEL;
const AI_PROVIDER = process.env.AI_PROVIDER?.trim().toLowerCase() === "gemini" ? "gemini" : "local";

export const GEMINI_MODEL = process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;

export type AiProvider = "local" | "gemini";

export function getAiProvider(): AiProvider {
  return AI_PROVIDER;
}

export function isLocalAiProvider(): boolean {
  return AI_PROVIDER === "local";
}

export function getAiModel(): string {
  return isLocalAiProvider() ? LOCAL_MODEL : GEMINI_MODEL;
}

export function getLocalAiModel(): string {
  return LOCAL_MODEL;
}

/**
 * Ordered preferences used if the configured model has been retired. Google
 * renames and retires Gemini models; rather than failing a user's generation,
 * we ask the API which models the key can use and retry once.
 */
const MODEL_CANDIDATES = [
  "gemini-3.8-flash",
  "gemini-3-flash",
  "gemini-2.5-flash",
  "gemini-2.5-flash-lite",
  "gemini-2.0-flash",
];

/** Per-key resolved model, so discovery runs at most once per process. */
const resolvedModels = new Map<string, string>();

function modelCacheKey(apiKey: string): string {
  // Never store a full key as a map key.
  return `${apiKey.slice(0, 6)}:${apiKey.slice(-4)}`;
}

function stripModelPrefix(name: string): string {
  return name.replace(/^models\//, "");
}

/** Picks a generateContent-capable model the key can actually use. */
async function discoverModel(apiKey: string, exclude: string[]): Promise<string | null> {
  const cached = resolvedModels.get(modelCacheKey(apiKey));
  if (cached && !exclude.includes(cached)) return cached;

  try {
    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000",
      {
        headers: { "x-goog-api-key": apiKey },
        cache: "no-store",
        signal: AbortSignal.timeout(15_000),
      },
    );
    if (!response.ok) return null;

    const payload = (await response.json()) as {
      models?: { name?: string; supportedGenerationMethods?: string[] }[];
    };

    const available = (payload.models ?? [])
      .filter((model) =>
        Array.isArray(model.supportedGenerationMethods) &&
        model.supportedGenerationMethods.includes("generateContent"),
      )
      .map((model) => stripModelPrefix(model.name ?? ""))
      .filter((name) => Boolean(name) && !/(?:tts|audio|transcribe|embedding)/i.test(name));

    if (available.length === 0) return null;

    const preferred =
      MODEL_CANDIDATES.find((name) => available.includes(name) && !exclude.includes(name)) ??
      available.find((name) => /flash/i.test(name) && !exclude.includes(name)) ??
      available.find((name) => !exclude.includes(name));

    if (!preferred) return null;
    resolvedModels.set(modelCacheKey(apiKey), preferred);
    return preferred;
  } catch {
    return null;
  }
}

export class AiNotConfiguredError extends Error {
  constructor() {
    super("No Gemini API key is configured. Set AI_PROVIDER=gemini and provide a Gemini API key.");
    this.name = "AiNotConfiguredError";
  }
}

export class AiRequestError extends Error {
  status: number | null;
  constructor(message: string, status: number | null = null) {
    super(message);
    this.name = "AiRequestError";
    this.status = status;
  }
}

export class AiQuotaError extends Error {
  limit: number;
  constructor(limit: number) {
    super(`Daily AI limit reached (${limit} requests). Try again tomorrow.`);
    this.name = "AiQuotaError";
    this.limit = limit;
  }
}

export type AiKeySource = "user" | "server" | "local" | "none";

export function serverGeminiKey(): string | null {
  return process.env.GEMINI_API_KEY?.trim() || null;
}

/** Deployment-wide key only. Prefer resolveGeminiKey() for per-user requests. */
export function isAiConfigured(): boolean {
  return isLocalAiProvider() || Boolean(serverGeminiKey());
}

/** Shows only the first and last few characters of a key. */
export function maskAiKey(key: string): string {
  const trimmed = key.trim();
  if (trimmed.length <= 10) return "••••••";
  return `${trimmed.slice(0, 4)}…${trimmed.slice(-4)}`;
}

export async function getUserGeminiKey(userId: string): Promise<string | null> {
  try {
    const stored = await getStore().getAiKey(userId);
    return stored?.trim() || null;
  } catch {
    // A storage hiccup should not make the whole page fail; fall back to the
    // server key (if any) and let AI calls surface the real error.
    return null;
  }
}

/** Effective key for a user: their saved key first, then the server key. */
export async function resolveGeminiKey(userId: string | null | undefined): Promise<string | null> {
  if (userId) {
    const userKey = await getUserGeminiKey(userId);
    if (userKey) return userKey;
  }
  return serverGeminiKey();
}

export async function getAiKeyState(userId: string): Promise<{ source: AiKeySource; hint: string | null }> {
  const userKey = await getUserGeminiKey(userId);
  if (userKey) return { source: "user", hint: maskAiKey(userKey) };
  const server = serverGeminiKey();
  if (server) return { source: "server", hint: maskAiKey(server) };
  if (isLocalAiProvider()) return { source: "local", hint: LOCAL_MODEL };
  return { source: "none", hint: null };
}

export async function hasAiAccess(userId: string): Promise<boolean> {
  return isLocalAiProvider() || Boolean(await resolveGeminiKey(userId));
}

/**
 * Confirms a key is accepted by Google before it is stored. Uses the models
 * list endpoint so validation costs no generation quota.
 */
export async function validateGeminiKey(apiKey: string): Promise<void> {
  const key = apiKey.trim();
  if (key.length < 20 || key.length > 200 || /\s/.test(key)) {
    throw new AiRequestError("That does not look like a valid Gemini API key.", 400);
  }

  let response: Response;
  try {
    response = await fetch("https://generativelanguage.googleapis.com/v1beta/models?pageSize=1", {
      headers: { "x-goog-api-key": key },
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    throw new AiRequestError("Could not reach Google to verify the key. Check your connection and try again.");
  }

  if (response.ok) return;

  if (response.status === 400 || response.status === 401 || response.status === 403) {
    throw new AiRequestError("Google rejected that API key. Check it in Google AI Studio and try again.", 400);
  }
  if (response.status === 429) {
    throw new AiRequestError("Google is rate-limiting key verification right now. Try again in a minute.", 429);
  }
  throw new AiRequestError(`Google could not verify the key (status ${response.status}). Try again later.`);
}

interface GenerateOptions {
  system: string;
  prompt: string;
  provider?: AiProvider;
  temperature?: number;
  maxOutputTokens?: number;
  /** Retry once automatically on rate limits / transient upstream errors. */
  retries?: number;
  /** Explicit key (user's saved key). Falls back to GEMINI_API_KEY. */
  apiKey?: string | null;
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
    throw new AiRequestError("The model returned a response that was not valid JSON.");
  }
}

interface LocalChatMessage {
  role: string;
  content: string;
}

type LocalTextPipeline = (
  messages: LocalChatMessage[],
  options: { max_new_tokens: number; temperature: number; do_sample: boolean; return_full_text: boolean },
) => Promise<{ generated_text: string | LocalChatMessage[] }[]>;

let localPipelinePromise: Promise<LocalTextPipeline> | null = null;
let localGenerationQueue: Promise<void> = Promise.resolve();

async function getLocalTextPipeline(): Promise<LocalTextPipeline> {
  if (!localPipelinePromise) {
    const loading = import("@huggingface/transformers").then(async ({ pipeline }) =>
      (await pipeline("text-generation", LOCAL_MODEL, { device: "cpu", dtype: "q4f16" })) as unknown as LocalTextPipeline,
    );
    localPipelinePromise = loading;
    loading.catch(() => {
      if (localPipelinePromise === loading) localPipelinePromise = null;
    });
  }
  return localPipelinePromise;
}

async function generateLocalJson<T>(options: GenerateOptions): Promise<{ data: T; model: string }> {
  const run = localGenerationQueue.then(async () => {
    let output: { generated_text: string | LocalChatMessage[] }[];
    try {
      const generator = await getLocalTextPipeline();
      output = await generator(
        [
          { role: "system", content: options.system },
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
      throw new AiRequestError(`Local Hugging Face model ${LOCAL_MODEL} failed to load or generate.${detail}`, 503);
    }

    const generated = output[0]?.generated_text;
    const text = typeof generated === "string"
      ? generated
      : generated?.findLast((message) => message.role === "assistant")?.content;
    if (!text?.trim()) throw new AiRequestError("The local model returned an empty response.");
    return { data: extractJson(text) as T, model: LOCAL_MODEL };
  });

  localGenerationQueue = run.then(() => undefined, () => undefined);
  return run;
}

export async function generateJson<T>(options: GenerateOptions): Promise<{ data: T; model: string }> {
  if ((options.provider ?? AI_PROVIDER) === "local") return generateLocalJson<T>(options);

  const apiKey = options.apiKey?.trim() || serverGeminiKey();
  if (!apiKey) throw new AiNotConfiguredError();

  const retries = options.retries ?? 1;
  let attempts = 0;
  let model = GEMINI_MODEL;
  const triedModels = new Set<string>();
  let lastError: unknown = null;

  while (attempts <= retries) {
    triedModels.add(model);

    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": apiKey,
          },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: options.system }] },
            contents: [{ role: "user", parts: [{ text: options.prompt }] }],
            generationConfig: {
              temperature: options.temperature ?? 0.7,
              maxOutputTokens: options.maxOutputTokens ?? 4096,
              responseMimeType: "application/json",
            },
          }),
          cache: "no-store",
          signal: AbortSignal.timeout(45_000),
        },
      );

      if (!response.ok) {
        let detail = "";
        try {
          const body = (await response.json()) as { error?: { message?: string } };
          detail = body.error?.message ?? "";
        } catch {
          // ignore body parse failures
        }

        // A retired or renamed model is recoverable: discover a usable one and
        // retry without consuming a retry or surfacing a confusing error.
        const modelUnavailable =
          response.status === 404 || /model[^.]*?(not found|no longer available|not supported|deprecated)/i.test(detail);
        if (modelUnavailable && triedModels.size < 4) {
          const next = await discoverModel(apiKey, [...triedModels]);
          if (next) {
            model = next;
            continue;
          }
        }

        if (response.status === 429 || response.status === 503 || response.status >= 500) {
          if (response.status === 503 && triedModels.size < 4) {
            const next = await discoverModel(apiKey, [...triedModels]);
            if (next) {
              model = next;
              continue;
            }
          }

          lastError = new AiRequestError(
            response.status === 429
              ? "Gemini rate limit reached. Please retry in a moment."
              : "Gemini is temporarily unavailable.",
            response.status,
          );
          if (attempts < retries) {
            attempts += 1;
            await new Promise((resolve) => setTimeout(resolve, 2000 * attempts));
            continue;
          }
          throw lastError;
        }

        if (
          response.status === 401 ||
          response.status === 403 ||
          (response.status === 400 && /api.?key|key.?invalid|invalid.?key/i.test(detail))
        ) {
          throw new AiRequestError(
            "Gemini rejected the API key. Update it in Settings → Gemini API key.",
            response.status,
          );
        }

        if (response.status === 400) {
          throw new AiRequestError(
            detail ? `Gemini rejected the request: ${detail}` : "Gemini rejected the request. Check the model settings.",
            response.status,
          );
        }

        throw new AiRequestError(
          detail
            ? `Gemini request failed: ${detail}`
            : `Gemini request failed with status ${response.status}.`,
          response.status,
        );
      }

      const payload = (await response.json()) as {
        candidates?: { content?: { parts?: { text?: string }[] }; finishReason?: string }[];
        promptFeedback?: { blockReason?: string };
      };

      if (payload.promptFeedback?.blockReason) {
        throw new AiRequestError(
          `Gemini blocked this request (${payload.promptFeedback.blockReason}). Try different wording.`,
        );
      }

      const candidate = payload.candidates?.[0];
      const text = candidate?.content?.parts?.map((part) => part.text ?? "").join("") ?? "";
      if (!text.trim()) {
        throw new AiRequestError(
          candidate?.finishReason === "MAX_TOKENS"
            ? "Gemini response was cut off. Try again with a shorter prompt."
            : "Gemini returned an empty response.",
        );
      }

      return { data: extractJson(text) as T, model };
    } catch (error) {
      lastError = error;
      const retryable =
        error instanceof AiRequestError ? error.status === 429 || (error.status ?? 0) >= 500 : false;
      if (!retryable || attempts >= retries) throw error;
      attempts += 1;
      await new Promise((resolve) => setTimeout(resolve, 2000 * attempts));
    }
  }

  throw lastError instanceof Error ? lastError : new AiRequestError("Gemini request failed.");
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
