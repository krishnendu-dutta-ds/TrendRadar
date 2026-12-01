import type { Metadata } from "next";
import Link from "next/link";
import { Brain, Lightbulb, Sparkles, Target, TrendingUp } from "lucide-react";

import { InsightQuickAdd } from "@/components/ai/insight-quick-add";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { StatusBadge } from "@/components/shared/status-badge";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { getAiModel, hasAiAccess, isLocalAiProvider } from "@/lib/ai/gemini";
import { getQuota } from "@/lib/ai/quota";
import { requireUser } from "@/lib/auth";
import { getCategory } from "@/lib/categories";
import { DEFAULT_GEO } from "@/lib/countries";
import { getStore } from "@/lib/store";
import { formatDateTime } from "@/lib/utils";

export const metadata: Metadata = { title: "AI Insights" };
export const dynamic = "force-dynamic";

export default async function InsightsPage() {
  const user = await requireUser("/insights");
  const store = getStore();
  const settings = await store.getSettings(user.uid);

  const [insights, page, quota] = await Promise.all([
    store.listInsights(user.uid, 30),
    store.listTrends({ geo: settings.defaultGeo ?? DEFAULT_GEO, sort: "rank", limit: 12 }),
    getQuota(user.uid),
  ]);
  const aiConfigured = await hasAiAccess(user.uid);
  const localModel = isLocalAiProvider();

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Insights"
        description="AI explains what a keyword means, why it may be trending and where the content opportunity sits — grounded in stored observations."
        actions={
          <Badge variant="muted" className="gap-1">
            <Sparkles className="h-3 w-3" />
            {localModel ? getAiModel() : aiConfigured ? `${quota.remaining} AI requests left today` : "AI not configured"}
          </Badge>
        }
      />

      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-sm font-semibold text-slate-900">Generate an insight</p>
              <p className="mt-0.5 text-xs text-slate-500">
                Pick a stored keyword. Existing insights are reused instead of regenerated.
              </p>
            </div>
            <InsightQuickAdd
              trends={page.items.map((trend) => ({
                id: trend.id,
                query: trend.query,
                category: trend.category,
              }))}
              configured={aiConfigured}
            />
          </div>
        </CardContent>
      </Card>

      {!aiConfigured && (
        <p className="rounded-lg border border-violet-200 bg-violet-50/60 px-3 py-2 text-xs text-violet-800">
          Add your Gemini API key in Settings → Gemini API key (or set <code className="font-mono">GEMINI_API_KEY</code>{" "}
          on the server). Until then this page shows stored insights only — TrendRadar does not invent analysis.
        </p>
      )}

      {insights.length === 0 ? (
        <EmptyState
          icon={Brain}
          title="No insights generated yet"
          description="Generate an insight for any stored keyword, or open a keyword detail page and use the AI panel there. Insights are saved per account."
          action={
            <Link href="/explore" className="text-xs font-medium text-brand-600 hover:underline">
              Browse keywords →
            </Link>
          }
        />
      ) : (
        <div className="grid gap-3 xl:grid-cols-2">
          {insights.map((insight) => {
            const category = getCategory(insight.category);
            return (
              <Card key={insight.id}>
                <CardContent className="space-y-3 p-5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <Link
                        href={`/explore/${insight.trendId}`}
                        className="text-sm font-semibold capitalize text-slate-900 hover:text-brand-700"
                      >
                        {insight.keyword}
                      </Link>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <span
                          className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${category.accent}`}
                        >
                          {category.label}
                        </span>
                        <StatusBadge status={insight.status} />
                        <Badge variant="muted">{insight.geo}</Badge>
                      </div>
                    </div>
                    <span className="text-[10px] text-slate-400">{formatDateTime(insight.createdAt)}</span>
                  </div>

                  <div className="space-y-2.5 text-xs leading-relaxed text-slate-600">
                    <div>
                      <p className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                        <Brain className="h-3 w-3" /> Meaning
                      </p>
                      <p className="mt-0.5">{insight.meaning}</p>
                    </div>
                    <div>
                      <p className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                        <TrendingUp className="h-3 w-3" /> Why it may be trending
                      </p>
                      <p className="mt-0.5">{insight.whyTrending}</p>
                    </div>
                    <div>
                      <p className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                        <Target className="h-3 w-3" /> Audience
                      </p>
                      <p className="mt-0.5">{insight.audience}</p>
                    </div>
                    <div>
                      <p className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                        <Lightbulb className="h-3 w-3" /> Content opportunity
                      </p>
                      <p className="mt-0.5">{insight.contentOpportunity}</p>
                    </div>
                  </div>

                  {insight.contentFormats.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {insight.contentFormats.slice(0, 5).map((format) => (
                        <Badge key={format} variant="secondary">
                          {format}
                        </Badge>
                      ))}
                    </div>
                  )}

                  <p className="text-[10px] text-slate-400">
                    Trend status is calculated from stored observations; why-it-trends is AI interpretation,
                    not a verified fact.
                  </p>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
