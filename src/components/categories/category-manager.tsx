"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plus, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "@/components/ui/sonner";

interface CustomCategoryItem {
  id: string;
  label: string;
  keywords: string[];
}

export function CategoryManager({
  categories,
  systemLabels,
}: {
  categories: CustomCategoryItem[];
  systemLabels: string[];
}) {
  const router = useRouter();
  const [label, setLabel] = useState("");
  const [keywords, setKeywords] = useState("");
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);

  async function create(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;

    if (systemLabels.some((item) => item.toLowerCase() === label.trim().toLowerCase())) {
      toast.error("That name is already used by a system category.");
      return;
    }

    setBusy(true);
    try {
      const response = await fetch("/api/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ label, keywords }),
      });
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) throw new Error(body.error ?? "Could not create the category.");

      toast.success(`Category "${label.trim()}" created.`);
      setLabel("");
      setKeywords("");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not create the category.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    setDeleting(id);
    try {
      const response = await fetch(`/api/categories?id=${encodeURIComponent(id)}`, { method: "DELETE" });
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? "Could not delete the category.");
      }
      toast.success("Category removed.");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not delete the category.");
    } finally {
      setDeleting(null);
    }
  }

  return (
    <div className="space-y-4">
      <form onSubmit={create} className="grid gap-3 rounded-lg border border-border bg-slate-50/50 p-3 sm:grid-cols-[1fr_1.4fr_auto] sm:items-end">
        <div className="space-y-1.5">
          <Label htmlFor="category-label">Category name</Label>
          <Input
            id="category-label"
            value={label}
            onChange={(event) => setLabel(event.target.value)}
            placeholder="e.g. Electric vehicles"
            maxLength={40}
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="category-keywords">Matching keywords</Label>
          <Input
            id="category-keywords"
            value={keywords}
            onChange={(event) => setKeywords(event.target.value)}
            placeholder="ev, electric car, charging station"
            required
          />
        </div>
        <Button type="submit" disabled={busy} className="gap-1.5">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
          Add
        </Button>
      </form>

      {categories.length === 0 ? (
        <p className="py-6 text-center text-xs text-slate-400">
          No custom categories yet. Add one to group keywords the system categories miss.
        </p>
      ) : (
        <ul className="divide-y divide-border/70 rounded-lg border border-border">
          {categories.map((category) => (
            <li key={category.id} className="flex items-start justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <p className="text-sm font-medium text-slate-900">{category.label}</p>
                <p className="mt-0.5 truncate text-[11px] text-slate-500">{category.keywords.join(", ")}</p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-8 w-8 shrink-0 text-slate-400 hover:text-rose-600"
                onClick={() => remove(category.id)}
                disabled={deleting === category.id}
                aria-label={`Delete ${category.label}`}
              >
                {deleting === category.id ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Trash2 className="h-4 w-4" />
                )}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
