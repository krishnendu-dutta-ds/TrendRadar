"use client";

import { useState, type FormEvent } from "react";
import { ArrowDownToLine, Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/sonner";

interface TrendExportControlsProps {
  geo: string;
  initialFrom: string;
  initialTo: string;
  minDate: string;
}

export function TrendExportControls({
  geo,
  initialFrom,
  initialTo,
  minDate,
}: TrendExportControlsProps) {
  const [from, setFrom] = useState(initialFrom);
  const [to, setTo] = useState(initialTo);
  const [format, setFormat] = useState<"csv" | "xlsx">("xlsx");
  const [busy, setBusy] = useState(false);

  async function exportData(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (from > to) {
      toast.error("Start date must be on or before the end date.");
      return;
    }

    setBusy(true);
    try {
      const params = new URLSearchParams({ geo, from, to, format });
      const response = await fetch(`/api/reports/export?${params.toString()}`);
      if (!response.ok) {
        const body = (await response.json()) as { error?: string };
        throw new Error(body.error ?? "Could not export trend data.");
      }

      const blob = await response.blob();
      const href = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = href;
      anchor.download = `trendradar-${geo}-${from}-to-${to}.${format}`;
      document.body.append(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(href), 1000);

      const count = Number(response.headers.get("X-Exported-Records") ?? 0);
      toast.success(
        count === 0
          ? "No observations found for those dates; an empty export was downloaded."
          : `Exported ${count} ${count === 1 ? "observation" : "observations"}.`,
      );
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not export trend data.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={exportData} className="flex flex-wrap items-end gap-2">
      <label className="grid gap-1 text-[11px] font-medium text-slate-500">
        From
        <input
          type="date"
          required
          min={minDate}
          max={to}
          value={from}
          onChange={(event) => setFrom(event.target.value)}
          className="h-9 rounded-md border border-input bg-white px-2 text-xs text-slate-700"
        />
      </label>
      <label className="grid gap-1 text-[11px] font-medium text-slate-500">
        To
        <input
          type="date"
          required
          min={from}
          max={initialTo}
          value={to}
          onChange={(event) => setTo(event.target.value)}
          className="h-9 rounded-md border border-input bg-white px-2 text-xs text-slate-700"
        />
      </label>
      <label className="grid gap-1 text-[11px] font-medium text-slate-500">
        File
        <select
          value={format}
          onChange={(event) => {
            const value = event.currentTarget.value;
            if (value === "csv" || value === "xlsx") setFormat(value);
          }}
          className="h-9 rounded-md border border-input bg-white px-2 text-xs text-slate-700"
          aria-label="Export file format"
        >
          <option value="xlsx">Excel (.xlsx)</option>
          <option value="csv">CSV (.csv)</option>
        </select>
      </label>
      <Button type="submit" size="sm" disabled={busy} className="gap-1.5">
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowDownToLine className="h-4 w-4" />}
        {busy ? "Exporting…" : "Export"}
      </Button>
    </form>
  );
}
