import type { ContentType, UserSettings } from "@/lib/types";
import { WORLDWIDE_GEO } from "@/lib/countries";

export function defaultSettings(userId: string): UserSettings {
  return {
    userId,
    defaultGeo: WORLDWIDE_GEO,
    defaultLanguage: "English",
    defaultTone: "Professional",
    defaultAudience: "General audience",
    defaultContentType: "seo_blog",
    defaultYoutubeCategory: "People & Blogs",
    profileLinks: [],
    emailAlerts: false,
    weeklyDigest: true,
    timezone: "Asia/Kolkata",
    updatedAt: new Date().toISOString(),
  };
}

export const CONTENT_TYPES = [
  { value: "seo_blog", label: "SEO blog title" },
  { value: "youtube", label: "YouTube title" },
  { value: "news_headline", label: "News headline" },
  { value: "social", label: "Social media headline" },
  { value: "linkedin", label: "LinkedIn post title" },
  { value: "article", label: "Article title" },
  { value: "marketing", label: "Product / marketing title" },
] as const;

export const CONTENT_TYPE_LABELS: Record<string, string> = Object.fromEntries(
  CONTENT_TYPES.map((item) => [item.value, item.label]),
);

export const CONTENT_TYPE_OVERVIEWS: Record<ContentType, string> = {
  seo_blog: "Search-focused titles shaped for blog discovery.",
  youtube: "Video titles tailored to your channel category.",
  news_headline: "Concise, timely headlines for news coverage.",
  social: "Attention-friendly framing for social media posts.",
  linkedin: "Professional, discussion-oriented LinkedIn content.",
  article: "Clear editorial titles for long-form articles.",
  marketing: "Benefit-led messaging for products and campaigns.",
};

export const YOUTUBE_CATEGORIES = [
  "Film & Animation",
  "Autos & Vehicles",
  "Music",
  "Pets & Animals",
  "Sports",
  "Travel & Events",
  "Gaming",
  "People & Blogs",
  "Comedy",
  "Entertainment",
  "News & Politics",
  "Howto & Style",
  "Education",
  "Science & Technology",
  "Nonprofits & Activism",
] as const;

export const PROFILE_LINK_TYPES = [
  { value: "youtube_channel", label: "YouTube channel" },
  { value: "blog_website", label: "Blog / website" },
  { value: "news_page", label: "News page" },
  { value: "social_page", label: "Social media page" },
  { value: "other", label: "Other page" },
] as const;

export const MAX_PROFILE_LINKS = 5;

export const TONES = [
  "Professional",
  "Conversational",
  "Curiosity-driven",
  "Urgent",
  "Analytical",
  "Friendly",
] as const;

export const LANGUAGES = ["English", "Hindi", "Hinglish", "Spanish", "Arabic"] as const;

export const AI_DAILY_LIMIT = Number.parseInt(process.env.TRENDRADAR_AI_DAILY_LIMIT ?? "40", 10) || 40;
