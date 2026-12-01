"use client";

import { useState } from "react";
import { Bookmark, BookmarkCheck, Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/sonner";
import { cn } from "@/lib/utils";

export function SaveButton({
  trendId,
  initialSaved,
  variant = "icon",
  className,
}: {
  trendId: string;
  initialSaved: boolean;
  variant?: "icon" | "button";
  className?: string;
}) {
  const [saved, setSaved] = useState(initialSaved);
  const [busy, setBusy] = useState(false);

  async function toggle(event: React.MouseEvent) {
    event.preventDefault();
    event.stopPropagation();
    if (busy) return;
    setBusy(true);
    const next = !saved;
    setSaved(next);
    try {
      const response = await fetch("/api/saved", {
        method: next ? "POST" : "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ trendId }),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? "Request failed");
      }
      toast.success(next ? "Saved to your trends" : "Removed from saved trends");
    } catch (error) {
      setSaved(!next);
      toast.error(error instanceof Error ? error.message : "Could not update saved trends.");
    } finally {
      setBusy(false);
    }
  }

  if (variant === "button") {
    return (
      <Button
        type="button"
        variant={saved ? "secondary" : "outline"}
        size="sm"
        onClick={toggle}
        disabled={busy}
        className={cn("gap-2", className)}
      >
        {busy ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : saved ? (
          <BookmarkCheck className="h-4 w-4 text-brand-600" />
        ) : (
          <Bookmark className="h-4 w-4" />
        )}
        {saved ? "Saved" : "Save keyword"}
      </Button>
    );
  }

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      onClick={toggle}
      disabled={busy}
      className={cn("h-8 w-8 text-slate-400 hover:text-brand-600", saved && "text-brand-600", className)}
      aria-label={saved ? "Remove from saved trends" : "Save keyword"}
      title={saved ? "Remove from saved trends" : "Save keyword"}
    >
      {busy ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : saved ? (
        <BookmarkCheck className="h-4 w-4" />
      ) : (
        <Bookmark className="h-4 w-4" />
      )}
    </Button>
  );
}
