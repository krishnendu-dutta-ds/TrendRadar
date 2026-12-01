import { AI_DAILY_LIMIT } from "@/lib/settings";
import { getStore } from "@/lib/store";
import { utcDateKey } from "@/lib/store/dates";
import { AiQuotaError, isLocalAiProvider } from "./gemini";

export interface QuotaState {
  used: number;
  limit: number;
  remaining: number;
  date: string;
}

export async function getQuota(userId: string): Promise<QuotaState> {
  const store = getStore();
  const date = utcDateKey();
  const used = await store.getUsage(userId, date);
  return { used, limit: AI_DAILY_LIMIT, remaining: Math.max(0, AI_DAILY_LIMIT - used), date };
}

/** Reserves one AI request for today or throws when the daily limit is spent. */
export async function consumeQuota(userId: string): Promise<QuotaState> {
  if (isLocalAiProvider()) return getQuota(userId);

  return consumeHostedQuota(userId);
}

/** Reserves a hosted-model request even when the app's default provider is local. */
export async function consumeHostedQuota(userId: string): Promise<QuotaState> {
  const store = getStore();
  const date = utcDateKey();
  const used = await store.getUsage(userId, date);
  if (used >= AI_DAILY_LIMIT) throw new AiQuotaError(AI_DAILY_LIMIT);
  const next = await store.incrementUsage(userId, date);
  return {
    used: next,
    limit: AI_DAILY_LIMIT,
    remaining: Math.max(0, AI_DAILY_LIMIT - next),
    date,
  };
}
