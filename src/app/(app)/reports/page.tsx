import type { Metadata } from "next";
import Link from "next/link";
import { CalendarRange, FileText, Layers } from "lucide-react";

import { PageHeader } from "@/components/layout/page-header";
import { CountrySelect } from "@/components/shared/country-select";
import { RangeSelect } from "@/components/shared/range-select";
import { TrendExportControls } from "@/components/reports/trend-export-controls";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { requireUser } from "@/lib/auth";
import { getCategory } from "@/lib/categories";
import { getCountry, resolveCountryGeo } from "@/lib/countries";
import { getReportsData } from "@/lib/data/queries";
import { getStore } from "@/lib/store";
import { DATA_RETENTION_DAYS, dateKeyDaysAgo, utcDateKey } from "@/lib/store/dates";
import { formatDateTime, formatNumber } from "@/lib/utils";

export const metadata: Metadata = { title: "Reports" };
export const dynamic = "force-dynamic";

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ geo?: string; days?: string }>;
}) {
  const user = await requireUser("/reports");
  const params = await searchParams;
  const settings = await getStore().getSettings(user.uid);
  const geo = resolveCountryGeo(params.geo, settings.defaultGeo);
  const days = Math.min(Math.max(Number.parseInt(params.days ?? "7", 10) || 7, 1), 30);
  const country = getCountry(geo);

  const data = await getReportsData({ geo, days });
  const totalCategoryCount = data.categories.reduce((sum, entry) => sum + entry.count, 0);
  const today = utcDateKey();
  const minimumExportDate = dateKeyDaysAgo(DATA_RETENTION_DAYS - 1);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports"
        description={`A snapshot of stored trend data for ${country.name} over the last ${days} days. Exports include only observations, never estimated volumes.`}
        actions={
          <>
            <CountrySelect value={geo} />
            <RangeSelect value={String(days)} />
          </>
        }
      />

      <div className="flex flex-wrap items-end justify-between gap-3 rounded-xl border border-border bg-white p-4">
        <div>
          <p className="text-sm font-semibold text-slate-800">Export observations</p>
          <p className="mt-1 text-xs text-slate-500">
            Choose one date or a range within the last {DATA_RETENTION_DAYS} days.
          </p>
        </div>
        <TrendExportControls
          geo={geo}
          initialFrom={minimumExportDate}
          initialTo={today}
          minDate={minimumExportDate}
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-slate-500">Keywords in report</p>
            <p className="mt-1 text-2xl font-semibold tracking-tight">{formatNumber(data.total)}</p>
            <p className="mt-1 text-[11px] text-slate-400">Distinct keywords stored in the window</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-slate-500">Content ideas stored</p>
            <p className="mt-1 text-2xl font-semibold tracking-tight">{data.ideas.length}</p>
            <p className="mt-1 text-[11px] text-slate-400">Generated once per eligible keyword</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-slate-500">Categories represented</p>
            <p className="mt-1 text-2xl font-semibold tracking-tight">
              {data.categories.filter((entry) => entry.count > 0).length}
            </p>
            <p className="mt-1 text-[11px] text-slate-400">Auto-classified by TrendRadar</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-slate-500">Generated at</p>
            <p className="mt-1 text-sm font-semibold">{formatDateTime(data.generatedAt)}</p>
            <p className="mt-1 text-[11px] text-slate-400">Regenerate by reloading the page</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader className="flex-row items-center gap-2 space-y-0">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-emerald-50 text-emerald-600 ring-1 ring-inset ring-emerald-100">
              <FileText className="h-4 w-4" />
            </span>
            <div>
              <CardTitle>Top keywords by source traffic</CardTitle>
              <p className="mt-1 text-xs text-slate-500">
                Ranked by the approximate traffic label published by the source.
              </p>
            </div>
          </CardHeader>
          <CardContent className="px-0 pb-0">
            {data.top.length === 0 ? (
              <p className="px-4 py-10 text-center text-xs text-slate-400">
                The source did not provide traffic labels for the stored keywords in this window.
              </p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Keyword</TableHead>
                    <TableHead>Source traffic</TableHead>
                    <TableHead className="hidden sm:table-cell">Category</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.top.map((trend) => (
                    <TableRow key={trend.id}>
                      <TableCell>
                        <Link
                          href={`/explore/${trend.id}`}
                          className="block max-w-[220px] truncate text-sm font-medium capitalize hover:text-brand-700"
                        >
                          {trend.query}
                        </Link>
                      </TableCell>
                      <TableCell className="text-xs text-slate-600">
                        {trend.approxTrafficLabel ?? "—"}
                      </TableCell>
                      <TableCell className="hidden sm:table-cell">
                        <Badge variant="muted">{getCategory(trend.category).label}</Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center gap-2 space-y-0">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-violet-50 text-violet-600 ring-1 ring-inset ring-violet-100">
              <Layers className="h-4 w-4" />
            </span>
            <div>
              <CardTitle>Category breakdown</CardTitle>
              <p className="mt-1 text-xs text-slate-500">Share of classified keywords in this window.</p>
            </div>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {data.categories.filter((entry) => entry.count > 0).length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-400">No classified keywords yet.</p>
            ) : (
              data.categories
                .filter((entry) => entry.count > 0)
                .map((entry) => {
                  const category = getCategory(entry.category);
                  const share = totalCategoryCount > 0 ? Math.round((entry.count / totalCategoryCount) * 100) : 0;
                  return (
                    <div key={entry.category}>
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-slate-700">{entry.label}</span>
                        <span className="text-slate-400">
                          {entry.count} · {share}%
                        </span>
                      </div>
                      <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${share}%`, backgroundColor: category.color }}
                        />
                      </div>
                    </div>
                  );
                })
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex-row items-center gap-2 space-y-0">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-slate-100 text-slate-600 ring-1 ring-inset ring-slate-200">
            <CalendarRange className="h-4 w-4" />
          </span>
          <div>
            <CardTitle>Recent collection runs</CardTitle>
            <p className="mt-1 text-xs text-slate-500">
              The data foundation for this report. Failed runs are listed with their error.
            </p>
          </div>
        </CardHeader>
        <CardContent className="px-0 pb-0">
          {data.runs.length === 0 ? (
            <p className="px-4 py-10 text-center text-xs text-slate-400">No runs logged yet.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Finished</TableHead>
                  <TableHead>Country</TableHead>
                  <TableHead>Result</TableHead>
                  <TableHead className="hidden sm:table-cell">New</TableHead>
                  <TableHead className="hidden sm:table-cell">Updated</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.runs.map((run) => (
                  <TableRow key={run.id}>
                    <TableCell className="whitespace-nowrap text-xs text-slate-600">
                      {formatDateTime(run.finishedAt)}
                    </TableCell>
                    <TableCell className="text-xs">
                      {countryFlagSafe(run.geo)} {run.geo}
                    </TableCell>
                    <TableCell>
                      <Badge variant={run.ok ? "success" : "destructive"}>{run.ok ? "ok" : "failed"}</Badge>
                    </TableCell>
                    <TableCell className="hidden text-xs sm:table-cell">{run.inserted}</TableCell>
                    <TableCell className="hidden text-xs sm:table-cell">{run.updated}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <div className="rounded-lg border border-border bg-slate-50/60 p-4 text-[11px] leading-relaxed text-slate-500">
        <p className="font-semibold text-slate-700">What this report contains</p>
        <p className="mt-1">
          Keywords, source rank, the source&apos;s approximate traffic label, TrendRadar&apos;s derived rank
          index and growth estimate, the auto-assigned category and observation timestamps. Google does not
          publish exact search volumes, so no exact volume, CPC or keyword-difficulty figure is included or
          implied. Growth is computed only between observations with comparable traffic labels.
        </p>
      </div>
    </div>
  );
}

function countryFlagSafe(geo: string): string {
  return getCountry(geo).flag;
}
