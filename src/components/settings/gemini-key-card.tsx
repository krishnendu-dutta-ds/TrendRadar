"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ExternalLink, Key, Loader2, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "@/components/ui/sonner";

type Source = "user" | "server" | "local" | "none";

const SOURCE_LABEL: Record<Source, string> = {
  user: "Your key",
  server: "Server key",
  local: "Local Qwen · Gemini key needed for YouTube",
  none: "Not configured",
};

export function GeminiKeyCard({
  source,
  hint,
  serverKeyAvailable,
}: {
  source: Source;
  hint: string | null;
  serverKeyAvailable: boolean;
}) {
  const router = useRouter();
  const [apiKey, setApiKey] = useState("");
  const [busy, setBusy] = useState<"save" | "remove" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    setError(null);
    setBusy("save");
    try {
      const response = await fetch("/api/settings/gemini-key", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ apiKey }),
      });
      const body = (await response.json().catch(() => ({}))) as { error?: string; hint?: string };
      if (!response.ok) throw new Error(body.error ?? "Could not save the API key.");
      toast.success("Gemini API key verified and saved.");
      setApiKey("");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save the API key.");
    } finally {
      setBusy(null);
    }
  }

  async function remove() {
    if (busy) return;
    setError(null);
    setBusy("remove");
    try {
      const response = await fetch("/api/settings/gemini-key", { method: "DELETE" });
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) throw new Error(body.error ?? "Could not remove the API key.");
      toast.success("Your Gemini API key was removed.");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not remove the API key.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs text-slate-600">
          <Key className="h-3.5 w-3.5 text-slate-400" />
          {SOURCE_LABEL[source]}
        </span>
        <span
          className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${
            source === "none"
              ? "bg-amber-50 text-amber-800 ring-amber-100"
              : "bg-emerald-50 text-emerald-700 ring-emerald-100"
          }`}
        >
          {source === "none" ? "AI disabled" : "AI enabled"}
        </span>
      </div>

      {source === "user" && hint && (
        <div className="flex items-center justify-between gap-2 rounded-lg border border-border bg-slate-50/60 px-3 py-2">
          <code className="text-[11px] text-slate-600">{hint}</code>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 gap-1 px-2 text-[11px] text-slate-500 hover:text-rose-600"
            onClick={remove}
            disabled={busy !== null}
          >
            {busy === "remove" ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Trash2 className="h-3.5 w-3.5" />
            )}
            Remove
          </Button>
        </div>
      )}

      {source === "server" && hint && (
        <p className="rounded-lg bg-slate-50 px-3 py-2 text-[11px] leading-relaxed text-slate-500">
          AI is using the deployment&apos;s <code className="font-mono">GEMINI_API_KEY</code> ({hint}). Saving
          your own key below overrides it for your account only.
        </p>
      )}

      {source === "local" && hint && (
        <p className="rounded-lg bg-slate-50 px-3 py-2 text-[11px] leading-relaxed text-slate-500">
          <code className="font-mono">{hint}</code> reviews YouTube titles and metadata locally. Add a Gemini API
          key below for primary title and SEO-pack generation; Gemini usage is subject to your hosted quota.
        </p>
      )}

      <form onSubmit={save} className="space-y-2">
          <Label htmlFor="gemini-key" className="text-[11px] text-slate-500">
            {source === "user" ? "Replace your key" : "Your Gemini API key"}
          </Label>
          <div className="flex gap-2">
            <Input
              id="gemini-key"
              type="password"
              value={apiKey}
              onChange={(event) => setApiKey(event.target.value)}
              placeholder="AIza…"
              autoComplete="off"
              spellCheck={false}
              className="font-mono text-xs"
              maxLength={200}
            />
            <Button type="submit" size="sm" className="shrink-0 gap-1.5" disabled={busy !== null || !apiKey.trim()}>
              {busy === "save" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Key className="h-4 w-4" />}
              Save
            </Button>
          </div>
      </form>

      {error && (
        <p className="rounded-lg bg-rose-50 px-3 py-2 text-[11px] text-rose-700 ring-1 ring-inset ring-rose-100">
          {error}
        </p>
      )}

      <p className="text-[10px] leading-relaxed text-slate-400">
        {source === "local"
          ? "Your key is verified with Google, stored server-side, and used for YouTube generation. The key is never sent back to the browser."
          : `The key is verified with Google, stored server-side and never sent back to the browser. YouTube generation uses it first${serverKeyAvailable ? ", falling back to the server key" : ""}.`}
      </p>
      <a
        href="https://aistudio.google.com/apikey"
        target="_blank"
        rel="noreferrer noopener"
        className="inline-flex items-center gap-1 text-[11px] font-medium text-brand-600 hover:underline"
      >
        Get a free Gemini API key
        <ExternalLink className="h-3 w-3" />
      </a>
    </div>
  );
}
