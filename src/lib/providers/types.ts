export interface ProviderNewsItem {
  title: string;
  url: string;
  source: string;
  picture?: string;
}

export interface ProviderTrendItem {
  query: string;
  rank: number;
  /** Numeric value parsed from the provider's label, e.g. "5000+" -> 5000. */
  approxTraffic: number | null;
  /** The provider's original label, shown verbatim in the UI. */
  approxTrafficLabel: string | null;
  news: ProviderNewsItem[];
  relatedQueries: string[];
  picture: string | null;
  sourceUpdatedAt: string | null;
  categoryHint: string | null;
}

export interface ProviderResult {
  provider: string;
  providerLabel: string;
  geo: string;
  sourceUrl: string;
  sourceUpdatedAt: string | null;
  items: ProviderTrendItem[];
  warnings: string[];
}

/**
 * Every data source implements this interface. Adding a source means adding a
 * file that returns ProviderResult and registering it in ./registry.ts; the
 * collector, storage layer and UI are source agnostic.
 */
export interface TrendProvider {
  id: string;
  label: string;
  /** Human-readable attribution shown in the UI. */
  attribution: string;
  supportsGeo(geo: string): boolean;
  fetchTrending(geo: string, signal?: AbortSignal): Promise<ProviderResult>;
}

export class ProviderError extends Error {
  readonly retryable: boolean;
  readonly status: number | null;

  constructor(message: string, options: { retryable?: boolean; status?: number | null } = {}) {
    super(message);
    this.name = "ProviderError";
    this.retryable = options.retryable ?? false;
    this.status = options.status ?? null;
  }
}
