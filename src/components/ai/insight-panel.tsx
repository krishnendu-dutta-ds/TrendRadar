"use client";

import { useState } from "react";
import Link from "next/link";
import { Brain, Loader2, RefreshCw, Sparkles } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/sonner";
import type { AiInsight } from "@/lib/types";
import { formatRelative } from "@/lib/utils";

function Section({ title, body }: { title: string; body: string }) {
  return (
    <div>
      <h4 className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">{title}</h4>
      <p className="mt-1.5 text-sm leading-relaxed text-slate-700">{body}</p>
    </div>
  );
}

export function InsightPanel({
  trendId,
  keyword,
  initialInsight,
  configured,
}: {
  trendId: string;
  keyword: string;
  initialInsight: AiInsight | null;
  configured: boolean;
}) {
  const [insight, setInsight] = useState(initialInsight);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function generate(regenerate = false) {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/insights", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ trendId, regenerate }),
      });
      const body = (await response.json()) as { insight?: AiInsight; error?: string };
      if (!response.ok || !body.insight) throw new Error(body.error ?? "Could not generate an insight.");
      setInsight(body.insight);
      toast.success("AI analysis ready");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not generate an insight.");
    } finally {
      setBusy(false);
    }
  }

  if (!configured) {
    return (
      <Alert variant="warning">
        <Brain />
        <AlertTitle>AI analysis needs a configured provider</AlertTitle>
        <AlertDescription>
          Add your key in <strong>Settings → Gemini API key</strong> (or set{" "}
          <code className="rounded bg-white/70 px-1">GEMINI_API_KEY</code> on the server) to generate an
          explanation of why &ldquo;{keyword}&rdquo; is trending. TrendRadar never fabricates AI analysis
          locally.
        </AlertDescription>
      </Alert>
    );
  }

  if (!insight) {
    return (
      <div className="rounded-xl border border-dashed border-border bg-slate-50/50 p-6 text-center">
        <span className="mx-auto grid h-10 w-10 place-items-center rounded-full bg-white ring-1 ring-border">
          <Sparkles className="h-4 w-4 text-violet-500" />
        </span>
        <p className="mt-3 text-sm font-medium text-slate-900">No AI analysis yet</p>
        <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-slate-500">
          Generate an explanation of what this keyword means, why it may be trending, who is searching and
          what content to create. The model only sees stored observations and related headlines.
        </p>
        <Button className="mt-4 gap-2" onClick={() => generate(false)} disabled={busy}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
          {busy ? "Analysing…" : "Generate AI analysis"}
        </Button>
        {error && <p className="mt-2 text-xs text-rose-600">{error}</p>}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Badge variant="default" className="gap-1">
            <Sparkles className="h-3 w-3" />
            {insight.model}
          </Badge>
          <span className="text-[11px] text-slate-400">Generated {formatRelative(insight.createdAt)}</span>
        </div>
        <Button variant="outline" size="sm" className="gap-1.5 bg-white" onClick={() => generate(true)} disabled={busy}>
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
          Regenerate
        </Button>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <Section title="What it means" body={insight.meaning} />
        <Section title="Why it may be trending" body={insight.whyTrending} />
        <Section title="Potential audience" body={insight.audience} />
        <Section title="Content opportunity" body={insight.contentOpportunity} />
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <div>
          <h4 className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
            Suggested formats
          </h4>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {insight.contentFormats.length > 0 ? (
              insight.contentFormats.map((format) => (
                <Badge key={format} variant="secondary">
                  {format}
                </Badge>
              ))
            ) : (
              <span className="text-xs text-slate-400">Not returned by the model.</span>
            )}
          </div>
        </div>
        <div>
          <h4 className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
            Related topics
          </h4>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {insight.relatedTopics.length > 0 ? (
              insight.relatedTopics.map((topic) => (
                <Link
                  key={topic}
                  href={`/explore?search=${encodeURIComponent(topic)}&geo=${insight.geo}`}
                  className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600 hover:bg-slate-200"
                >
                  {topic}
                </Link>
              ))
            ) : (
              <span className="text-xs text-slate-400">Not returned by the model.</span>
            )}
          </div>
        </div>
      </div>

      <Section title="Business opportunity" body={insight.businessOpportunity} />

      <p className="rounded-lg bg-slate-50 px-3 py-2 text-[11px] leading-relaxed text-slate-500">
        AI analysis is generated from the stored observations and related headlines supplied to the
        model. It is not a prediction of search ranking, traffic or revenue.
      </p>
    </div>
  );
}
