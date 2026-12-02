import type { UserSettings } from "@/lib/types";
import { WORLDWIDE_GEO } from "@/lib/countries";

export function defaultSettings(userId: string): UserSettings {
  return {
    userId,
    defaultGeo: WORLDWIDE_GEO,
    defaultLanguage: "English",
    defaultTone: "Professional",
    defaultAudience: "General audience",
    defaultContentType: "seo_blog",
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
