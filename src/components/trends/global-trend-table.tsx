import Link from "next/link";
import { Eye, Sparkles } from "lucide-react";

import { SaveButton } from "@/components/shared/save-button";
import { StatusBadge } from "@/components/shared/status-badge";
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
import type { GlobalYouTubeTitle } from "@/lib/data/queries";
import type { GlobalTrendItem } from "@/lib/global-trends";

interface GlobalTrendTableProps {
  items: GlobalTrendItem[];
  savedIds: string[];
  youtubeTitles?: Record<string, GlobalYouTubeTitle>;
}

function shortModel(model: string): string {
  const parts = model.split("/");
  return parts[parts.length - 1] || model;
}

/**
 * Combined worldwide ranking: one row per keyword, the countries that carried
 * it, and the stored YouTube title for that keyword when one was generated.
 */
export function GlobalTrendTable({ items, savedIds, youtubeTitles = {} }: GlobalTrendTableProps) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="w-12 whitespace-nowrap">Rank</TableHead>
          <TableHead className="min-w-[200px]">Keyword</TableHead>
          <TableHead className="hidden whitespace-nowrap lg:table-cell">Category</TableHead>
          <TableHead className="whitespace-nowrap">Countries</TableHead>
          <TableHead className="hidden min-w-[300px] md:table-cell">Trending YouTube title</TableHead>
          <TableHead className="hidden whitespace-nowrap xl:table-cell">Best rank</TableHead>
          <TableHead
            className="hidden whitespace-nowrap xl:table-cell"
            title="Approximate traffic label published by the source"
          >
            Traffic
          </TableHead>
          <TableHead className="whitespace-nowrap">Status</TableHead>
          <TableHead className="w-[110px] whitespace-nowrap text-right">Actions</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {items.map((item) => {
          const category = getCategory(item.category);
          const flags = item.sources.slice(0, 4).map((source) => source.flag).join(" ");
          const detail = item.sources.map((source) => `${source.name} #${source.rank}`).join(" · ");
          const title = youtubeTitles[item.normalizedQuery];
          return (
            <TableRow key={item.normalizedQuery}>
              <TableCell className="text-xs font-medium text-slate-400">#{item.rank}</TableCell>
              <TableCell>
                <Link href={`/explore/${item.trendId}`} className="group block max-w-[280px]" title={item.query}>
                  <span className="line-clamp-2 break-words text-sm font-medium capitalize leading-snug text-slate-900 group-hover:text-brand-700">
                    {item.query}
                  </span>
                  <span className="mt-0.5 block whitespace-nowrap text-[11px] text-slate-400">
                    {item.observations} observation{item.observations === 1 ? "" : "s"} ·{" "}
                    {item.countryCount === 1 ? "1 country feed" : `${item.countryCount} country feeds`}
                  </span>
                </Link>
              </TableCell>
              <TableCell className="hidden lg:table-cell">
                <span
                  className={`inline-flex items-center whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${category.accent}`}
                >
                  {category.label}
                </span>
              </TableCell>
              <TableCell>
                <div className="flex flex-col gap-0.5 whitespace-nowrap" title={detail}>
                  <span className="text-sm leading-none">{flags}</span>
                  <span className="text-[11px] text-slate-500">
                    {item.countryCount === 1 ? item.sources[0].name : `${item.countryCount} countries`}
                  </span>
                </div>
              </TableCell>
              <TableCell className="hidden md:table-cell">
                {title ? (
                  <div className="max-w-[420px] min-w-[280px]">
                    <p className="break-words text-xs leading-snug text-slate-800">{title.text}</p>
                    <p className="mt-0.5 whitespace-nowrap text-[10px] text-slate-400">
                      AI-generated · {shortModel(title.model)}
                      {title.source === "ideas" ? " · daily ideas" : ""}
                    </p>
                    {title.keywords.length > 0 && (
                      <p className="mt-0.5 break-words text-[10px] leading-snug text-slate-500">
                        <span className="font-medium text-slate-600">Keywords:</span>{" "}
                        {title.keywords.slice(0, 3).join(" · ")}
                      </p>
                    )}
                  </div>
                ) : (
                  <Link
                    href={`/ai-titles?keyword=${encodeURIComponent(item.query)}&trendId=${encodeURIComponent(item.trendId)}`}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-brand-600 hover:underline"
                  >
                    <Sparkles className="h-3 w-3" />
                    Generate title
                  </Link>
                )}
              </TableCell>
              <TableCell className="hidden whitespace-nowrap text-xs text-slate-600 xl:table-cell">
                #{item.bestRank}
                <span className="ml-1 text-[10px] text-slate-400">{item.geo}</span>
              </TableCell>
              <TableCell className="hidden whitespace-nowrap text-xs text-slate-600 xl:table-cell">
                {item.approxTrafficLabel ? (
                  <span title="Approximate traffic label published by the source">{item.approxTrafficLabel}</span>
                ) : (
                  <span className="text-slate-300">—</span>
                )}
              </TableCell>
              <TableCell className="whitespace-nowrap">
                <StatusBadge status={item.status} />
              </TableCell>
              <TableCell>
                <div className="flex items-center justify-end gap-0.5">
                  <SaveButton trendId={item.trendId} initialSaved={savedIds.includes(item.trendId)} />
                  <Button
                    asChild
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-slate-400 hover:text-brand-600"
                    title="Generate titles"
                  >
                    <Link href={`/ai-titles?keyword=${encodeURIComponent(item.query)}&trendId=${encodeURIComponent(item.trendId)}`}>
                      <Sparkles className="h-4 w-4" />
                      <span className="sr-only">Generate titles</span>
                    </Link>
                  </Button>
                  <Button
                    asChild
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-slate-400 hover:text-brand-600"
                    title="View details"
                  >
                    <Link href={`/explore/${item.trendId}`}>
                      <Eye className="h-4 w-4" />
                      <span className="sr-only">View details</span>
                    </Link>
                  </Button>
                </div>
              </TableCell>
            </TableRow>
          );
        })}
        {items.length === 0 && (
          <TableRow>
            <TableCell colSpan={9} className="py-10 text-center text-sm text-slate-500">
              No global keywords match these filters. Clear the category or search term to see the full combined list.
            </TableCell>
          </TableRow>
        )}
      </TableBody>
    </Table>
  );
}
