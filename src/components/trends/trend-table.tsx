"use client";

import Link from "next/link";
import { ArrowDownRight, ArrowUpRight, Eye, History, Minus, Sparkles } from "lucide-react";

import { SaveButton } from "@/components/shared/save-button";
import { StatusBadge } from "@/components/shared/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { getCategory } from "@/lib/categories";
import { countryFlag } from "@/lib/countries";
import type { Trend } from "@/lib/types";
import { formatDate, formatNumber } from "@/lib/utils";

interface TrendTableProps {
  trends: Trend[];
  savedIds: string[];
  ideaCounts?: Record<string, number>;
  showCountry?: boolean;
  limit?: number;
}

function DirectionCell({ trend }: { trend: Trend }) {
  if (trend.growthPct === null) {
    return <span className="text-[11px] text-slate-400">No growth data</span>;
  }
  const positive = trend.growthPct > 0;
  const flat = Math.abs(trend.growthPct) < 1;
  const Icon = flat ? Minus : positive ? ArrowUpRight : ArrowDownRight;
  return (
    <span
      className={`inline-flex items-center gap-0.5 text-xs font-medium ${
        flat ? "text-slate-400" : positive ? "text-emerald-600" : "text-rose-500"
      }`}
    >
      <Icon className="h-3.5 w-3.5" />
      {flat ? "flat" : `${Math.abs(Math.round(trend.growthPct))}%`}
    </span>
  );
}

export function TrendTable({
  trends,
  savedIds,
  ideaCounts = {},
  showCountry = true,
  limit,
}: TrendTableProps) {
  const rows = limit ? trends.slice(0, limit) : trends;

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="w-14">Rank</TableHead>
          <TableHead className="min-w-[200px]">Keyword</TableHead>
          <TableHead className="hidden lg:table-cell">Category</TableHead>
          {showCountry && <TableHead className="hidden md:table-cell">Country</TableHead>}
          <TableHead className="hidden xl:table-cell">Traffic est.</TableHead>
          <TableHead>Trend</TableHead>
          <TableHead className="hidden xl:table-cell">First detected</TableHead>
          <TableHead className="hidden whitespace-nowrap lg:table-cell">AI opportunity</TableHead>
          <TableHead className="text-right">Actions</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((trend) => {
          const category = getCategory(trend.category);
          const ideaCount = ideaCounts[trend.id] ?? 0;
          return (
            <TableRow key={trend.id}>
              <TableCell className="text-xs font-medium text-slate-400">#{trend.rank}</TableCell>
              <TableCell>
                <Link href={`/explore/${trend.id}`} className="group block max-w-[260px]">
                  <span className="block truncate text-sm font-medium capitalize text-slate-900 group-hover:text-brand-700">
                    {trend.query}
                  </span>
                  <span className="mt-0.5 block truncate text-[11px] text-slate-400">
                    {trend.observations} observation{trend.observations === 1 ? "" : "s"} ·{" "}
                    {trend.provider === "google-trends-rss" ? "Google Trends RSS" : trend.provider}
                  </span>
                </Link>
              </TableCell>
              <TableCell className="hidden lg:table-cell">
                <span
                  className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${category.accent}`}
                >
                  {category.label}
                </span>
              </TableCell>
              {showCountry && (
                <TableCell className="hidden whitespace-nowrap text-xs text-slate-600 md:table-cell">
                  <span className="mr-1.5">{countryFlag(trend.geo)}</span>
                  {trend.geo}
                </TableCell>
              )}
              <TableCell className="hidden whitespace-nowrap text-xs text-slate-600 xl:table-cell">
                {trend.approxTrafficLabel ? (
                  <span title="Approximate traffic label published by the source">{trend.approxTrafficLabel}</span>
                ) : (
                  <span className="text-slate-300">—</span>
                )}
              </TableCell>
              <TableCell>
                <div className="flex flex-col gap-1">
                  <StatusBadge status={trend.status} />
                  <DirectionCell trend={trend} />
                </div>
              </TableCell>
              <TableCell className="hidden whitespace-nowrap text-xs text-slate-500 xl:table-cell">
                {formatDate(trend.firstDetectedAt)}
              </TableCell>
              <TableCell className="hidden whitespace-nowrap lg:table-cell">
                {ideaCount > 0 ? (
                  <Badge
                    variant="success"
                    className="whitespace-nowrap"
                    title={`${ideaCount} generated YouTube title${ideaCount === 1 ? "" : "s"} ready to review`}
                  >
                    {ideaCount} {ideaCount === 1 ? "title" : "titles"} ready
                  </Badge>
                ) : (
                  <span className="text-[11px] text-slate-300">—</span>
                )}
              </TableCell>
              <TableCell>
                <div className="flex items-center justify-end gap-0.5">
                  <SaveButton trendId={trend.id} initialSaved={savedIds.includes(trend.id)} />
                  <Button
                    asChild
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-slate-400 hover:text-brand-600"
                    title="Generate titles"
                  >
                    <Link href={`/ai-titles?keyword=${encodeURIComponent(trend.query)}&trendId=${trend.id}`}>
                      <Sparkles className="h-4 w-4" />
                      <span className="sr-only">Generate titles</span>
                    </Link>
                  </Button>
                  <Button
                    asChild
                    variant="ghost"
                    size="icon"
                    className="hidden h-8 w-8 text-slate-400 hover:text-brand-600 sm:inline-flex"
                    title="View history"
                  >
                    <Link href={`/explore/${trend.id}#history`}>
                      <History className="h-4 w-4" />
                      <span className="sr-only">View history</span>
                    </Link>
                  </Button>
                  <Button
                    asChild
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-slate-400 hover:text-brand-600"
                    title="View details"
                  >
                    <Link href={`/explore/${trend.id}`}>
                      <Eye className="h-4 w-4" />
                      <span className="sr-only">View details</span>
                    </Link>
                  </Button>
                </div>
              </TableCell>
            </TableRow>
          );
        })}
        {rows.length === 0 && (
          <TableRow>
            <TableCell colSpan={9} className="py-10 text-center text-sm text-slate-500">
              No keywords match the current filters.
              {trends.length === 0 && " Run a collection to fetch the latest trends."}
            </TableCell>
          </TableRow>
        )}
      </TableBody>
    </Table>
  );
}

export function TrafficLabel({ value }: { value: number | null }) {
  return <span>{value === null ? "—" : formatNumber(value)}</span>;
}
