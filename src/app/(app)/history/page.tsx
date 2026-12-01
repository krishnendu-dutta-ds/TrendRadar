import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2, Clock, Database, History, XCircle } from "lucide-react";

import { PageHeader } from "@/components/layout/page-header";
import { CountrySelect } from "@/components/shared/country-select";
import { RangeSelect } from "@/components/shared/range-select";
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
import { DEFAULT_GEO, getCountry, isSupportedGeo } from "@/lib/countries";
import { getHistoryData } from "@/lib/data/queries";
import { getStore } from "@/lib/store";
import { formatDateTime } from "@/lib/utils";

export const metadata: Metadata = { title: "Trend History" };
export const dynamic = "force-dynamic";

export default async function HistoryPage({
  searchParams,
}: {
  searchParams: Promise<{ geo?: string; days?: string }>;
}) {
  const user = await requireUser("/history");
  const params = await searchParams;
  const settings = await getStore().getSettings(user.uid);
  const geo = params.geo && isSupportedGeo(params.geo) ? params.geo.toUpperCase() : settings.defaultGeo ?? DEFAULT_GEO;
  const days = Math.min(Math.max(Number.parseInt(params.days ?? "7", 10) || 7, 1), 30);
  const country = getCountry(geo);

  const data = await getHistoryData({ geo, days });
  const totalObservations = data.trends.reduce((sum, trend) => sum + trend.observations, 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Trend History"
        description={`Every stored observation for ${country.name}. History only grows as the collector runs — nothing is backfilled or estimated.`}
        actions={
          <>
            <CountrySelect value={geo} />
            <RangeSelect value={String(days)} />
          </>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardContent className="flex items-center gap-3 p-4">
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-brand-50 text-brand-600 ring-1 ring-inset ring-brand-100">
              <Database className="h-4 w-4" />
            </span>
            <div>
              <p className="text-xs text-slate-500">Stored snapshots</p>
              <p className="text-lg font-semibold">{data.snapshotCount}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-3 p-4">
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-emerald-50 text-emerald-600 ring-1 ring-inset ring-emerald-100">
              <History className="h-4 w-4" />
            </span>
            <div>
              <p className="text-xs text-slate-500">Keywords observed</p>
              <p className="text-lg font-semibold">{data.trends.length}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-3 p-4">
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-violet-50 text-violet-600 ring-1 ring-inset ring-violet-100">
              <Clock className="h-4 w-4" />
            </span>
            <div>
              <p className="text-xs text-slate-500">Total observations</p>
              <p className="text-lg font-semibold">{totalObservations}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-slate-500">Coverage window</p>
            <p className="mt-1 text-sm font-semibold">
              {data.firstCollectedAt ? formatDateTime(data.firstCollectedAt) : "No data"}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-400">
              to {data.lastCollectedAt ? formatDateTime(data.lastCollectedAt) : "—"}
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Collection runs</CardTitle>
            <p className="mt-1 text-xs text-slate-500">
              Each run is logged with its outcome so failures are visible instead of silent.
            </p>
          </CardHeader>
          <CardContent className="px-0 pb-0">
            {data.runs.length === 0 ? (
              <p className="px-4 py-10 text-center text-xs text-slate-400">
                No runs logged for {country.name} in this window.
              </p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Finished</TableHead>
                    <TableHead>Result</TableHead>
                    <TableHead>Items</TableHead>
                    <TableHead className="hidden sm:table-cell">Attempts</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.runs.slice(0, 15).map((run) => (
                    <TableRow key={run.id}>
                      <TableCell className="whitespace-nowrap text-xs text-slate-600">
                        {formatDateTime(run.finishedAt)}
                      </TableCell>
                      <TableCell>
                        {run.ok ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600">
                            <CheckCircle2 className="h-3.5 w-3.5" /> ok
                          </span>
                        ) : (
                          <span
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-rose-500"
                            title={run.error ?? "Collection failed"}
                          >
                            <XCircle className="h-3.5 w-3.5" /> failed
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="text-xs">{run.collected}</TableCell>
                      <TableCell className="hidden text-xs sm:table-cell">{run.attempts}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Most observed keywords</CardTitle>
            <p className="mt-1 text-xs text-slate-500">
              Observation count per keyword in the selected window. More observations make trend
              classification more reliable.
            </p>
          </CardHeader>
          <CardContent className="px-0 pb-0">
            {data.trends.length === 0 ? (
              <p className="px-4 py-10 text-center text-xs text-slate-400">No keywords stored yet.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Keyword</TableHead>
                    <TableHead>Observations</TableHead>
                    <TableHead className="hidden sm:table-cell">First detected</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {[...data.trends]
                    .sort((a, b) => b.observations - a.observations)
                    .slice(0, 12)
                    .map((trend) => (
                      <TableRow key={trend.id}>
                        <TableCell>
                          <Link
                            href={`/explore/${trend.id}`}
                            className="block max-w-[220px] truncate text-sm font-medium capitalize text-slate-900 hover:text-brand-700"
                          >
                            {trend.query}
                          </Link>
                        </TableCell>
                        <TableCell>
                          <Badge variant={trend.observations >= 3 ? "success" : "muted"}>
                            {trend.observations}
                          </Badge>
                        </TableCell>
                        <TableCell className="hidden whitespace-nowrap text-xs text-slate-500 sm:table-cell">
                          {formatDateTime(trend.firstDetectedAt)}
                        </TableCell>
                      </TableRow>
                    ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>

      <p className="text-[11px] text-slate-400">
        Trend classification needs at least three observations; below that keywords are labelled
        &ldquo;Insufficient data&rdquo;. Collection frequency is 10 minutes on a paid Vercel plan or via the
        included GitHub Actions schedule, which affects how quickly history accumulates.
      </p>
    </div>
  );
}
