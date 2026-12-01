export interface CategoryOption {
  id: string;
  label: string;
  description: string;
  /** Tailwind classes for the chart + badge. */
  color: string;
  accent: string;
  keywords: string[];
}

/**
 * TrendRadar's own taxonomy. Google Trends' Trending Now RSS feed does not
 * publish a category for each query, so categories are assigned by the
 * classifier below and labelled as auto-classified in the UI.
 */
export const CATEGORIES: CategoryOption[] = [
  {
    id: "technology",
    label: "Technology",
    description: "Devices, software, telecom, gadgets and platform news.",
    color: "#3b82f6",
    accent: "bg-blue-50 text-blue-700 ring-blue-100",
    keywords: [
      "iphone", "android", "samsung", "pixel", "laptop", "windows", "apple", "google pixel",
      "oneplus", "xiaomi", "realme", "oppo", "vivo", "software", "update", "app", "gadget",
      "5g", "wifi", "chip", "processor", "snapdragon", "intel", "nvidia", "tesla", "robot",
      "internet", "cyber", "hack", "data breach", "smartphone", "tablet", "macbook", "linux",
    ],
  },
  {
    id: "artificial-intelligence",
    label: "Artificial Intelligence",
    description: "AI models, tools, research and AI-driven product launches.",
    color: "#8b5cf6",
    accent: "bg-violet-50 text-violet-700 ring-violet-100",
    keywords: [
      "ai", "artificial intelligence", "chatgpt", "openai", "gemini", "claude", "llm",
      "machine learning", "deepseek", "grok", "copilot", "midjourney", "sora", "anthropic",
      "neural", "chat bot", "chatbot", "generative", "nvidia ai", "meta ai", "perplexity",
    ],
  },
  {
    id: "business",
    label: "Business",
    description: "Companies, startups, deals, leadership and workplace news.",
    color: "#0ea5e9",
    accent: "bg-sky-50 text-sky-700 ring-sky-100",
    keywords: [
      "startup", "company", "ceo", "business", "merger", "acquisition", "ipo", "layoff",
      "hiring", "deal", "partnership", "revenue", "profit", "amazon", "walmart", "reliance",
      "tata", "adani", "infosys", "wipro", "zomato", "swiggy", "flipkart", "meesho", "unicorn",
    ],
  },
  {
    id: "finance",
    label: "Finance",
    description: "Markets, crypto, banking, taxation and personal money topics.",
    color: "#10b981",
    accent: "bg-emerald-50 text-emerald-700 ring-emerald-100",
    keywords: [
      "stock", "share", "market", "sensex", "nifty", "bank", "rbi", "loan", "tax", "gst",
      "crypto", "bitcoin", "ethereum", "rupee", "dollar", "gold rate", "silver rate", "mutual fund",
      "sip", "insurance", "credit card", "upi", "budget", "inflation", "fed", "interest rate",
      "earnings", "quarterly results", "dividend", "nse", "bse", "trading",
    ],
  },
  {
    id: "education",
    label: "Education",
    description: "Exams, results, admissions, universities and learning resources.",
    color: "#6366f1",
    accent: "bg-indigo-50 text-indigo-700 ring-indigo-100",
    keywords: [
      "exam", "result", "admit card", "admission", "university", "college", "school", "neet",
      "jee", "upsc", "ssc", "cbse", "icse", "board exam", "syllabus", "scholarship", "answer key",
      "cut off", "counsel", "semester", "ugc", "net", "gate", "cat", "ielts", "toefl", "study",
    ],
  },
  {
    id: "entertainment",
    label: "Entertainment",
    description: "Movies, streaming, music, celebrities and viral culture.",
    color: "#ec4899",
    accent: "bg-pink-50 text-pink-700 ring-pink-100",
    keywords: [
      "movie", "film", "trailer", "teaser", "box office", "bollywood", "hollywood", "netflix",
      "prime video", "hotstar", "web series", "season", "episode", "song", "album", "concert",
      "actor", "actress", "singer", "celebrity", "award", "oscars", "grammy", "bigg boss",
      "oscar", "review", "ott", "jiohotstar", "spotify", "billboard",
    ],
  },
  {
    id: "sports",
    label: "Sports",
    description: "Cricket, football, tournaments, transfers and match results.",
    color: "#f59e0b",
    accent: "bg-amber-50 text-amber-800 ring-amber-100",
    keywords: [
      "cricket", "ipl", "match", "score", "wicket", "test match", "odi", "t20", "world cup",
      "football", "fifa", "premier league", "champions league", "tennis", "olympics", "kabaddi",
      "hockey", "badminton", "formula 1", "f1", "nba", "nfl", "wrestling", "wwe", "athlete",
      "team india", "bcci", "transfer", "coach", "tournament", "semifinal", "final",
    ],
  },
  {
    id: "gaming",
    label: "Gaming",
    description: "Game releases, esports, consoles and gaming hardware.",
    color: "#a855f7",
    accent: "bg-purple-50 text-purple-700 ring-purple-100",
    keywords: [
      "game", "gaming", "esports", "playstation", "xbox", "nintendo", "steam", "fortnite",
      "minecraft", "gta", "valorant", "pubg", "bgmi", "free fire", "call of duty", "fifa mobile",
      "console", "gpu", "twitch", "speedrun", "patch notes", "dlc", "bethesda", "rockstar",
    ],
  },
  {
    id: "health",
    label: "Health",
    description: "Medicine, wellness, outbreaks, nutrition and healthcare news.",
    color: "#ef4444",
    accent: "bg-red-50 text-red-700 ring-red-100",
    keywords: [
      "health", "hospital", "doctor", "vaccine", "virus", "covid", "disease", "cancer",
      "diabetes", "diet", "weight loss", "fitness", "yoga", "mental health", "medicine",
      "symptoms", "treatment", "outbreak", "flu", "dengue", "malaria", "nutrition", "who",
    ],
  },
];

export const GENERAL_CATEGORY: CategoryOption = {
  id: "general",
  label: "General",
  description: "Queries that do not match a specific TrendRadar category yet.",
  color: "#94a3b8",
  accent: "bg-slate-100 text-slate-700 ring-slate-200",
  keywords: [],
};

export const ALL_CATEGORIES: CategoryOption[] = [...CATEGORIES, GENERAL_CATEGORY];

const categoryById = new Map(ALL_CATEGORIES.map((category) => [category.id, category]));

export function getCategory(id: string | null | undefined): CategoryOption {
  if (!id) return GENERAL_CATEGORY;
  return categoryById.get(id) ?? GENERAL_CATEGORY;
}

export function categoryLabel(id: string | null | undefined): string {
  return getCategory(id).label;
}

export function isSystemCategory(id: string): boolean {
  return categoryById.has(id);
}

/**
 * Deterministic keyword classifier. Weighted by specificity so "ipl final"
 * lands in Sports rather than Entertainment. Returns "general" when nothing
 * matches, which the UI displays honestly instead of guessing.
 */
export function classifyQuery(query: string, newsTitles: string[] = []): string {
  const haystack = `${query} ${newsTitles.join(" ")}`.toLowerCase();
  const scores = new Map<string, number>();

  for (const category of CATEGORIES) {
    let score = 0;
    for (const keyword of category.keywords) {
      if (!haystack.includes(keyword)) continue;
      // Longer phrases are stronger signals; whole-word matches score higher.
      const wordBonus = new RegExp(`\\b${escapeRegExp(keyword)}\\b`).test(haystack) ? 2 : 0;
      score += keyword.split(" ").length + wordBonus;
    }
    if (score > 0) scores.set(category.id, score);
  }

  if (scores.size === 0) return GENERAL_CATEGORY.id;
  return [...scores.entries()].sort((a, b) => b[1] - a[1])[0][0];
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Default categories presented on the Categories page. */
export const DEFAULT_CATEGORY_IDS = CATEGORIES.map((category) => category.id);
