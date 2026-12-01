"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Lightbulb, Sparkles } from "lucide-react";

import { CopyButton } from "@/components/shared/copy-button";
import { EmptyState } from "@/components/shared/empty-state";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CONTENT_TYPE_LABELS } from "@/lib/settings";
import type { ContentIdea } from "@/lib/types";

const FILTERS = [
  { value: "all", label: "All" },
  { value: "seo_blog", label: "Blog" },
  { value: "youtube", label: "YouTube" },
  { value: "social", label: "Social" },
  { value: "news_headline", label: "News" },
  { value: "marketing", label: "Marketing" },
];

export function DailyIdeasPreview({ ideas, configured }: { ideas: ContentIdea[]; configured: boolean }) {
  const [filter, setFilter] = useState("all");

  const visible = ideas
    .map((idea) => ({
      ...idea,
      titles:
        filter === "all" ? idea.titles : idea.titles.filter((title) => title.contentType === filter),
    }))
    .filter((idea) => idea.titles.length > 0)
    .slice(0, 3);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs value={filter} onValueChange={setFilter}>
          <TabsList>
            {FILTERS.map((item) => (
              <TabsTrigger key={item.value} value={item.value}>
                {item.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        <Link href="/content-ideas" className="inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:underline">
          View all daily ideas
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {visible.length === 0 ? (
        <EmptyState
          icon={Lightbulb}
          title={ideas.length === 0 ? "No content ideas generated today yet" : "No titles for this content type"}
          description={
            configured
              ? "The daily job prepares five titles for each of the top 20 eligible keywords. You can also trigger it manually from the AI Insights page."
              : "Add GEMINI_API_KEY to generate daily content ideas. Until then TrendRadar shows collected trends only."
          }
          action={
            <Link href="/content-ideas" className="text-xs font-medium text-brand-600 hover:underline">
              Open Daily Content Ideas
            </Link>
          }
        />
      ) : (
        <div className="grid gap-3 lg:grid-cols-3">
          {visible.map((idea) => (
            <div key={idea.id} className="rounded-xl border border-border/80 bg-white p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold capitalize text-slate-900">{idea.keyword}</p>
                  <p className="mt-0.5 text-[11px] text-slate-400">Rank #{idea.rank} · {idea.category}</p>
                </div>
                <Badge variant="secondary">{idea.titles.length} titles</Badge>
              </div>
              <p className="mt-2 line-clamp-2 text-[11px] leading-relaxed text-slate-500">{idea.opportunity}</p>
              <ul className="mt-3 space-y-2">
                {idea.titles.slice(0, 2).map((title) => (
                  <li key={title.text} className="group flex items-start justify-between gap-2 rounded-lg bg-slate-50/70 p-2">
                    <div className="min-w-0">
                      <p className="text-[11px] leading-snug text-slate-800">{title.text}</p>
                      <p className="mt-0.5 text-[10px] text-slate-400">
                        {CONTENT_TYPE_LABELS[title.contentType] ?? title.contentType} · score {title.qualityScore}
                      </p>
                    </div>
                    <CopyButton value={title.text} size="icon" className="h-6 w-6 opacity-0 group-hover:opacity-100" />
                  </li>
                ))}
              </ul>
              <Link
                href={`/content-ideas?search=${encodeURIComponent(idea.keyword)}`}
                className="mt-3 inline-flex items-center gap-1 text-[11px] font-medium text-brand-600 hover:underline"
              >
                <Sparkles className="h-3 w-3" />
                Open idea
              </Link>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
