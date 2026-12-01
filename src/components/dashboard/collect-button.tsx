"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, RefreshCw } from "lucide-react";

import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/sonner";

interface RunSummary {
  geo: string;
  ok: boolean;
  collected: number;
  inserted: number;
  updated: number;
  error: string | null;
}

export function CollectButton({ geo, label = "Collect now" }: { geo?: string; label?: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function run() {
    setBusy(true);
    try {
      const response = await fetch("/api/collect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(geo ? { geo } : {}),
      });
      const body = (await response.json()) as {
        error?: string;
        runs?: RunSummary[];
        alertsTriggered?: number;
      };

      if (!response.ok) throw new Error(body.error ?? "Collection failed.");

      const okRuns = (body.runs ?? []).filter((entry) => entry.ok);
      const failed = (body.runs ?? []).filter((entry) => !entry.ok);

      if (okRuns.length > 0) {
        const total = okRuns.reduce((sum, entry) => sum + entry.collected, 0);
        toast.success(`Collected ${total} trending keywords from ${okRuns.length} ${okRuns.length === 1 ? "country" : "countries"}.`);
      } else {
        toast.error(failed[0]?.error ?? "The source returned no data. Try again later.");
      }
      if (failed.length > 0 && okRuns.length > 0) {
        toast.warning(`${failed.length} country feed(s) were unavailable and were logged.`);
      }
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Collection failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Button type="button" variant="outline" size="sm" onClick={run} disabled={busy} className="gap-2 bg-white">
      {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
      {busy ? "Collecting…" : label}
    </Button>
  );
}
