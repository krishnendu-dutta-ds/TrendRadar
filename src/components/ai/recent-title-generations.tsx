"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Loader2, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "@/components/ui/sonner";
import type { TitleSet } from "@/lib/types";
import { CONTENT_TYPE_LABELS } from "@/lib/settings";
import { formatDateTime } from "@/lib/utils";

export function RecentTitleGenerations({ initialSets }: { initialSets: TitleSet[] }) {
  const router = useRouter();
  const [sets, setSets] = useState(initialSets);
  const [selected, setSelected] = useState<TitleSet | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    setSets(initialSets);
  }, [initialSets]);

  async function removeGeneration() {
    if (!selected || deleting) return;
    setDeleting(true);
    try {
      const response = await fetch(`/api/titles/delete?id=${encodeURIComponent(selected.id)}`, {
        method: "DELETE",
      });
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) throw new Error(body.error ?? "Could not remove this generation.");
      setSets((current) => current.filter((set) => set.id !== selected.id));
      setSelected(null);
      toast.success("Generation removed");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not remove this generation.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      {sets.length === 0 ? (
        <p className="text-xs text-slate-400">
          No title sets yet. Generate your first batch above, or pick a keyword from{" "}
          <Link href="/trends" className="text-brand-600 hover:underline">
            Today&apos;s Trends
          </Link>
          .
        </p>
      ) : (
        sets.map((set) => (
          <div
            key={set.id}
            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/70 px-3 py-2"
          >
            <div className="min-w-0">
              <p className="truncate text-sm font-medium capitalize text-slate-800">{set.keyword}</p>
              <p className="text-[11px] text-slate-400">
                {set.titles.length} titles · {CONTENT_TYPE_LABELS[set.contentType] ?? set.contentType} ·{" "}
                {formatDateTime(set.createdAt)}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="secondary">{set.language}</Badge>
              {set.trendId && (
                <Link
                  href={`/explore/${set.trendId}`}
                  className="text-[11px] font-medium text-brand-600 hover:underline"
                >
                  Open trend
                </Link>
              )}
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-slate-400 hover:text-rose-600"
                onClick={() => setSelected(set)}
                aria-label={`Remove generation for ${set.keyword}`}
                title="Remove generation"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          </div>
        ))
      )}

      <Dialog
        open={selected !== null}
        onOpenChange={(open) => {
          if (!open && !deleting) setSelected(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Remove this generation?</DialogTitle>
            <DialogDescription>
              This removes the saved title set for &ldquo;{selected?.keyword}&rdquo;. Individually saved titles are
              not affected.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setSelected(null)} disabled={deleting}>
              Cancel
            </Button>
            <Button type="button" variant="destructive" onClick={removeGeneration} disabled={deleting}>
              {deleting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
              Remove
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
