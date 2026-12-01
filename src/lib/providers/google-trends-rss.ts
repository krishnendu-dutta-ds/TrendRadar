import { ProviderError, type ProviderNewsItem, type ProviderResult, type ProviderTrendItem, type TrendProvider } from "./types";
import { isSupportedGeo } from "@/lib/countries";

/**
 * Google Trends "Trending Now" RSS provider.
 *
 * Uses the public RSS endpoint that Google publishes for trending searches.
 * No scraping of restricted interfaces, no CAPTCHA bypass, no authentication
 * circumvention. The feed is ranked and includes an approximate traffic label
 * ("5000+") plus related news items; it does not include exact search volumes
 * or Google's relative interest score, and we never invent them.
 */

const SOURCE_URL = (geo: string) => `https://trends.google.com/trending/rss?geo=${encodeURIComponent(geo)}`;
const LEGACY_SOURCE_URL = (geo: string) =>
  `https://trends.google.com/trends/trendingsearches/daily/rss?geo=${encodeURIComponent(geo)}`;

const USER_AGENT =
  "Mozilla/5.0 (compatible; TrendRadarBot/1.0; +https://github.com/) RSS-based trend monitor";

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  "#39": "'",
  "#x27": "'",
};

function decodeEntities(input: string): string {
  return input
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (match, entity: string) => {
      const key = entity.toLowerCase();
      if (ENTITIES[key]) return ENTITIES[key];
      if (key.startsWith("#x")) {
        const code = Number.parseInt(key.slice(2), 16);
        return Number.isFinite(code) ? String.fromCodePoint(code) : match;
      }
      if (key.startsWith("#")) {
        const code = Number.parseInt(key.slice(1), 10);
        return Number.isFinite(code) ? String.fromCodePoint(code) : match;
      }
      return match;
    })
    .trim();
}

function stripTags(input: string): string {
  return decodeEntities(input.replace(/<[^>]+>/g, " ").replace(/\s+/g, " "));
}

function extractTag(xml: string, tag: string): string | null {
  const pattern = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, "i");
  const match = xml.match(pattern);
  return match ? stripTags(match[1]) : null;
}

function extractBlocks(xml: string, tag: string): string[] {
  const pattern = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, "gi");
  const blocks: string[] = [];
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(xml)) !== null) blocks.push(match[1]);
  return blocks;
}

/** "5,000+" -> { value: 5000, label: "5,000+" } */
export function parseTrafficLabel(label: string | null): { value: number | null; label: string | null } {
  if (!label) return { value: null, label: null };
  const cleaned = label.trim();
  if (!cleaned) return { value: null, label: null };
  const numeric = Number.parseFloat(cleaned.replace(/[^0-9.]/g, ""));
  return Number.isFinite(numeric) ? { value: numeric, label: cleaned } : { value: null, label: cleaned };
}

function parseDate(value: string | null): string | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function parseItems(xml: string): ProviderTrendItem[] {
  const blocks = extractBlocks(xml, "item");
  const items: ProviderTrendItem[] = [];

  blocks.forEach((block, index) => {
    const query = extractTag(block, "title");
    if (!query) return;

    const traffic = parseTrafficLabel(extractTag(block, "ht:approx_traffic"));
    const news: ProviderNewsItem[] = extractBlocks(block, "ht:news_item").map((newsBlock) => ({
      title: extractTag(newsBlock, "ht:news_item_title") ?? "",
      url: extractTag(newsBlock, "ht:news_item_url") ?? "",
      source: extractTag(newsBlock, "ht:news_item_source") ?? "",
      picture: extractTag(newsBlock, "ht:news_item_picture") ?? undefined,
    })).filter((item) => item.title);

    const relatedQueries = extractBlocks(block, "ht:related_queries")
      .flatMap((related) => extractBlocks(related, "ht:query"))
      .map((queryBlock) => extractTag(queryBlock, "ht:query") ?? "")
      .filter(Boolean);

    items.push({
      query,
      rank: index + 1,
      approxTraffic: traffic.value,
      approxTrafficLabel: traffic.label,
      news,
      relatedQueries,
      picture: extractTag(block, "ht:picture"),
      sourceUpdatedAt: parseDate(extractTag(block, "pubDate")),
      categoryHint: null,
    });
  });

  return items;
}

async function fetchXml(url: string, signal?: AbortSignal): Promise<string> {
  const timeout = AbortSignal.timeout(15_000);
  const combined = signal ? AbortSignal.any([signal, timeout]) : timeout;

  let response: Response;
  try {
    response = await fetch(url, {
      headers: {
        "User-Agent": USER_AGENT,
        Accept: "application/rss+xml, application/xml, text/xml;q=0.9, */*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9",
      },
      cache: "no-store",
      signal: combined,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "network error";
    throw new ProviderError(`Could not reach Google Trends RSS: ${message}`, { retryable: true });
  }

  if (response.status === 429) {
    throw new ProviderError("Google Trends rate limited the RSS request", {
      retryable: true,
      status: 429,
    });
  }
  if (!response.ok) {
    throw new ProviderError(`Google Trends RSS returned HTTP ${response.status}`, {
      retryable: response.status >= 500,
      status: response.status,
    });
  }

  return response.text();
}

export const googleTrendsRssProvider: TrendProvider = {
  id: "google-trends-rss",
  label: "Google Trends — Trending Now (RSS)",
  attribution: "Ranked daily trending searches published by Google Trends.",
  supportsGeo(geo: string) {
    return isSupportedGeo(geo);
  },
  async fetchTrending(geo: string, signal?: AbortSignal): Promise<ProviderResult> {
    const normalizedGeo = geo.toUpperCase();
    if (!isSupportedGeo(normalizedGeo)) {
      throw new ProviderError(
        `Google Trends Trending Now RSS requires a supported country code; worldwide feeds are not available (received ${normalizedGeo}).`,
      );
    }
    const warnings: string[] = [];
    let xml = "";
    let usedUrl = SOURCE_URL(normalizedGeo);

    try {
      xml = await fetchXml(usedUrl, signal);
    } catch (error) {
      const primaryError = error as ProviderError;
      warnings.push(`${primaryError.message}. Trying the legacy daily RSS endpoint.`);
      try {
        usedUrl = LEGACY_SOURCE_URL(normalizedGeo);
        xml = await fetchXml(usedUrl, signal);
      } catch (fallbackError) {
        const message = fallbackError instanceof Error ? fallbackError.message : "unknown error";
        throw new ProviderError(
          `Trending feed unavailable for ${normalizedGeo}: ${primaryError.message}; fallback: ${message}`,
          { retryable: primaryError.retryable || (fallbackError as ProviderError).retryable, status: primaryError.status },
        );
      }
    }

    const items = parseItems(xml);
    if (items.length === 0) {
      throw new ProviderError(
        `Feed for ${normalizedGeo} contained no trending items (the source may not publish this region yet)`,
        { retryable: false },
      );
    }

    const channelUpdatedAt =
      parseDate(extractTag(xml, "lastBuildDate")) ??
      items.find((item) => item.sourceUpdatedAt)?.sourceUpdatedAt ??
      null;

    return {
      provider: "google-trends-rss",
      providerLabel: "Google Trends Trending Now (RSS)",
      geo: normalizedGeo,
      sourceUrl: usedUrl,
      sourceUpdatedAt: channelUpdatedAt,
      items,
      warnings,
    };
  },
};
