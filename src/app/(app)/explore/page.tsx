import type { Metadata } from "next";
import { Search } from "lucide-react";

import { ExploreFilters } from "@/components/explore/explore-filters";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { TrendTable } from "@/components/trends/trend-table";
import { Card, CardContent } from "@/components/ui/card";
import { requireUser } from "@/lib/auth";
import { isSystemCategory } from "@/lib/categories";
import { DEFAULT_GEO, getCountry, isSupportedGeo } from "@/lib/countries";
import { getExploreData } from "@/lib/data/queries";
import { getStore } from "@/lib/store";
import { matchesCustomCategory } from "@/lib/store/query";
import { formatDateTime } from "@/lib/utils";
import type { TrendStatus } from "@/lib/types";

export const metadata: Metadata = { title: "Explore Keywords" };
export const dynamic = "force-dynamic";

const STATUSES: (TrendStatus | "hot")[] = [
  "emerging",
  "rising",
  "accelerating",
  "peaking",
  "declining",
  "stable",
  "insufficient_data",
  "hot",
];

const SORTS = ["rank", "recent", "growth", "traffic"] as const;

export default async function ExplorePage({
  searchParams,
}: {
  searchParams: Promise<{
    geo?: string;
    category?: string;
    status?: string;
    days?: string;
    sort?: string;
    search?: string;
  }>;
}) {
  const user = await requireUser("/explore");
  const params = await searchParams;
  const store = getStore();
  const settings = await store.getSettings(user.uid);

  const geo = params.geo && isSupportedGeo(params.geo) ? params.geo.toUpperCase() : settings.defaultGeo ?? DEFAULT_GEO;
  const days = Math.min(Math.max(Number.parseInt(params.days ?? "7", 10) || 7, 1), 30);
  const categoryParam = params.category ?? "all";
  const statusParam = params.status ?? "all";
  const sortParam = SORTS.includes((params.sort ?? "") as (typeof SORTS)[number])
    ? ((params.sort ?? "rank") as (typeof SORTS)[number])
    : "rank";

  const customCategories = await store.listCustomCategories(user.uid);
  const selectedCustom = customCategories.find((item) => item.id === categoryParam);
  const isCustomSelection = Boolean(selectedCustom) && !isSystemCategory(categoryParam);

  const data = await getExploreData(user.uid, {
    geo,
    category: isSystemCategory(categoryParam) ? categoryParam : undefined,
    status: STATUSES.includes(statusParam as TrendStatus | "hot") ? (statusParam as TrendStatus | "hot") : undefined,
    search: params.search,
    days,
    sort: sortParam,
    limit: 60,
  });

  const trends = selectedCustom
    ? data.trends.filter((trend) => matchesCustomCategory(trend, selectedCustom.keywords))
    : data.trends;

  const country = getCountry(geo);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Explore Keywords"
        description={`Search every keyword TrendRadar has stored for ${country.name}. Filter by category, trend status, date and growth.`}
      />

      <Card>
        <CardContent className="p-4">
          <ExploreFilters
            geo={geo}
            category={categoryParam}
            status={statusParam}
            sort={sortParam}
            days={String(days)}
            search={params.search ?? ""}
            customCategories={customCategories.map((item) => ({ id: item.id, label: item.label }))}
          />
        </CardContent>
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-slate-500">
          <span className="font-semibold text-slate-900">{trends.length}</span> keywords shown
          {isCustomSelection && " (custom category match)"}
          {data.latestSnapshot && (
            <>
              {" "}· latest snapshot {formatDateTime(data.latestSnapshot.collectedAt)}
            </>
          )}
        </p>
        <p className="text-[11px] text-slate-400">
          Historical keyword coverage is limited to what the collector has stored.
        </p>
      </div>

      {trends.length === 0 ? (
        <EmptyState
          icon={Search}
          title="No keywords match these filters"
          description="Try widening the date range, clearing the search term, or choosing a different country. TrendRadar only shows keywords it has actually collected."
        />
      ) : (
        <Card>
          <CardContent className="px-0 pb-0">
            <TrendTable
              trends={trends}
              savedIds={data.savedTrendIds}
              ideaCounts={{}}
              showCountry={false}
            />
          </CardContent>
        </Card>
      )}
    </div>
  );
}
