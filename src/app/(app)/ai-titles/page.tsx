import type { Metadata } from "next";
import { Sparkles } from "lucide-react";

import { TitleGenerator } from "@/components/ai/title-generator";
import { RecentTitleGenerations } from "@/components/ai/recent-title-generations";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getQuota } from "@/lib/ai/quota";
import { resolveGeminiKey } from "@/lib/ai/gemini";
import { requireUser } from "@/lib/auth";
import { WORLDWIDE_GEO } from "@/lib/countries";
import { getStore } from "@/lib/store";

export const metadata: Metadata = { title: "AI Title Generator" };
export const dynamic = "force-dynamic";

export default async function AiTitlesPage({
  searchParams,
}: {
  searchParams: Promise<{ keyword?: string; trendId?: string }>;
}) {
  const user = await requireUser("/ai-titles");
  const params = await searchParams;
  const store = getStore();
  const [settings, quota, recent] = await Promise.all([
    store.getSettings(user.uid),
    getQuota(user.uid),
    store.listTitleSets(user.uid, 6),
  ]);

  const keyword = typeof params.keyword === "string" ? params.keyword.slice(0, 120) : "";
  const trendId = typeof params.trendId === "string" ? params.trendId : null;
  const aiConfigured = Boolean(await resolveGeminiKey(user.uid));

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Title Generator"
        description={
          "Gemini creates YouTube title ideas; Qwen reviews them locally. Choose a title to generate its description, tags, hashtags, and opening hook."
        }
        actions={
          <Badge variant="muted" className="gap-1">
            <Sparkles className="h-3 w-3" />
            {aiConfigured ? "Gemini + Qwen review" : "Gemini key required"}
          </Badge>
        }
      />

      <TitleGenerator
        configured={aiConfigured}
        localReview={true}
        quota={{ used: quota.used, limit: quota.limit, remaining: quota.remaining }}
        defaults={{
          language: settings.defaultLanguage,
          tone: settings.defaultTone,
          audience: settings.defaultAudience,
        }}
        initialKeyword={keyword}
        trendId={trendId}
        initialResult={recent.find((set) => set.geo === WORLDWIDE_GEO && set.contentType === "youtube") ?? null}
      />

      <Card>
        <CardHeader>
          <CardTitle>Recent generations</CardTitle>
          <p className="mt-1 text-xs text-slate-500">
            Every generation is stored so you can reuse it later. Open a trend to see its full history.
          </p>
        </CardHeader>
        <CardContent className="space-y-2">
          <RecentTitleGenerations initialSets={recent} />
        </CardContent>
      </Card>
    </div>
  );
}
