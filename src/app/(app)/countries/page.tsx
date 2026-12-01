import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Globe } from "lucide-react";

import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { requireUser } from "@/lib/auth";
import { collectionGeos, COUNTRIES, getCountry } from "@/lib/countries";
import { getStore } from "@/lib/store";
import { formatDateTime, formatRelative } from "@/lib/utils";

export const metadata: Metadata = { title: "Countries" };
export const dynamic = "force-dynamic";

export default async function CountriesPage() {
  await requireUser("/countries");
  const store = getStore();
  const [summaries, runs] = await Promise.all([store.listGeoSummaries(), store.listRuns(40)]);

  const summaryByGeo = new Map(summaries.map((summary) => [summary.geo, summary]));
  const scheduled = new Set(collectionGeos());
  const lastRunByGeo = new Map<string, (typeof runs)[number]>();
  for (const run of runs) {
    if (!lastRunByGeo.has(run.geo)) lastRunByGeo.set(run.geo, run);
  }

  const rows = COUNTRIES.map((country) => {
    const summary = summaryByGeo.get(country.geo);
    const run = lastRunByGeo.get(country.geo);
    return {
      country,
      count: summary?.itemCount ?? 0,
      collectedAt: summary?.collectedAt ?? null,
      topQueries: summary?.topQueries ?? [],
      scheduled: scheduled.has(country.geo),
      lastRun: run ?? null,
    };
  }).sort((a, b) => b.count - a.count);

  const withData = rows.filter((row) => row.count > 0).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Countries"
        description="Google Trends publishes a ranked Trending Now feed per market. Coverage here is exactly what TrendRadar has stored for each country."
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-slate-500">Supported markets</p>
            <p className="mt-1 text-2xl font-semibold tracking-tight">{COUNTRIES.length}</p>
            <p className="mt-1 text-[11px] text-slate-400">Geo codes accepted by the RSS feed</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-slate-500">Markets with stored data</p>
            <p className="mt-1 text-2xl font-semibold tracking-tight">{withData}</p>
            <p className="mt-1 text-[11px] text-slate-400">At least one keyword in the latest snapshot</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-slate-500">Scheduled markets</p>
            <p className="mt-1 text-2xl font-semibold tracking-tight">{scheduled.size}</p>
            <p className="mt-1 text-[11px] text-slate-400">Via TRENDRADAR_COLLECT_GEOS each cron run</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="px-0 pb-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Country</TableHead>
                <TableHead>Latest keywords</TableHead>
                <TableHead className="hidden md:table-cell">Top queries</TableHead>
                <TableHead className="hidden lg:table-cell">Last collected</TableHead>
                <TableHead className="hidden xl:table-cell">Last run</TableHead>
                <TableHead className="text-right">Open</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.country.geo}>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <span className="text-base">{row.country.flag}</span>
                      <div>
                        <p className="text-sm font-medium text-slate-900">{row.country.name}</p>
                        <p className="text-[11px] text-slate-400">
                          {row.country.geo} · {row.country.region}
                        </p>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold">{row.count}</span>
                      {row.scheduled && <Badge variant="muted">scheduled</Badge>}
                    </div>
                  </TableCell>
                  <TableCell className="hidden max-w-[280px] md:table-cell">
                    {row.topQueries.length > 0 ? (
                      <span className="block truncate text-xs text-slate-600">{row.topQueries.join(" · ")}</span>
                    ) : (
                      <span className="text-xs text-slate-300">No snapshot yet</span>
                    )}
                  </TableCell>
                  <TableCell className="hidden whitespace-nowrap text-xs text-slate-500 lg:table-cell">
                    {row.collectedAt ? formatRelative(row.collectedAt) : "—"}
                  </TableCell>
                  <TableCell className="hidden whitespace-nowrap text-xs xl:table-cell">
                    {row.lastRun ? (
                      <span className={row.lastRun.ok ? "text-emerald-600" : "text-rose-500"}>
                        {row.lastRun.ok ? `ok · ${row.lastRun.collected} items` : "failed"} ·{" "}
                        {formatDateTime(row.lastRun.finishedAt)}
                      </span>
                    ) : (
                      <span className="text-slate-300">No run logged</span>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1">
                      <Link
                        href={`/dashboard?geo=${row.country.geo}`}
                        className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-brand-600 hover:bg-brand-50"
                      >
                        Overview <ArrowRight className="h-3 w-3" />
                      </Link>
                      <Link
                        href={`/explore?geo=${row.country.geo}`}
                        className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-50"
                      >
                        <Globe className="h-3 w-3" /> Explore
                      </Link>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <p className="text-[11px] text-slate-400">
        A market with no rows has never been collected. Add it to TRENDRADAR_COLLECT_GEOS to include it in
        the scheduled collection, or trigger a one-off collection from the Overview page after selecting it.
        Google Trends coverage varies by market; unavailable markets are logged as failed runs and retried.
      </p>
    </div>
  );
}
