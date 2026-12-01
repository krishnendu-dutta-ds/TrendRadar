import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Tags } from "lucide-react";

import { CategoryManager } from "@/components/categories/category-manager";
import { PageHeader } from "@/components/layout/page-header";
import { CountrySelect } from "@/components/shared/country-select";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireUser } from "@/lib/auth";
import { ALL_CATEGORIES, getCategory } from "@/lib/categories";
import { DEFAULT_GEO, getCountry, isSupportedGeo } from "@/lib/countries";
import { getDashboardData } from "@/lib/data/queries";
import { getStore } from "@/lib/store";

export const metadata: Metadata = { title: "Categories" };
export const dynamic = "force-dynamic";

export default async function CategoriesPage({
  searchParams,
}: {
  searchParams: Promise<{ geo?: string }>;
}) {
  const user = await requireUser("/categories");
  const params = await searchParams;
  const store = getStore();
  const settings = await store.getSettings(user.uid);
  const geo = params.geo && isSupportedGeo(params.geo) ? params.geo.toUpperCase() : settings.defaultGeo ?? DEFAULT_GEO;
  const country = getCountry(geo);

  const [data, customCategories] = await Promise.all([
    getDashboardData({ userId: user.uid, geo, days: 30 }),
    store.listCustomCategories(user.uid),
  ]);

  const counts = new Map(data.categories.map((entry) => [entry.category, entry.count]));
  const totalClassified = data.categories.reduce((sum, entry) => sum + entry.count, 0);
  const covered = data.categories.filter((entry) => entry.count > 0).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Categories"
        description={`TrendRadar classifies every stored keyword into a category. Distribution below covers the last 30 days for ${country.name}.`}
        actions={<CountrySelect value={geo} />}
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-slate-500">Keywords classified</p>
            <p className="mt-1 text-2xl font-semibold tracking-tight">{totalClassified}</p>
            <p className="mt-1 text-[11px] text-slate-400">Stored observations, last 30 days</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-slate-500">Categories with coverage</p>
            <p className="mt-1 text-2xl font-semibold tracking-tight">
              {covered}
              <span className="text-sm font-normal text-slate-400"> / {ALL_CATEGORIES.length}</span>
            </p>
            <p className="mt-1 text-[11px] text-slate-400">Including General for unmatched queries</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-slate-500">Your custom categories</p>
            <p className="mt-1 text-2xl font-semibold tracking-tight">{customCategories.length}</p>
            <p className="mt-1 text-[11px] text-slate-400">Match by your own keywords</p>
          </CardContent>
        </Card>
      </div>

      {!data.hasData && (
        <p className="rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs text-amber-800">
          No stored trends yet for {country.name}. Counts stay at zero until the collector stores a snapshot —
          TrendRadar never fills them with estimates.
        </p>
      )}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {ALL_CATEGORIES.map((category) => {
          const count = counts.get(category.id) ?? 0;
          const share = totalClassified > 0 ? Math.round((count / totalClassified) * 100) : 0;
          return (
            <Card key={category.id} className="transition-shadow hover:shadow-soft">
              <CardContent className="space-y-3 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: category.color }} />
                    <p className="text-sm font-semibold text-slate-900">{category.label}</p>
                  </div>
                  <Badge variant="muted">{count}</Badge>
                </div>
                <p className="text-xs leading-relaxed text-slate-500">{category.description}</p>
                <div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${share}%`, backgroundColor: category.color }}
                    />
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-[10px] text-slate-400">
                    <span>{share}% of classified keywords</span>
                    <Link
                      href={`/explore?geo=${geo}&category=${category.id}`}
                      className="inline-flex items-center gap-0.5 font-medium text-brand-600 hover:underline"
                    >
                      Explore <ArrowRight className="h-3 w-3" />
                    </Link>
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Card>
        <CardHeader className="flex-row items-center gap-2 space-y-0">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-violet-50 text-violet-600 ring-1 ring-inset ring-violet-100">
            <Tags className="h-4 w-4" />
          </span>
          <div>
            <CardTitle>Your custom categories</CardTitle>
            <p className="mt-1 text-xs text-slate-500">
              Group keywords by your own terms. Custom categories filter on the Explore page.
            </p>
          </div>
        </CardHeader>
        <CardContent>
          <CategoryManager
            categories={customCategories.map((item) => ({
              id: item.id,
              label: item.label,
              keywords: item.keywords,
            }))}
            systemLabels={ALL_CATEGORIES.map((category) => category.label)}
          />
        </CardContent>
      </Card>

      <p className="text-[11px] text-slate-400">
        Category assignment is TrendRadar&apos;s own keyword classifier: the Google Trends Trending Now RSS feed
        does not publish a category for each query, so unmatched keywords are stored as{" "}
        {getCategory("general").label} rather than being guessed.
      </p>
    </div>
  );
}
