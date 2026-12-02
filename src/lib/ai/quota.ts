import { AI_DAILY_LIMIT } from "@/lib/settings";
import { getStore } from "@/lib/store";
import { utcDateKey } from "@/lib/store/dates";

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

/**
 * Local inference runs on this server and costs nothing per request, so there
 * is no hosted quota to reserve. Kept as a no-op hook so call sites do not have
 * to care which provider is active.
 */
export async function consumeQuota(userId: string): Promise<QuotaState> {
  return getQuota(userId);
}
