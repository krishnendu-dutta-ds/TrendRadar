"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, Loader2, Mail, Plus, Trash2 } from "lucide-react";

import { EmptyState } from "@/components/shared/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/components/ui/sonner";
import { CATEGORIES, getCategory } from "@/lib/categories";
import { COUNTRIES, countryFlag } from "@/lib/countries";
import type { AlertFrequency } from "@/lib/types";
import { formatDateTime, formatRelative } from "@/lib/utils";

interface AlertItem {
  id: string;
  name: string;
  keywords: string[];
  geo: string | null;
  categories: string[];
  minGrowth: number;
  frequency: AlertFrequency;
  email: boolean;
  active: boolean;
  lastTriggeredAt: string | null;
  triggeredCount: number;
}

const FREQUENCY_LABELS: Record<AlertFrequency, string> = {
  every_run: "Every collection run",
  hourly: "Hourly",
  daily: "Daily digest",
};

export function AlertsManager({ alerts }: { alerts: AlertItem[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [toggling, setToggling] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [keywords, setKeywords] = useState("");
  const [geo, setGeo] = useState("any");
  const [category, setCategory] = useState("any");
  const [minGrowth, setMinGrowth] = useState("20");
  const [frequency, setFrequency] = useState<AlertFrequency>("daily");
  const [email, setEmail] = useState(false);

  async function create(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      const response = await fetch("/api/alerts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          keywords,
          geo: geo === "any" ? null : geo,
          categories: category === "any" ? [] : [category],
          minGrowth: Number.parseInt(minGrowth, 10) || 0,
          frequency,
          email,
        }),
      });
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) throw new Error(body.error ?? "Could not create the alert.");
      toast.success("Alert created. Matching trends will notify you.");
      setOpen(false);
      setName("");
      setKeywords("");
      setGeo("any");
      setCategory("any");
      setMinGrowth("20");
      setFrequency("daily");
      setEmail(false);
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not create the alert.");
    } finally {
      setBusy(false);
    }
  }

  async function toggle(alert: AlertItem) {
    setToggling(alert.id);
    try {
      const response = await fetch("/api/alerts", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: alert.id, active: !alert.active }),
      });
      if (!response.ok) throw new Error("Could not update the alert.");
      toast.success(alert.active ? "Alert paused." : "Alert resumed.");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update the alert.");
    } finally {
      setToggling(null);
    }
  }

  async function remove(alert: AlertItem) {
    setToggling(alert.id);
    try {
      const response = await fetch(`/api/alerts?id=${encodeURIComponent(alert.id)}`, { method: "DELETE" });
      if (!response.ok) throw new Error("Could not delete the alert.");
      toast.success("Alert deleted.");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not delete the alert.");
    } finally {
      setToggling(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-slate-500">
          Alerts match against newly collected keywords after each run.
        </p>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button size="sm" className="gap-1.5">
              <Plus className="h-4 w-4" /> New alert
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create a trend alert</DialogTitle>
              <DialogDescription>
                Leave a field empty to match broadly. At least one rule is required.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={create} className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="alert-name">Alert name</Label>
                <Input
                  id="alert-name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="AI launches in India"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="alert-keywords">Keywords (comma separated)</Label>
                <Input
                  id="alert-keywords"
                  value={keywords}
                  onChange={(event) => setKeywords(event.target.value)}
                  placeholder="chatgpt, gemini, ai"
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Country</Label>
                  <Select value={geo} onValueChange={setGeo}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="any">Any country</SelectItem>
                      {COUNTRIES.map((country) => (
                        <SelectItem key={country.geo} value={country.geo}>
                          {country.flag} {country.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Category</Label>
                  <Select value={category} onValueChange={setCategory}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="any">Any category</SelectItem>
                      {CATEGORIES.map((item) => (
                        <SelectItem key={item.id} value={item.id}>
                          {item.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="alert-growth">Minimum growth %</Label>
                  <Input
                    id="alert-growth"
                    type="number"
                    min={0}
                    max={1000}
                    value={minGrowth}
                    onChange={(event) => setMinGrowth(event.target.value)}
                  />
                  <p className="text-[10px] text-slate-400">
                    Growth compares source traffic labels between observations.
                  </p>
                </div>
                <div className="space-y-1.5">
                  <Label>Frequency</Label>
                  <Select value={frequency} onValueChange={(value) => setFrequency(value as AlertFrequency)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {(Object.keys(FREQUENCY_LABELS) as AlertFrequency[]).map((value) => (
                        <SelectItem key={value} value={value}>
                          {FREQUENCY_LABELS[value]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="flex items-center justify-between rounded-lg border border-border px-3 py-2">
                <div className="flex items-center gap-2 text-xs text-slate-600">
                  <Mail className="h-3.5 w-3.5" /> Also email me
                </div>
                <Switch checked={email} onCheckedChange={setEmail} aria-label="Email alerts" />
              </div>
              <p className="text-[10px] text-slate-400">
                Email delivery is only sent when the server has an email provider configured.
              </p>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={busy} className="gap-1.5">
                  {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                  Create alert
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {alerts.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="No alerts yet"
          description="Create an alert to be notified when a keyword, category or growth threshold matches a new collection."
        />
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          {alerts.map((alert) => (
            <div key={alert.id} className="card-surface space-y-3 p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900">{alert.name}</p>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    Created rule · {alert.triggeredCount} trigger{alert.triggeredCount === 1 ? "" : "s"}
                    {alert.lastTriggeredAt && ` · last ${formatRelative(alert.lastTriggeredAt)}`}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {toggling === alert.id ? (
                    <Loader2 className="h-4 w-4 animate-spin text-slate-400" />
                  ) : (
                    <Switch
                      checked={alert.active}
                      onCheckedChange={() => toggle(alert)}
                      aria-label={alert.active ? "Pause alert" : "Resume alert"}
                    />
                  )}
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 text-slate-400 hover:text-rose-600"
                    onClick={() => remove(alert)}
                    disabled={toggling === alert.id}
                    aria-label={`Delete ${alert.name}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {alert.keywords.length > 0 ? (
                  alert.keywords.map((keyword) => (
                    <Badge key={keyword} variant="secondary">
                      {keyword}
                    </Badge>
                  ))
                ) : (
                  <Badge variant="muted">Any keyword</Badge>
                )}
                {alert.categories.map((category) => (
                  <Badge key={category} variant="default">
                    {getCategory(category).label}
                  </Badge>
                ))}
                <Badge variant="outline">
                  {alert.geo ? `${countryFlag(alert.geo)} ${alert.geo}` : "Any country"}
                </Badge>
                <Badge variant="outline">≥ {alert.minGrowth}% growth</Badge>
                <Badge variant="muted">{FREQUENCY_LABELS[alert.frequency]}</Badge>
                {alert.email && (
                  <Badge variant="outline" className="gap-1">
                    <Mail className="h-2.5 w-2.5" /> email
                  </Badge>
                )}
              </div>

              <p className="text-[10px] text-slate-400">
                {alert.active
                  ? `Active · checked after each collection`
                  : "Paused · no notifications will be created"}
                {alert.lastTriggeredAt && ` · last triggered ${formatDateTime(alert.lastTriggeredAt)}`}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
