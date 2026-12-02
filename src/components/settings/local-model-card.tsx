"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Cpu, Loader2, RotateCcw } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "@/components/ui/sonner";
import type { AiModelSource } from "@/lib/ai/provider";

export function LocalModelCard({
  model,
  source,
  defaultModel,
}: {
  model: string;
  source: AiModelSource;
  defaultModel: string;
}) {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState<"save" | "reset" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    setError(null);
    setBusy("save");
    try {
      const response = await fetch("/api/settings/ai-model", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ model: value }),
      });
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) throw new Error(body.error ?? "Could not save the model.");
      toast.success("Local model saved to your account.");
      setValue("");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save the model.");
    } finally {
      setBusy(null);
    }
  }

  async function reset() {
    if (busy) return;
    setError(null);
    setBusy("reset");
    try {
      const response = await fetch("/api/settings/ai-model", { method: "DELETE" });
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) throw new Error(body.error ?? "Could not reset the model.");
      toast.success(`Back to the deployment default (${defaultModel}).`);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not reset the model.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex min-w-0 items-center gap-1.5 text-xs text-slate-600">
          <Cpu className="h-3.5 w-3.5 shrink-0 text-slate-400" />
          <code className="truncate font-mono text-[11px]">{model}</code>
        </span>
        <Badge variant={source === "saved" ? "success" : "muted"}>
          {source === "saved" ? "Saved" : "Default"}
        </Badge>
      </div>

      <p className="rounded-lg bg-slate-50 px-3 py-2 text-[11px] leading-relaxed text-slate-500">
        Runs on this server with transformers.js (ONNX, CPU). No API key and no hosted requests — the first
        generation downloads the model, then it stays cached in the process.
      </p>

      <form onSubmit={save} className="space-y-2">
        <Label htmlFor="local-model" className="text-[11px] text-slate-500">
          Hugging Face model id
        </Label>
        <div className="flex gap-2">
          <Input
            id="local-model"
            value={value}
            onChange={(event) => setValue(event.target.value)}
            placeholder={defaultModel}
            autoComplete="off"
            spellCheck={false}
            className="font-mono text-xs"
            maxLength={120}
          />
          <Button type="submit" size="sm" className="shrink-0 gap-1.5" disabled={busy !== null || !value.trim()}>
            {busy === "save" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Cpu className="h-4 w-4" />}
            Save
          </Button>
        </div>
      </form>

      {error && (
        <p className="rounded-lg bg-rose-50 px-3 py-2 text-[11px] text-rose-700 ring-1 ring-inset ring-rose-100">
          {error}
        </p>
      )}

      <div className="flex items-center justify-between gap-2">
        <p className="text-[10px] leading-relaxed text-slate-400">
          Saved per account in Firestore (<code className="font-mono">aiConfig/{"{userId}"}</code>) and used for every
          generation you start.
        </p>
        {source === "saved" && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 shrink-0 gap-1 px-2 text-[11px] text-slate-500 hover:text-slate-800"
            onClick={reset}
            disabled={busy !== null}
          >
            {busy === "reset" ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RotateCcw className="h-3.5 w-3.5" />
            )}
            Use default
          </Button>
        )}
      </div>
    </div>
  );
}
