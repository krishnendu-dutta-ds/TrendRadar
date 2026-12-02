"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Save } from "lucide-react";

import { Button } from "@/components/ui/button";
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
import { COUNTRIES, WORLDWIDE_GEO } from "@/lib/countries";
import { CONTENT_TYPES, LANGUAGES, TONES } from "@/lib/settings";
import type { ContentType } from "@/lib/types";

export interface SettingsValues {
  defaultGeo: string;
  defaultLanguage: string;
  defaultTone: string;
  defaultAudience: string;
  defaultContentType: ContentType;
  emailAlerts: boolean;
  weeklyDigest: boolean;
  timezone: string;
}

export function SettingsForm({ settings }: { settings: SettingsValues }) {
  const router = useRouter();
  const [values, setValues] = useState<SettingsValues>(settings);
  const [busy, setBusy] = useState(false);

  function update<K extends keyof SettingsValues>(key: K, value: SettingsValues[K]) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      const response = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) throw new Error(body.error ?? "Could not save your settings.");
      toast.success("Settings saved.");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save your settings.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label>Default country</Label>
          <Select value={values.defaultGeo} onValueChange={(value) => update("defaultGeo", value)}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={WORLDWIDE_GEO}>🌍 Worldwide (all feeds)</SelectItem>
              {COUNTRIES.map((country) => (
                <SelectItem key={country.geo} value={country.geo}>
                  {country.flag} {country.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label>Default content type</Label>
          <Select
            value={values.defaultContentType}
            onValueChange={(value) => update("defaultContentType", value as ContentType)}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {CONTENT_TYPES.map((type) => (
                <SelectItem key={type.value} value={type.value}>
                  {type.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label>Default language</Label>
          <Select value={values.defaultLanguage} onValueChange={(value) => update("defaultLanguage", value)}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {LANGUAGES.map((language) => (
                <SelectItem key={language} value={language}>
                  {language}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label>Default tone</Label>
          <Select value={values.defaultTone} onValueChange={(value) => update("defaultTone", value)}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {TONES.map((tone) => (
                <SelectItem key={tone} value={tone}>
                  {tone}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="default-audience">Default audience</Label>
          <Input
            id="default-audience"
            value={values.defaultAudience}
            onChange={(event) => update("defaultAudience", event.target.value)}
            placeholder="e.g. Small business owners in India"
            maxLength={80}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="timezone">Timezone</Label>
          <Input
            id="timezone"
            value={values.timezone}
            onChange={(event) => update("timezone", event.target.value)}
            placeholder="Asia/Kolkata"
            maxLength={60}
          />
          <p className="text-[10px] text-slate-400">IANA timezone used for greetings and the daily digest window.</p>
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between rounded-lg border border-border px-3 py-2">
          <div>
            <p className="text-xs font-medium text-slate-700">Email alerts</p>
            <p className="text-[10px] text-slate-400">Requires an email provider configured on the server.</p>
          </div>
          <Switch
            checked={values.emailAlerts}
            onCheckedChange={(checked) => update("emailAlerts", checked)}
            aria-label="Email alerts"
          />
        </div>
        <div className="flex items-center justify-between rounded-lg border border-border px-3 py-2">
          <div>
            <p className="text-xs font-medium text-slate-700">Weekly digest</p>
            <p className="text-[10px] text-slate-400">Include a weekly summary when digest jobs run.</p>
          </div>
          <Switch
            checked={values.weeklyDigest}
            onCheckedChange={(checked) => update("weeklyDigest", checked)}
            aria-label="Weekly digest"
          />
        </div>
      </div>

      <div className="flex justify-end">
        <Button type="submit" disabled={busy} className="gap-1.5">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          Save settings
        </Button>
      </div>
    </form>
  );
}
