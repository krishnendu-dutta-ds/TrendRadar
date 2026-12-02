"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Sparkles } from "lucide-react";

import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/sonner";

/** Runs the local model for the top worldwide keywords missing a YouTube title. */
export function GenerateGlobalTitles({
  keywords,
}: {
  keywords: { keyword: string; trendId: string }[];
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function run() {
    setBusy(true);
    try {
      const response = await fetch("/api/global-titles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ keywords }),
      });
      const body = (await response.json()) as {
        error?: string;
        generated?: number;
        errors?: string[];
      };
      if (!response.ok) throw new Error(body.error ?? "Title generation failed.");

      const generated = body.generated ?? 0;
      if (generated > 0) {
        toast.success(`Generated YouTube titles for ${generated} keyword${generated === 1 ? "" : "s"}.`);
      }
      if (body.errors && body.errors.length > 0) {
        toast.warning(body.errors[0]);
      }
      if (generated === 0 && (!body.errors || body.errors.length === 0)) {
        toast.error("The local model returned no titles. Try again.");
      }
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Title generation failed.");
    } finally {
      setBusy(false);
    }
  }

  if (keywords.length === 0) return null;

  return (
    <Button
      type="button"
      size="sm"
      onClick={run}
      disabled={busy}
      className="gap-1.5"
      title="Runs the local model for the highest-ranked keywords without a stored YouTube title"
    >
      {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
      {busy ? "Generating…" : `Generate top ${keywords.length} titles`}
    </Button>
  );
}
