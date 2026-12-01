import type { Metadata } from "next";
import { Clock, Flame, Globe } from "lucide-react";

import { CollectButton } from "@/components/dashboard/collect-button";
import { CountrySelect } from "@/components/shared/country-select";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { SearchField } from "@/components/shared/search-field";
import { TrendCategoryFilter } from "@/components/trends/trend-category-filter";
import { TrendTable } from "@/components/trends/trend-table";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireUser } from "@/lib/auth";
import { isSystemCategory } from "@/lib/categories";
import { DEFAULT_GEO, getCountry, isSupportedGeo } from "@/lib/countries";
import { getDashboardData } from "@/lib/data/queries";
import { getStore } from "@/lib/store";
import { formatDateTime, formatRelative } from "@/lib/utils";

export const metadata: Metadata = { title: "Today's Trends" };
export const dynamic = "force-dynamic";

export default async function TrendsPage({
  searchParams,
}: {
  searchParams: Promise<{ geo?: string; search?: string; category?: string }>;
}) {
  const user = await requireUser("/trends");
  const params = await searchParams;
  const settings = await getStore().getSettings(user.uid);
  const geo = params.geo && isSupportedGeo(params.geo) ? params.geo.toUpperCase() : settings.defaultGeo ?? DEFAULT_GEO;
  const country = getCountry(geo);

  const data = await getDashboardData({ userId: user.uid, geo, days: 1 });
  const search = params.search?.trim().toLowerCase() ?? "";
  const category = params.category && isSystemCategory(params.category) ? params.category : "all";
  const trends = data.trends.filter((trend) => {
    const matchesSearch =
      !search ||
      trend.normalizedQuery.includes(search) ||
      trend.news.some((item) => item.title.toLowerCase().includes(search));
    const matchesCategory = category === "all" || trend.category === category;
    return matchesSearch && matchesCategory;
  });
  const hasFilters = Boolean(search) || category !== "all";

  return (
    <div className="space-y-6">
      <PageHeader
        title="Today's Trends"
        description={`The current ranked trending searches for ${country.name}, collected from the Google Trends Trending Now RSS feed.`}
        actions={
          <>
            <SearchField className="w-full sm:w-[220px]" />
            <TrendCategoryFilter value={category} />
            <CountrySelect value={geo} />
            <CollectButton geo={geo} />
          </>
        }
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <Card>
          <CardContent className="flex items-center gap-3 p-4">
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-brand-50 text-brand-600 ring-1 ring-inset ring-brand-100">
              <Flame className="h-4 w-4" />
            </span>
            <div>
              <p className="text-xs text-slate-500">Keywords in view</p>
              <p className="text-lg font-semibold">{trends.length}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-3 p-4">
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-emerald-50 text-emerald-600 ring-1 ring-inset ring-emerald-100">
              <Clock className="h-4 w-4" />
            </span>
            <div>
              <p className="text-xs text-slate-500">Last collection</p>
              <p className="text-sm font-semibold">
                {data.latestSnapshot ? formatRelative(data.latestSnapshot.collectedAt) : "Not yet"}
              </p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-3 p-4">
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-slate-100 text-slate-600 ring-1 ring-inset ring-slate-200">
              <Globe className="h-4 w-4" />
            </span>
            <div>
              <p className="text-xs text-slate-500">Source updated</p>
              <p className="text-sm font-semibold">
                {data.latestSnapshot?.sourceUpdatedAt
                  ? formatDateTime(data.latestSnapshot.sourceUpdatedAt)
                  : "Not provided"}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {trends.length === 0 ? (
        <EmptyState
          icon={Flame}
          title={hasFilters ? "No keywords match these filters" : "No trends stored for today"}
          description={
            hasFilters
              ? "Try a different category or search term, or clear the filters to see the full ranked list."
              : "Run a collection to fetch the current trending list. If the source is unavailable the attempt is logged and retried later."
          }
          action={<CollectButton geo={geo} />}
        />
      ) : (
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>Ranked trending keywords</CardTitle>
              <p className="mt-1 text-xs text-slate-500">
                Rank order and traffic labels come from the source. Trend status is calculated from
                stored observations.
              </p>
            </div>
            {data.latestSnapshot && (
              <Badge variant="muted">
                {data.latestSnapshot.itemCount} items · {data.latestSnapshot.providerLabel}
              </Badge>
            )}
          </CardHeader>
          <CardContent className="px-0 pb-0">
            <TrendTable
              trends={trends}
              savedIds={data.savedTrendIds}
              ideaCounts={data.ideaTitleCounts}
            />
          </CardContent>
        </Card>
      )}

      {data.latestSnapshot && data.latestSnapshot.warnings.length > 0 && (
        <p className="rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs text-amber-800">
          Source warnings: {data.latestSnapshot.warnings.join(" · ")}
        </p>
      )}
    </div>
  );
}
