"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bookmark, Copy, ExternalLink, Loader2, Sparkles, Trash2 } from "lucide-react";

import { EmptyState } from "@/components/shared/empty-state";
import { StatusBadge } from "@/components/shared/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "@/components/ui/sonner";
import { getCategory } from "@/lib/categories";
import { countryFlag } from "@/lib/countries";
import { CONTENT_TYPE_LABELS } from "@/lib/settings";
import type { ContentType, TrendStatus } from "@/lib/types";
import { formatDate, formatDateTime } from "@/lib/utils";

interface SavedKeyword {
  id: string;
  trendId: string;
  query: string;
  geo: string;
  category: string;
  note: string | null;
  approxTraffic: number | null;
  status: TrendStatus | null;
  savedAt: string;
}

interface SavedTitle {
  id: string;
  trendId: string | null;
  keyword: string;
  text: string;
  contentType: ContentType;
  qualityScore: number;
  createdAt: string;
}

export function SavedTabs({
  trends,
  titles,
}: {
  trends: SavedKeyword[];
  titles: SavedTitle[];
}) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);

  async function removeKeyword(trendId: string) {
    setBusyId(trendId);
    try {
      const response = await fetch("/api/saved", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ trendId }),
      });
      if (!response.ok) throw new Error("Could not remove the saved keyword.");
      toast.success("Removed from saved trends.");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not remove the saved keyword.");
    } finally {
      setBusyId(null);
    }
  }

  async function removeTitle(id: string) {
    setBusyId(id);
    try {
      const response = await fetch(`/api/titles/save?id=${encodeURIComponent(id)}`, { method: "DELETE" });
      if (!response.ok) throw new Error("Could not remove the saved title.");
      toast.success("Title removed.");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not remove the saved title.");
    } finally {
      setBusyId(null);
    }
  }

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Copied to clipboard.");
    } catch {
      toast.error("Your browser blocked clipboard access.");
    }
  }

  return (
    <Tabs defaultValue="keywords">
      <TabsList>
        <TabsTrigger value="keywords">Keywords ({trends.length})</TabsTrigger>
        <TabsTrigger value="titles">Titles ({titles.length})</TabsTrigger>
      </TabsList>

      <TabsContent value="keywords">
        {trends.length === 0 ? (
          <EmptyState
            icon={Bookmark}
            title="No saved keywords yet"
            description="Bookmark a keyword from Today's Trends or Explore Keywords and it will appear here with its latest stored status."
            action={
              <Button asChild size="sm">
                <Link href="/trends">Browse today&apos;s trends</Link>
              </Button>
            }
          />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {trends.map((item) => {
              const category = getCategory(item.category);
              return (
                <Card key={item.id}>
                  <CardContent className="space-y-3 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <Link
                        href={`/explore/${item.trendId}`}
                        className="min-w-0 text-sm font-semibold capitalize text-slate-900 hover:text-brand-700"
                      >
                        <span className="line-clamp-2">{item.query}</span>
                      </Link>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 shrink-0 text-slate-400 hover:text-rose-600"
                        onClick={() => removeKeyword(item.trendId)}
                        disabled={busyId === item.trendId}
                        aria-label={`Remove ${item.query}`}
                      >
                        {busyId === item.trendId ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="h-3.5 w-3.5" />
                        )}
                      </Button>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${category.accent}`}
                      >
                        {category.label}
                      </span>
                      {item.status && <StatusBadge status={item.status} />}
                      <Badge variant="muted">
                        {countryFlag(item.geo)} {item.geo}
                      </Badge>
                    </div>

                    {item.note && <p className="text-xs text-slate-600">{item.note}</p>}

                    <div className="flex items-center justify-between text-[11px] text-slate-400">
                      <span>Saved {formatDate(item.savedAt)}</span>
                      <div className="flex items-center gap-1">
                        <Button asChild variant="ghost" size="sm" className="h-7 gap-1 px-2 text-[11px]">
                          <Link href={`/ai-titles?keyword=${encodeURIComponent(item.query)}&trendId=${item.trendId}`}>
                            <Sparkles className="h-3 w-3" /> Titles
                          </Link>
                        </Button>
                        <Button asChild variant="ghost" size="sm" className="h-7 gap-1 px-2 text-[11px]">
                          <Link href={`/explore/${item.trendId}`}>
                            Details <ExternalLink className="h-3 w-3" />
                          </Link>
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </TabsContent>

      <TabsContent value="titles">
        {titles.length === 0 ? (
          <EmptyState
            icon={Sparkles}
            title="No saved titles yet"
            description="Generate titles from the AI Title Generator and use the save action on any suggestion you want to keep."
            action={
              <Button asChild size="sm">
                <Link href="/ai-titles">Open the title generator</Link>
              </Button>
            }
          />
        ) : (
          <ul className="space-y-2">
            {titles.map((title) => (
              <li key={title.id} className="card-surface flex items-start justify-between gap-3 p-4">
                <div className="min-w-0 space-y-1.5">
                  <p className="text-sm font-medium text-slate-900">{title.text}</p>
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                    <Badge variant="secondary">{CONTENT_TYPE_LABELS[title.contentType] ?? title.contentType}</Badge>
                    {title.keyword && <span>Keyword: {title.keyword}</span>}
                    <span>· Quality {title.qualityScore}/100</span>
                    <span>· {formatDateTime(title.createdAt)}</span>
                  </div>
                  <p className="text-[10px] text-slate-400">
                    Quality score is TrendRadar&apos;s own heuristic, not a Google ranking prediction.
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-slate-400 hover:text-brand-600"
                    onClick={() => copy(title.text)}
                    aria-label="Copy title"
                  >
                    <Copy className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-slate-400 hover:text-rose-600"
                    onClick={() => removeTitle(title.id)}
                    disabled={busyId === title.id}
                    aria-label="Delete saved title"
                  >
                    {busyId === title.id ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Trash2 className="h-4 w-4" />
                    )}
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </TabsContent>
    </Tabs>
  );
}
