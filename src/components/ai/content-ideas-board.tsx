"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, RefreshCw, Sparkles } from "lucide-react";

import { CopyButton } from "@/components/shared/copy-button";
import { EmptyState } from "@/components/shared/empty-state";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "@/components/ui/sonner";
import { SaveButton } from "@/components/shared/save-button";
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

export function ContentIdeasBoard({
  ideas,
  geo,
  configured,
  localModel,
  remaining,
}: {
  ideas: ContentIdea[];
  geo: string;
  configured: boolean;
  localModel: boolean;
  remaining: number;
}) {
  const router = useRouter();
  const [filter, setFilter] = useState("all");
  const [busy, setBusy] = useState(false);

  async function regenerate(force: boolean) {
    setBusy(true);
    try {
      const response = await fetch("/api/content-ideas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ geo, limit: 20, force }),
      });
      const body = (await response.json()) as {
        error?: string;
        generated?: number;
        skipped?: number;
        errors?: string[];
      };
      if (!response.ok) throw new Error(body.error ?? "Could not generate content ideas.");

      if ((body.generated ?? 0) === 0) {
        toast.info(
          body.skipped
            ? "Every eligible keyword already has an idea for today. Use Regenerate all to refresh."
            : "No eligible keywords yet. Collect trends first.",
        );
      } else {
        toast.success(`${body.generated} content ideas generated`);
        if (body.errors && body.errors.length > 0) {
          toast.warning(`${body.errors.length} keyword(s) failed and were skipped.`);
        }
      }
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not generate content ideas.");
    } finally {
      setBusy(false);
    }
  }

  const visible = ideas
    .map((idea) => ({
      ...idea,
      titles:
        filter === "all" ? idea.titles : idea.titles.filter((title) => title.contentType === filter),
    }))
    .filter((idea) => idea.titles.length > 0);

  return (
    <div className="space-y-4">
      {!configured && (
        <Alert variant="warning">
          <Sparkles />
          <AlertDescription>
            Configure an AI provider to generate content ideas. Until one is available, the board stays empty
            rather than showing invented titles.
          </AlertDescription>
        </Alert>
      )}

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
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" className="gap-1.5 bg-white" onClick={() => regenerate(false)} disabled={busy || !configured}>
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
            Generate missing
          </Button>
          <Button variant="ghost" size="sm" className="gap-1.5" onClick={() => regenerate(true)} disabled={busy || !configured}>
            <RefreshCw className="h-3.5 w-3.5" />
            Regenerate all
          </Button>
        </div>
      </div>

      <p className="text-[11px] text-slate-400">
        {localModel ? "Local inference does not consume hosted API tokens. " : `${remaining} hosted AI requests remaining today. `}
        {localModel ? "Local runs process one keyword at a time." : "Generation is capped at 20 keywords per run."}
      </p>

      {visible.length === 0 ? (
        <EmptyState
          icon={Sparkles}
          title="No content ideas for this filter"
          description={
            configured
              ? "Generate ideas for today's top eligible keywords. Each idea includes five titles, one per channel, and a short opportunity explanation."
              : "Configure a local Hugging Face model or enable Gemini mode to generate daily content ideas."
          }
        />
      ) : (
        <div className="grid gap-4 xl:grid-cols-2">
          {visible.map((idea) => (
            <Card key={idea.id}>
              <CardContent className="space-y-3 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-medium text-slate-400">#{idea.rank}</span>
                      <h3 className="truncate text-sm font-semibold capitalize text-slate-900">{idea.keyword}</h3>
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      {idea.geo} · {idea.category} · {idea.model}
                    </p>
                  </div>
                  <Badge variant="secondary">{idea.titles.length} titles</Badge>
                </div>

                <p className="text-xs leading-relaxed text-slate-600">{idea.opportunity}</p>
                {idea.angle && (
                  <p className="rounded-lg bg-slate-50 px-2.5 py-2 text-[11px] leading-relaxed text-slate-500">
                    <span className="font-medium text-slate-600">Angle:</span> {idea.angle}
                  </p>
                )}

                <ul className="space-y-2">
                  {idea.titles.map((title) => (
                    <li key={title.text} className="rounded-lg border border-border/70 p-2.5">
                      <p className="text-xs leading-snug text-slate-800">{title.text}</p>
                      <div className="mt-1.5 flex items-center justify-between gap-2">
                        <span className="text-[10px] text-slate-400">
                          {CONTENT_TYPE_LABELS[title.contentType] ?? title.contentType} · quality{" "}
                          {title.qualityScore}
                        </span>
                        <div className="flex items-center gap-0.5">
                          <CopyButton value={title.text} size="icon" className="h-6 w-6" />
                          {idea.trendId && (
                            <SaveButton trendId={idea.trendId} initialSaved={false} className="h-6 w-6" />
                          )}
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
