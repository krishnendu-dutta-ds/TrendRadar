"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Link2, Loader2, Plus, Save, Sparkles, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CopyButton } from "@/components/shared/copy-button";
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
import {
  CONTENT_TYPE_LABELS,
  CONTENT_TYPE_OVERVIEWS,
  CONTENT_TYPES,
  LANGUAGES,
  MAX_PROFILE_LINKS,
  PROFILE_LINK_TYPES,
  TONES,
  YOUTUBE_CATEGORIES,
} from "@/lib/settings";
import type { ContentType, ProfileLink, ProfileLinkType } from "@/lib/types";

export interface SettingsValues {
  defaultGeo: string;
  defaultLanguage: string;
  defaultTone: string;
  defaultAudience: string;
  defaultContentType: ContentType;
  defaultYoutubeCategory: string;
  profileLinks: ProfileLink[];
  emailAlerts: boolean;
  weeklyDigest: boolean;
  timezone: string;
}

export function SettingsForm({ settings }: { settings: SettingsValues }) {
  const router = useRouter();
  const [values, setValues] = useState<SettingsValues>(settings);
  const [busy, setBusy] = useState(false);
  const [suggesting, setSuggesting] = useState(false);
  const [suggestedTerms, setSuggestedTerms] = useState<string[]>([]);

  function update<K extends keyof SettingsValues>(key: K, value: SettingsValues[K]) {
    setValues((current) => ({ ...current, [key]: value }));
    if (
      key === "profileLinks" ||
      key === "defaultContentType" ||
      key === "defaultYoutubeCategory" ||
      key === "defaultLanguage" ||
      key === "defaultTone" ||
      key === "defaultAudience"
    ) {
      setSuggestedTerms([]);
    }
  }

  function updateProfileLink(index: number, patch: Partial<ProfileLink>) {
    update(
      "profileLinks",
      values.profileLinks.map((link, linkIndex) => (linkIndex === index ? { ...link, ...patch } : link)),
    );
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    const profileLinks = values.profileLinks.filter((link) => link.url.trim());
    try {
      const response = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...values, profileLinks }),
      });
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) throw new Error(body.error ?? "Could not save your settings.");
      setValues((current) => ({ ...current, profileLinks }));
      toast.success("Settings saved.");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save your settings.");
    } finally {
      setBusy(false);
    }
  }

  async function suggestSearchTerms() {
    if (suggesting) return;
    const profileLinks = values.profileLinks.filter((link) => link.url.trim());
    if (profileLinks.length === 0) {
      toast.error("Add at least one profile link first.");
      return;
    }

    setSuggesting(true);
    setSuggestedTerms([]);
    try {
      const response = await fetch("/api/settings/search-terms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          profileLinks,
          contentType: values.defaultContentType,
          youtubeCategory: values.defaultYoutubeCategory,
          audience: values.defaultAudience,
          language: values.defaultLanguage,
          tone: values.defaultTone,
        }),
      });
      const body = (await response.json().catch(() => ({}))) as { error?: string; terms?: string[] };
      if (!response.ok) throw new Error(body.error ?? "Could not suggest search terms.");
      if (!Array.isArray(body.terms) || body.terms.length === 0) {
        throw new Error("No search terms were returned. Please try again.");
      }
      setSuggestedTerms(body.terms);
      toast.success("Search term suggestions are ready.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not suggest search terms.");
    } finally {
      setSuggesting(false);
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
            disabled={suggesting}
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
          {values.defaultContentType === "youtube" && (
            <div className="space-y-1.5 pt-1">
              <Label>YouTube category</Label>
              <Select
                disabled={suggesting}
                value={values.defaultYoutubeCategory}
                onValueChange={(value) => update("defaultYoutubeCategory", value)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {YOUTUBE_CATEGORIES.map((category) => (
                    <SelectItem key={category} value={category}>
                      {category}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
        </div>
        <div className="space-y-1.5">
          <Label>Default language</Label>
          <Select
            disabled={suggesting}
            value={values.defaultLanguage}
            onValueChange={(value) => update("defaultLanguage", value)}
          >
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
          <Select disabled={suggesting} value={values.defaultTone} onValueChange={(value) => update("defaultTone", value)}>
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
            disabled={suggesting}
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

      <div className="rounded-lg border border-brand-100 bg-brand-50/50 p-3">
        <p className="text-xs font-semibold text-slate-800">Profile overview</p>
        <p className="mt-1 text-xs leading-relaxed text-slate-600">
          <span className="font-medium text-slate-800">{CONTENT_TYPE_LABELS[values.defaultContentType]}:</span>{" "}
          {CONTENT_TYPE_OVERVIEWS[values.defaultContentType]}
        </p>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[10px] text-slate-500">
          {values.defaultContentType === "youtube" && (
            <span>Category: {values.defaultYoutubeCategory}</span>
          )}
          <span>Language: {values.defaultLanguage}</span>
          <span>Tone: {values.defaultTone}</span>
          <span>Audience: {values.defaultAudience || "General audience"}</span>
        </div>
      </div>

      <section className="space-y-3 rounded-lg border border-border p-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="text-xs font-semibold text-slate-800">Content links</p>
            <p className="mt-1 text-[10px] leading-relaxed text-slate-500">
              Add up to {MAX_PROFILE_LINKS} channels or pages to guide search term suggestions.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="gap-1"
            disabled={suggesting || busy || values.profileLinks.length >= MAX_PROFILE_LINKS}
            onClick={() =>
              update("profileLinks", [...values.profileLinks, { type: "youtube_channel", url: "" }])
            }
          >
            <Plus className="h-3.5 w-3.5" />
            Add link
          </Button>
        </div>

        {values.profileLinks.length > 0 ? (
          <div className="space-y-2">
            {values.profileLinks.map((link, index) => (
              <div key={`${index}-${link.type}`} className="grid gap-2 sm:grid-cols-[190px_1fr_auto]">
                <Select
                  disabled={suggesting}
                  value={link.type}
                  onValueChange={(value) => updateProfileLink(index, { type: value as ProfileLinkType })}
                >
                  <SelectTrigger aria-label={`Profile link ${index + 1} type`}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PROFILE_LINK_TYPES.map((type) => (
                      <SelectItem key={type.value} value={type.value}>
                        {type.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Input
                  aria-label={`${PROFILE_LINK_TYPES.find((type) => type.value === link.type)?.label ?? "Profile"} URL`}
                  disabled={suggesting}
                  value={link.url}
                  onChange={(event) => updateProfileLink(index, { url: event.target.value })}
                  placeholder="https://example.com/your-page"
                  maxLength={500}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  disabled={suggesting}
                  aria-label={`Remove profile link ${index + 1}`}
                  onClick={() => update("profileLinks", values.profileLinks.filter((_, linkIndex) => linkIndex !== index))}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </div>
        ) : (
          <p className="rounded-md bg-slate-50 px-3 py-2 text-[10px] text-slate-500">
            No links added yet. You can add a YouTube channel, blog, news page, or social media page.
          </p>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="gap-1.5"
            disabled={suggesting || busy || !values.profileLinks.some((link) => link.url.trim())}
            onClick={suggestSearchTerms}
          >
            {suggesting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
            {suggesting ? "Suggesting…" : "Suggest search terms"}
          </Button>
          {suggestedTerms.length > 0 && (
            <CopyButton value={suggestedTerms.join("\n")} label="Copy all terms" variant="outline" />
          )}
        </div>
        <p className="text-[10px] leading-relaxed text-slate-400">
          Suggestions use link type, domain/path, and your profile settings. TrendRadar does not fetch page contents.
        </p>

        {suggestedTerms.length > 0 && (
          <div className="rounded-md bg-slate-50 p-3">
            <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
              <Link2 className="h-3.5 w-3.5" />
              Suggested search terms
            </div>
            <ul className="grid gap-1.5 sm:grid-cols-2">
              {suggestedTerms.map((term) => (
                <li key={term} className="rounded-md border border-border bg-white px-2.5 py-2 text-xs text-slate-700">
                  {term}
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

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
        <Button type="submit" disabled={busy || suggesting} className="gap-1.5">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          Save settings
        </Button>
      </div>
    </form>
  );
}
