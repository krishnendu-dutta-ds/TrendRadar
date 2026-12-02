import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Flame, Globe, Lightbulb, Radar, Sparkles, Target, TrendingUp, Zap } from "lucide-react";

import { ActivityChart } from "@/components/charts/activity-chart";
import { CategoryChart } from "@/components/charts/category-chart";
import { CountryChart } from "@/components/charts/country-chart";
import { InterestChart } from "@/components/charts/interest-chart";
import { CollectButton } from "@/components/dashboard/collect-button";
import { DailyIdeasPreview } from "@/components/dashboard/daily-ideas-preview";
import { EmptyState } from "@/components/shared/empty-state";
import { KpiCard } from "@/components/shared/kpi-card";
import { CountrySelect } from "@/components/shared/country-select";
import { RangeSelect } from "@/components/shared/range-select";
import { SearchField } from "@/components/shared/search-field";
import { TrendTable } from "@/components/trends/trend-table";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { hasAiAccess } from "@/lib/ai/provider";
import { requireUser } from "@/lib/auth";
import { DEFAULT_GEO, getCountry, isSupportedGeo } from "@/lib/countries";
import { getDashboardData } from "@/lib/data/queries";
import { getStore } from "@/lib/store";
import { formatDateTime, formatNumber } from "@/lib/utils";

export const metadata: Metadata = { title: "Overview" };
export const dynamic = "force-dynamic";

function greeting(timezone: string): string {
  let hour = new Date().getHours();
  try {
    const formatted = new Intl.DateTimeFormat("en-US", {
      hour: "numeric",
      hour12: false,
      timeZone: timezone,
    }).format(new Date());
    hour = Number.parseInt(formatted, 10);
  } catch {
    // fall back to server time
  }
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ geo?: string; days?: string }>;
}) {
  const user = await requireUser("/dashboard");
  const params = await searchParams;
  const settings = await getStore().getSettings(user.uid);

  const geo = params.geo && isSupportedGeo(params.geo) ? params.geo.toUpperCase() : settings.defaultGeo ?? DEFAULT_GEO;
  const days = Math.min(Math.max(Number.parseInt(params.days ?? "7", 10) || 7, 1), 30);

  const data = await getDashboardData({ userId: user.uid, geo, days });
  const aiConfigured = await hasAiAccess(user.uid);
  const country = getCountry(geo);
  const displayName = user.name?.split(" ")[0] ?? "there";
  const today = new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(new Date());

  const lastCollected = data.latestSnapshot?.collectedAt ?? null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
        <div className="space-y-1">
          <h1 className="text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">
            {greeting(settings.timezone)}, {displayName}
          </h1>
          <p className="flex flex-wrap items-center gap-x-2 text-sm text-slate-500">
            <span>{today}</span>
            <span className="text-slate-300">·</span>
            <span className="inline-flex items-center gap-1">
              <Globe className="h-3.5 w-3.5" />
              {country.flag} {country.name}
            </span>
            <span className="text-slate-300">·</span>
            <span>
              {lastCollected
                ? `Source updated ${formatDateTime(data.latestSnapshot?.sourceUpdatedAt ?? lastCollected)}`
                : "No collection has run yet"}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <SearchField className="w-full sm:w-[230px]" />
          <CountrySelect value={geo} />
          <RangeSelect value={String(days)} />
          <CollectButton geo={geo} />
        </div>
      </div>

      {!data.hasData ? (
        <div className="space-y-4">
          <Alert variant="info">
            <Radar />
            <AlertDescription>
              No stored trends for {country.name} yet. TrendRadar reads the public Google Trends
              &ldquo;Trending Now&rdquo; RSS feed; run the collector to store the first snapshot.
            </AlertDescription>
          </Alert>
          <EmptyState
            icon={Flame}
            title="Nothing collected yet"
            description="Run a collection to fetch today's trending searches. Every KPI and chart on this page is calculated from stored observations only."
            action={<CollectButton geo={geo} label="Run first collection" />}
          />
        </div>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard
              label="Total trending keywords"
              value={formatNumber(data.kpis.totalKeywords)}
              hint={`Distinct keywords detected in ${country.name} over the last ${days} day${days === 1 ? "" : "s"}.`}
              icon={Flame}
            />
            <KpiCard
              label="Rising trends"
              value={formatNumber(data.kpis.rising)}
              hint="Emerging, rising or accelerating based on stored observations."
              icon={TrendingUp}
              tone="emerald"
            />
            <KpiCard
              label="New keywords today"
              value={formatNumber(data.kpis.newToday)}
              hint="First detected since midnight (server time)."
              icon={Zap}
              tone="amber"
            />
            <KpiCard
              label="AI content opportunities"
              value={formatNumber(data.kpis.aiOpportunities)}
              hint={
                  aiConfigured
                    ? "Content ideas generated for today, each with five titles."
                    : "Add a model id in Settings to generate daily opportunities."
                }
              icon={Sparkles}
              tone="violet"
            />
          </div>

          <div className="grid gap-4 xl:grid-cols-3">
            <Card className="xl:col-span-2">
              <CardHeader className="flex-row items-start justify-between space-y-0">
                <div>
                  <CardTitle>Trending keyword activity</CardTitle>
                  <p className="mt-1 text-xs text-slate-500">
                    Keywords observed per day and how many were rising or accelerating.
                  </p>
                </div>
                <span className="rounded-full bg-slate-100 px-2 py-1 text-[10px] font-medium text-slate-500">
                  {country.geo} · {days}d
                </span>
              </CardHeader>
              <CardContent>
                {data.activity.length > 0 ? (
                  <ActivityChart data={data.activity} />
                ) : (
                  <p className="py-16 text-center text-xs text-slate-400">
                    Activity history builds as collections run. Store at least one snapshot per day.
                  </p>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Search interest over time</CardTitle>
                <p className="mt-1 text-xs text-slate-500">
                  Average rank index of the feed (100 = top position). Derived from source ranking, not
                  Google&apos;s interest score.
                </p>
              </CardHeader>
              <CardContent>
                {data.interest.length > 1 ? (
                  <InterestChart data={data.interest} />
                ) : (
                  <p className="py-16 text-center text-xs text-slate-400">
                    Interest history needs at least two observations today.
                  </p>
                )}
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Category distribution</CardTitle>
                <p className="mt-1 text-xs text-slate-500">
                  TrendRadar auto-classified categories for the selected period.
                </p>
              </CardHeader>
              <CardContent>
                <CategoryChart data={data.categories} />
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex-row items-start justify-between space-y-0">
                <div>
                  <CardTitle>Country-wise trend distribution</CardTitle>
                  <p className="mt-1 text-xs text-slate-500">
                    Keywords in the latest stored snapshot per country.
                  </p>
                </div>
                <Link href="/countries" className="text-[11px] font-medium text-brand-600 hover:underline">
                  All countries
                </Link>
              </CardHeader>
              <CardContent>
                <CountryChart data={data.countries.map((entry) => ({ name: entry.name, count: entry.count }))} />
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader className="flex-row items-center justify-between space-y-0">
              <div>
                <CardTitle>Trending keywords</CardTitle>
                <p className="mt-1 text-xs text-slate-500">
                  Ranked by the source feed. Traffic labels are the source&apos;s approximations.
                </p>
              </div>
              <Button asChild variant="ghost" size="sm" className="gap-1 text-xs text-brand-600">
                <Link href={`/explore?geo=${geo}`}>
                  Explore all
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </Button>
            </CardHeader>
            <CardContent className="px-0 pb-0">
              <TrendTable
                trends={data.trends}
                savedIds={data.savedTrendIds}
                ideaCounts={data.ideaTitleCounts}
                limit={10}
                showCountry={false}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-start justify-between space-y-0">
              <div className="flex items-start gap-2">
                <span className="mt-0.5 grid h-7 w-7 place-items-center rounded-lg bg-indigo-50 text-indigo-600 ring-1 ring-inset ring-indigo-100">
                  <Target className="h-4 w-4" />
                </span>
                <div>
                  <CardTitle>Daily top searches and next-day movers</CardTitle>
                  <p className="mt-1 text-xs text-slate-500">
                    Stored date-wise from hourly collections; the projection uses position, consistency and
                    rank change. It is not a Google forecast.
                  </p>
                </div>
              </div>
              <span className="shrink-0 rounded-full bg-slate-100 px-2 py-1 text-[10px] font-medium text-slate-500">
                {data.dailyTop
                  ? `${data.dailyTop.hours.length} hourly collection${data.dailyTop.hours.length === 1 ? "" : "s"} today`
                  : "No collection today"}
              </span>
            </CardHeader>
            <CardContent>
              <div className="grid gap-5 lg:grid-cols-2">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    Top searches today
                  </p>
                  {data.dailyTop && data.dailyTop.items.length > 0 ? (
                    <ol className="mt-2 space-y-1.5">
                      {data.dailyTop.items.slice(0, 6).map((item) => (
                        <li key={item.trendId} className="flex items-center gap-2 text-xs">
                          <span className="w-6 shrink-0 text-right font-mono text-[11px] text-slate-400">
                            #{item.bestRank}
                          </span>
                          <Link
                            href={`/explore/${encodeURIComponent(item.trendId)}`}
                            className="min-w-0 flex-1 truncate font-medium text-slate-800 hover:text-brand-600"
                          >
                            {item.query}
                          </Link>
                          <span className="shrink-0 text-[10px] text-slate-400">
                            {item.observations}/{data.dailyTop?.hours.length ?? 0} hours
                          </span>
                        </li>
                      ))}
                    </ol>
                  ) : (
                    <p className="mt-2 rounded-lg bg-slate-50 px-3 py-2 text-[11px] leading-relaxed text-slate-500">
                      No top searches stored for today yet. Run a collection; the hourly job keeps this list
                      up to date.
                    </p>
                  )}
                </div>

                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    Projected next-day movers
                  </p>
                  {data.projections.insufficientData ? (
                    <p className="mt-2 rounded-lg bg-slate-50 px-3 py-2 text-[11px] leading-relaxed text-slate-500">
                      A projection needs at least two stored collection days. Today&apos;s searches are already
                      stored hourly; once an earlier day exists, TrendRadar ranks likely movers from position,
                      consistency and rank change.
                    </p>
                  ) : (
                    <ul className="mt-2 space-y-2">
                      {data.projections.items.slice(0, 5).map((item) => (
                        <li
                          key={item.trendId}
                          className="rounded-lg border border-border/70 px-2.5 py-2"
                        >
                          <div className="flex items-center gap-2">
                            <span className="grid h-5 w-5 shrink-0 place-items-center rounded bg-slate-100 text-[10px] font-semibold text-slate-600">
                              {item.score}
                            </span>
                            <p className="min-w-0 flex-1 truncate text-xs font-medium text-slate-900">
                              {item.query}
                            </p>
                            <Badge
                              variant={
                                item.confidence === "high"
                                  ? "success"
                                  : item.confidence === "medium"
                                    ? "muted"
                                    : "warning"
                              }
                            >
                              {item.confidence}
                            </Badge>
                            <Button asChild variant="ghost" size="sm" className="h-6 gap-1 px-1.5 text-[10px] text-brand-600">
                              <Link
                                href={`/ai-titles?keyword=${encodeURIComponent(item.query)}&trendId=${encodeURIComponent(item.trendId)}`}
                              >
                                Titles
                                <ArrowUpRight className="h-3 w-3" />
                              </Link>
                            </Button>
                          </div>
                          <p className="mt-1 pl-7 text-[10px] leading-relaxed text-slate-400">{item.reason}</p>
                        </li>
                      ))}
                    </ul>
                  )}
                  <p className="mt-2 text-[10px] leading-relaxed text-slate-400">
                    {data.projections.basis.method}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-start justify-between space-y-0">
              <div className="flex items-start gap-2">
                <span className="mt-0.5 grid h-7 w-7 place-items-center rounded-lg bg-violet-50 text-violet-600 ring-1 ring-inset ring-violet-100">
                  <Lightbulb className="h-4 w-4" />
                </span>
                <div>
                  <CardTitle>Daily content ideas</CardTitle>
                  <p className="mt-1 text-xs text-slate-500">
                    Generated from today&apos;s top eligible keywords. Five titles per keyword, one per channel.
                  </p>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <DailyIdeasPreview ideas={data.ideasToday} configured={aiConfigured} />
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
