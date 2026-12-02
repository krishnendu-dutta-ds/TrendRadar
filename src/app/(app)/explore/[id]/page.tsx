import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Brain, ExternalLink, Newspaper, Sparkles, Tag } from "lucide-react";

import { InsightPanel } from "@/components/ai/insight-panel";
import { TrendSparkline } from "@/components/charts/trend-sparkline";
import { CopyButton } from "@/components/shared/copy-button";
import { SaveButton } from "@/components/shared/save-button";
import { StatusBadge } from "@/components/shared/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { hasAiAccess } from "@/lib/ai/provider";
import { requireUser } from "@/lib/auth";
import { EnglishQuery } from "@/components/explore/english-query";
import { getCategory } from "@/lib/categories";
import { countryFlag, countryName } from "@/lib/countries";
import { getTrendPageData } from "@/lib/data/queries";
import { STATUS_META } from "@/lib/trend-analysis";
import { formatDateTime, formatNumber, formatPercent } from "@/lib/utils";
import { CONTENT_TYPE_LABELS } from "@/lib/settings";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const data = await getTrendPageData("anonymous", id).catch(() => null);
  if (!data) {
    return { title: "Keyword" };
  }
  const cachedEnglish = data.trend.englishQuery ?? null;
  return { title: cachedEnglish ? `${data.trend.query} (${cachedEnglish})` : data.trend.query };
}

export default async function TrendDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser("/explore");
  const { id } = await params;
  const data = await getTrendPageData(user.uid, id);
  if (!data) notFound();
  const aiConfigured = await hasAiAccess(user.uid);

  const { trend } = data;
  const category = getCategory(trend.category);
  const points = trend.snapshots.slice(-24).map((point) => ({
    at: point.at,
    rank: point.rank,
    approxTraffic: point.approxTraffic,
    rankIndex: point.rankIndex,
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="space-y-2">
          <Link href="/explore" className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-700">
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to explore
          </Link>
          <h1 className="text-xl font-semibold capitalize tracking-tight text-slate-900 sm:text-2xl">
            {trend.query}
            <EnglishQuery trendId={trend.id} keyword={trend.query} initial={trend.englishQuery ?? null} />
          </h1>
          <div className="flex flex-wrap items-center gap-2">
            <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${category.accent}`}>
              {category.label}
            </span>
            <Badge variant="outline">
              {countryFlag(trend.geo)} {countryName(trend.geo)}
            </Badge>
            <StatusBadge status={trend.status} />
            <Badge variant="muted">Rank #{trend.rank}</Badge>
          </div>
          <p className="text-[11px] text-slate-400">{STATUS_META[trend.status].description}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <CopyButton value={trend.query} label="Copy keyword" variant="outline" size="sm" />
          <SaveButton trendId={trend.id} initialSaved={data.saved} variant="button" />
          <Button asChild size="sm" className="gap-2">
            <Link href={`/ai-titles?keyword=${encodeURIComponent(trend.query)}&trendId=${trend.id}`}>
              <Sparkles className="h-4 w-4" />
              Generate titles
            </Link>
          </Button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">Traffic estimate</p>
            <p className="mt-1 text-lg font-semibold">
              {trend.approxTrafficLabel ?? <span className="text-slate-300">Not provided</span>}
            </p>
            <p className="mt-1 text-[10px] text-slate-400">Source label, an approximation — not exact volume.</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">Rank index</p>
            <p className="mt-1 text-lg font-semibold">{trend.rankIndex}/100</p>
            <p className="mt-1 text-[10px] text-slate-400">Derived from the source&apos;s ranked position.</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">Observed growth</p>
            <p className="mt-1 text-lg font-semibold">{formatPercent(trend.growthPct)}</p>
            <p className="mt-1 text-[10px] text-slate-400">
              Across {trend.observations} observation{trend.observations === 1 ? "" : "s"}.
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">First detected</p>
            <p className="mt-1 text-lg font-semibold">{new Date(trend.firstDetectedAt).toLocaleDateString()}</p>
            <p className="mt-1 text-[10px] text-slate-400">
              Last seen {formatDateTime(trend.lastDetectedAt)}
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2" id="history">
          <CardHeader>
            <CardTitle>Historical activity</CardTitle>
            <p className="mt-1 text-xs text-slate-500">
              Rank index across the last {points.length} stored observations. Flat sections mean the
              keyword was not in the feed during that window.
            </p>
          </CardHeader>
          <CardContent>
            <TrendSparkline data={points} />
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-border text-left text-[10px] uppercase tracking-wide text-slate-400">
                    <th className="py-2 pr-3 font-medium">Collected</th>
                    <th className="py-2 pr-3 font-medium">Rank</th>
                    <th className="py-2 pr-3 font-medium">Traffic label</th>
                    <th className="py-2 font-medium">Rank index</th>
                  </tr>
                </thead>
                <tbody>
                  {[...trend.snapshots]
                    .slice(-8)
                    .reverse()
                    .map((point) => (
                      <tr key={point.at} className="border-b border-border/60 last:border-0">
                        <td className="py-2 pr-3 text-slate-600">{formatDateTime(point.at)}</td>
                        <td className="py-2 pr-3 text-slate-600">#{point.rank}</td>
                        <td className="py-2 pr-3 text-slate-600">
                          {trend.approxTrafficLabel ?? "—"}
                        </td>
                        <td className="py-2 text-slate-600">{point.rankIndex}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Newspaper className="h-4 w-4 text-slate-400" />
                Related coverage
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {trend.news.length === 0 ? (
                <p className="text-xs text-slate-400">
                  The source did not attach news items to this keyword.
                </p>
              ) : (
                trend.news.map((item) => (
                  <a
                    key={item.url}
                    href={item.url}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="group block rounded-lg border border-border/70 p-2.5 hover:border-brand-200 hover:bg-brand-50/30"
                  >
                    <p className="line-clamp-2 text-xs font-medium leading-snug text-slate-800 group-hover:text-brand-700">
                      {item.title}
                    </p>
                    <p className="mt-1 flex items-center gap-1 text-[10px] text-slate-400">
                      {item.source}
                      <ExternalLink className="h-2.5 w-2.5" />
                    </p>
                  </a>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Tag className="h-4 w-4 text-slate-400" />
                Related queries
              </CardTitle>
            </CardHeader>
            <CardContent>
              {trend.relatedQueries.length === 0 ? (
                <p className="text-xs text-slate-400">
                  Not provided by the RSS source for this keyword.
                </p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {trend.relatedQueries.map((query) => (
                    <Link
                      key={query}
                      href={`/explore?search=${encodeURIComponent(query)}`}
                      className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600 hover:bg-slate-200"
                    >
                      {query}
                    </Link>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <Card>
        <CardHeader className="flex-row items-start justify-between space-y-0">
          <div className="flex items-start gap-2">
            <span className="mt-0.5 grid h-7 w-7 place-items-center rounded-lg bg-violet-50 text-violet-600 ring-1 ring-inset ring-violet-100">
              <Brain className="h-4 w-4" />
            </span>
            <div>
              <CardTitle>AI analysis</CardTitle>
              <p className="mt-1 text-xs text-slate-500">
                What this keyword means, why it may be trending and how to use it.
              </p>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <InsightPanel
            trendId={trend.id}
            keyword={trend.query}
            initialInsight={data.insight}
            configured={aiConfigured}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle>Generated titles</CardTitle>
            <p className="mt-1 text-xs text-slate-500">
              Saved title sets for this keyword ({data.titleSets.length}).
            </p>
          </div>
          <Button asChild size="sm" variant="outline" className="gap-1.5 bg-white">
            <Link href={`/ai-titles?keyword=${encodeURIComponent(trend.query)}&trendId=${trend.id}`}>
              <Sparkles className="h-3.5 w-3.5" />
              Generate more
            </Link>
          </Button>
        </CardHeader>
        <CardContent className="space-y-3">
          {data.titleSets.length === 0 ? (
            <p className="text-xs text-slate-400">No titles generated for this keyword yet.</p>
          ) : (
            data.titleSets.slice(0, 2).map((set) => (
              <div key={set.id} className="rounded-lg border border-border/70 p-3">
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="secondary">{CONTENT_TYPE_LABELS[set.contentType] ?? set.contentType}</Badge>
                  <span className="text-[10px] text-slate-400">
                    {formatDateTime(set.createdAt)} · {set.model}
                  </span>
                </div>
                <ul className="mt-2 space-y-1.5">
                  {set.titles.slice(0, 5).map((title) => (
                    <li key={title.text} className="flex items-start justify-between gap-2">
                      <span className="text-xs leading-snug text-slate-700">{title.text}</span>
                      <CopyButton value={title.text} size="icon" className="h-6 w-6" />
                    </li>
                  ))}
                </ul>
              </div>
            ))
          )}
          {data.contentIdea && (
            <div className="rounded-lg bg-slate-50 p-3">
              <p className="text-[11px] font-medium text-slate-500">Daily content idea</p>
              <p className="mt-1 text-xs leading-relaxed text-slate-700">{data.contentIdea.opportunity}</p>
              <p className="mt-1 text-[10px] text-slate-400">
                {data.contentIdea.titles.length} titles generated · {formatNumber(data.contentIdea.rank)} rank
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
