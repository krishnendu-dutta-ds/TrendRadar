/** Core domain types shared by the server, API routes and UI. */

export type TrendStatus =
  | "emerging"
  | "rising"
  | "accelerating"
  | "peaking"
  | "declining"
  | "stable"
  | "insufficient_data";

export interface TrendNewsItem {
  title: string;
  url: string;
  source: string;
  picture?: string;
}

/** One observation of a keyword inside a collection run. */
export interface TrendPoint {
  /** Collection timestamp (ISO). */
  at: string;
  rank: number;
  /** Numeric value parsed from the provider's traffic label, when present. */
  approxTraffic: number | null;
  /** Provider rank translated to a 0-100 popularity index (derived, not Google's score). */
  rankIndex: number;
  /** Relative change of approxTraffic versus the previous observation, in percent. */
  growthPct: number | null;
}

export interface Trend {
  id: string;
  query: string;
  normalizedQuery: string;
  /** Cached English rendering of `query` from the local translation model; null when none was needed or the translation is unknown. */
  englishQuery?: string | null;
  geo: string;
  country: string;
  /** TrendRadar's own classifier label (sources in the RSS feed do not provide one). */
  category: string;
  provider: string;
  providerLabel: string;
  status: TrendStatus;
  rank: number;
  approxTraffic: number | null;
  approxTrafficLabel: string | null;
  /** Derived popularity index 0-100 from the provider's rank. */
  rankIndex: number;
  growthPct: number | null;
  firstDetectedAt: string;
  lastDetectedAt: string;
  sourceUpdatedAt: string | null;
  observations: number;
  news: TrendNewsItem[];
  relatedQueries: string[];
  picture: string | null;
  snapshots: TrendPoint[];
  createdAt: string;
  updatedAt: string;
}

export interface SnapshotItem {
  query: string;
  rank: number;
  approxTraffic: number | null;
  approxTrafficLabel: string | null;
}

export interface CollectionSnapshot {
  id: string;
  provider: string;
  providerLabel: string;
  geo: string;
  country: string;
  collectedAt: string;
  sourceUpdatedAt: string | null;
  itemCount: number;
  items: SnapshotItem[];
  durationMs: number;
  warnings: string[];
}

export interface CollectionRun {
  id: string;
  provider: string;
  geo: string;
  startedAt: string;
  finishedAt: string;
  ok: boolean;
  collected: number;
  inserted: number;
  updated: number;
  attempts: number;
  error: string | null;
}

export interface GeoSummary {
  geo: string;
  country: string;
  itemCount: number;
  collectedAt: string;
  sourceUpdatedAt: string | null;
  topQueries: string[];
  avgRankIndex: number;
}

export interface SavedTrend {
  id: string;
  userId: string;
  trendId: string;
  query: string;
  geo: string;
  category: string;
  note: string | null;
  approxTraffic: number | null;
  status: TrendStatus;
  savedAt: string;
}

export type ContentType =
  | "seo_blog"
  | "youtube"
  | "news_headline"
  | "social"
  | "linkedin"
  | "article"
  | "marketing";

export type ProfileLinkType = "youtube_channel" | "blog_website" | "news_page" | "social_page" | "other";

export interface ProfileLink {
  type: ProfileLinkType;
  url: string;
}

export interface GeneratedTitle {
  text: string;
  contentType: ContentType;
  keywordRelevance: number;
  qualityScore: number;
  intent: string;
}

export interface TitleSet {
  id: string;
  userId: string;
  trendId: string | null;
  keyword: string;
  secondaryKeyword: string | null;
  contentType: ContentType;
  audience: string;
  language: string;
  tone: string;
  geo: string;
  model: string;
  titles: GeneratedTitle[];
  searchIntent: string;
  description: string;
  relatedKeywords: string[];
  contentAngle: string;
  createdAt: string;
}

export interface AiInsight {
  id: string;
  userId: string;
  trendId: string;
  keyword: string;
  geo: string;
  category: string;
  status: TrendStatus;
  meaning: string;
  whyTrending: string;
  audience: string;
  contentOpportunity: string;
  contentFormats: string[];
  relatedTopics: string[];
  businessOpportunity: string;
  model: string;
  createdAt: string;
}

export interface ContentIdeaTitle {
  contentType: ContentType;
  text: string;
  qualityScore: number;
}

export interface ContentIdea {
  id: string;
  date: string;
  trendId: string;
  keyword: string;
  geo: string;
  category: string;
  rank: number;
  opportunity: string;
  angle: string;
  titles: ContentIdeaTitle[];
  /** Related search keywords suggested with the titles, when generated. */
  keywords?: string[];
  model: string;
  createdAt: string;
}

export type AlertFrequency = "every_run" | "hourly" | "daily";

export interface AlertRule {
  id: string;
  userId: string;
  name: string;
  keywords: string[];
  geo: string | null;
  categories: string[];
  minGrowth: number;
  frequency: AlertFrequency;
  email: boolean;
  /** Snapshot of the owner's email so alert emails need no Admin lookup. */
  emailAddress?: string | null;
  active: boolean;
  createdAt: string;
  updatedAt: string;
  lastTriggeredAt: string | null;
  triggeredCount: number;
}

export interface Notification {
  id: string;
  userId: string;
  title: string;
  body: string;
  href: string | null;
  kind: "alert" | "system" | "digest";
  read: boolean;
  createdAt: string;
}

export interface UserSettings {
  userId: string;
  defaultGeo: string;
  /** True once the user saved settings; until then the Worldwide view is the default. */
  defaultGeoCustomized?: boolean;
  defaultLanguage: string;
  defaultTone: string;
  defaultAudience: string;
  defaultContentType: ContentType;
  defaultYoutubeCategory: string;
  profileLinks: ProfileLink[];
  emailAlerts: boolean;
  weeklyDigest: boolean;
  timezone: string;
  updatedAt: string;
}

export interface AppUser {
  uid: string;
  email: string | null;
  name: string | null;
  picture: string | null;
  demo: boolean;
  plan: "free" | "pro";
}

export interface UserUsage {
  userId: string;
  date: string;
  aiRequests: number;
}

export interface HourBucket {
  hour: number;
  total: number;
  rising: number;
  avgRankIndex: number;
}

/** Per-country daily rollup used by the dashboard charts. */
export interface DailyMetrics {
  id: string;
  geo: string;
  /** YYYY-MM-DD in UTC. */
  date: string;
  hours: HourBucket[];
  totalToday: number;
  updatedAt: string;
}

/** One keyword's best position in a calendar day (UTC), merged hourly. */
export interface DailyTopItem {
  query: string;
  trendId: string;
  category: string;
  status: TrendStatus;
  bestRank: number;
  lastRank: number;
  approxTraffic: number | null;
  approxTrafficLabel: string | null;
  /** Hourly collections in which this keyword appeared today. */
  observations: number;
  firstSeenAt: string;
  lastSeenAt: string;
}

/**
 * Date-wise top searches for one country, rewritten on every hourly
 * collection. Stored at dailyTop/{geo}_{YYYY-MM-DD}.
 */
export interface DailyTop {
  id: string;
  geo: string;
  country: string;
  /** YYYY-MM-DD in UTC. */
  date: string;
  /** UTC hours that contributed to this document. */
  hours: number[];
  itemCount: number;
  items: DailyTopItem[];
  updatedAt: string;
}

export interface CustomCategory {
  id: string;
  userId: string;
  label: string;
  keywords: string[];
  createdAt: string;
}

export interface SavedTitle {
  id: string;
  userId: string;
  trendId: string | null;
  keyword: string;
  text: string;
  contentType: ContentType;
  qualityScore: number;
  createdAt: string;
}

export interface TrendFilter {
  geo?: string;
  category?: string;
  status?: string;
  search?: string;
  since?: string;
  sort?: "rank" | "recent" | "growth" | "traffic";
  limit?: number;
}

export interface Paginated<T> {
  items: T[];
  total: number;
}
