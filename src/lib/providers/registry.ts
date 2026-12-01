import { googleTrendsRssProvider } from "./google-trends-rss";
import type { TrendProvider } from "./types";

/**
 * Provider registry. Only permitted, documented sources belong here.
 * To add a source: implement TrendProvider in a new file and append it.
 */
export const providers: TrendProvider[] = [googleTrendsRssProvider];

export const defaultProvider = providers[0];

export function getProvider(id: string | null | undefined): TrendProvider {
  if (!id) return defaultProvider;
  return providers.find((provider) => provider.id === id) ?? defaultProvider;
}

export type { TrendProvider } from "./types";
