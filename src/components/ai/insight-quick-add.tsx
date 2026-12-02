"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Sparkles } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "@/components/ui/sonner";
import { getCategory } from "@/lib/categories";

export function InsightQuickAdd({
  trends,
  configured,
}: {
  trends: { id: string; query: string; category: string }[];
  configured: boolean;
}) {
  const router = useRouter();
  const [trendId, setTrendId] = useState(trends[0]?.id ?? "");
  const [busy, setBusy] = useState(false);

  async function generate() {
    if (!trendId || busy) return;
    setBusy(true);
    try {
      const response = await fetch("/api/insights", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ trendId }),
      });
      const body = (await response.json().catch(() => ({}))) as { error?: string; cached?: boolean };
      if (!response.ok) throw new Error(body.error ?? "Could not generate an insight.");
      toast.success(body.cached ? "Existing insight loaded." : "Insight generated and saved.");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not generate an insight.");
    } finally {
      setBusy(false);
    }
  }

  if (trends.length === 0) {
    return <p className="text-xs text-slate-400">Collect trends first to generate insights.</p>;
  }

  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
      <Select value={trendId} onValueChange={setTrendId}>
        <SelectTrigger className="w-full bg-white sm:w-[280px]" aria-label="Select keyword">
          <SelectValue placeholder="Choose a keyword" />
        </SelectTrigger>
        <SelectContent>
          {trends.map((trend) => (
            <SelectItem key={trend.id} value={trend.id}>
              {trend.query} · {getCategory(trend.category).label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Button
        type="button"
        onClick={generate}
        disabled={busy || !configured}
        className="gap-1.5"
        title={configured ? undefined : "Add a local model in Settings to enable AI features"}
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
        Generate insight
      </Button>
    </div>
  );
}
