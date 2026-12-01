import type { Trend } from "@/lib/types";

const STOP_WORDS = new Set([
  "about", "after", "also", "because", "from", "have", "into", "more", "most", "over", "that", "the",
  "their", "them", "there", "this", "those", "with", "what", "when", "where", "which", "will", "your",
]);

function terms(value: string): Set<string> {
  return new Set(
    (value.toLowerCase().match(/[\p{L}\p{N}]{2,}/gu) ?? []).filter((term) => !STOP_WORDS.has(term)),
  );
}

function clean(value: string, limit: number): string {
  return value.replace(/[\r\n]+/g, " ").trim().slice(0, limit);
}

/** Local lexical retrieval over stored trends; no embedding or generation API is called. */
export function retrieveTrendContext(trends: Trend[], query: string, limit = 3): string[] {
  const queryTerms = terms(query);
  if (queryTerms.size === 0) return [];

  return trends
    .map((trend) => {
      const queryMatches = [...terms(trend.query)].filter((term) => queryTerms.has(term)).length;
      const relatedMatches = trend.relatedQueries.reduce(
        (total, related) => total + [...terms(related)].filter((term) => queryTerms.has(term)).length,
        0,
      );
      const newsMatches = trend.news.reduce(
        (total, news) => total + [...terms(news.title)].filter((term) => queryTerms.has(term)).length,
        0,
      );
      const phraseMatch = trend.query.toLowerCase().includes(query.toLowerCase()) ? 5 : 0;
      return { trend, score: queryMatches * 3 + relatedMatches * 1.5 + newsMatches + phraseMatch };
    })
    .filter((item) => item.score > 0)
    .sort((left, right) => right.score - left.score)
    .slice(0, Math.max(0, limit))
    .map(({ trend }) => {
      const headlines = trend.news.slice(0, 2).map((news) => clean(news.title, 120));
      return `Related stored trend: ${clean(trend.query, 100)} (${clean(trend.category, 50)}${headlines.length ? `; headlines: ${headlines.join(" | ")}` : ""})`;
    });
}