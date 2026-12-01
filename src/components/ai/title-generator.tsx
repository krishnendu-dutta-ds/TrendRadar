"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, RefreshCw, Save, Sparkles, Wand2 } from "lucide-react";

import { CopyButton } from "@/components/shared/copy-button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "@/components/ui/sonner";
import { Textarea } from "@/components/ui/textarea";
import { COUNTRIES, WORLDWIDE_GEO } from "@/lib/countries";
import { LANGUAGES, TONES } from "@/lib/settings";
import type { TitleSet } from "@/lib/types";
import { cn } from "@/lib/utils";

interface Quota {
  used: number;
  limit: number;
  remaining: number;
}

interface Defaults {
  language: string;
  tone: string;
  audience: string;
}

interface YoutubeSeoPack {
  description: string;
  tags: string[];
  hashtags: string[];
  openingHook: string;
  model: string;
}

export function TitleGenerator({
  configured,
  localReview,
  quota,
  defaults,
  initialKeyword,
  trendId,
  initialResult,
}: {
  configured: boolean;
  localReview: boolean;
  quota: Quota;
  defaults: Defaults;
  initialKeyword: string;
  trendId: string | null;
  initialResult: TitleSet | null;
}) {
  const router = useRouter();
  const [keyword, setKeyword] = useState(initialKeyword);
  const [secondaryKeyword, setSecondaryKeyword] = useState("");
  const [audience, setAudience] = useState(defaults.audience);
  const [language, setLanguage] = useState(defaults.language);
  const [tone, setTone] = useState(defaults.tone);
  const [geo, setGeo] = useState(WORLDWIDE_GEO);
  const [result, setResult] = useState<TitleSet | null>(initialResult);
  const [selectedTitle, setSelectedTitle] = useState<string | null>(null);
  const [seoPack, setSeoPack] = useState<YoutubeSeoPack | null>(null);
  const [seoPackBusy, setSeoPackBusy] = useState(false);
  const [seoPackError, setSeoPackError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedTitles, setSavedTitles] = useState<Record<string, boolean>>({});

  const remaining = Math.max(0, quota.remaining);

  useEffect(() => {
    setResult(initialResult);
    setSelectedTitle(null);
    setSeoPack(null);
  }, [initialResult]);

  async function generate() {
    if (!keyword.trim()) {
      setError("Enter a main keyword first.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/titles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          keyword: keyword.trim(),
          secondaryKeyword: secondaryKeyword.trim() || undefined,
          contentType: "youtube",
          audience,
          language,
          tone,
          geo,
          trendId: trendId ?? undefined,
        }),
      });
      const body = (await response.json()) as { set?: TitleSet; error?: string };
      if (!response.ok || !body.set) throw new Error(body.error ?? "Title generation failed.");
      setResult(body.set);
      setSelectedTitle(null);
      setSeoPack(null);
      setSeoPackError(null);
      setSavedTitles({});
      toast.success(`${body.set.titles.length} titles generated`);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Title generation failed.");
    } finally {
      setBusy(false);
    }
  }

  async function generateSeoPack() {
    if (!result || !selectedTitle) return;
    setSeoPackBusy(true);
    setSeoPackError(null);
    try {
      const response = await fetch("/api/titles/seo-pack", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          keyword: result.keyword,
          title: selectedTitle,
          audience: result.audience,
          language: result.language,
          tone: result.tone,
        }),
      });
      const body = (await response.json()) as { pack?: YoutubeSeoPack; error?: string };
      if (!response.ok || !body.pack) throw new Error(body.error ?? "Could not generate the YouTube SEO pack.");
      setSeoPack(body.pack);
      toast.success("YouTube SEO pack generated");
    } catch (caught) {
      setSeoPackError(caught instanceof Error ? caught.message : "Could not generate the YouTube SEO pack.");
    } finally {
      setSeoPackBusy(false);
    }
  }

  async function saveTitle(index: number) {
    if (!result) return;
    const title = result.titles[index];
    if (!title) return;
    try {
      const response = await fetch("/api/titles/save", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: title.text,
          keyword: result.keyword,
          contentType: title.contentType,
          qualityScore: title.qualityScore,
          trendId: result.trendId,
        }),
      });
      if (!response.ok) throw new Error("Could not save the title.");
      setSavedTitles((current) => ({ ...current, [title.text]: true }));
      toast.success("Title saved");
      router.refresh();
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : "Could not save the title.");
    }
  }

  if (!configured) {
    return (
      <Alert variant="warning">
        <Sparkles />
        <AlertTitle>AI title generation needs a configured provider</AlertTitle>
        <AlertDescription>
          Add your key in <strong>Settings → Gemini API key</strong> (or set{" "}
          <code className="rounded bg-white/70 px-1">GEMINI_API_KEY</code> on the server) to enable this
          feature. TrendRadar never generates placeholder titles locally.
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="grid gap-5 xl:grid-cols-[380px_1fr]">
      <Card className="h-fit xl:sticky xl:top-20">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Wand2 className="h-4 w-4 text-brand-500" />
            Brief
          </CardTitle>
          <p className="mt-1 text-xs text-slate-500">
            {localReview
              ? "Gemini creates the YouTube title ideas; Qwen reviews them locally. Choose one to build its SEO pack."
              : "Get YouTube title suggestions for your keyword, choose one, then build its SEO pack."}
          </p>
        </CardHeader>
        <CardContent className="space-y-3.5">
          <div className="space-y-1.5">
            <Label htmlFor="keyword">Main keyword</Label>
            <Input
              id="keyword"
              value={keyword}
              onChange={(event) => setKeyword(event.target.value)}
              placeholder="e.g. delhi air quality index"
              maxLength={120}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="secondary">Secondary keyword (optional)</Label>
            <Input
              id="secondary"
              value={secondaryKeyword}
              onChange={(event) => setSecondaryKeyword(event.target.value)}
              placeholder="e.g. health advisory"
              maxLength={80}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Language</Label>
              <Select value={language} onValueChange={setLanguage}>
                <SelectTrigger aria-label="Language">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {LANGUAGES.map((item) => (
                    <SelectItem key={item} value={item}>
                      {item}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Tone</Label>
              <Select value={tone} onValueChange={setTone}>
                <SelectTrigger aria-label="Tone">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TONES.map((item) => (
                    <SelectItem key={item} value={item}>
                      {item}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Trend context region</Label>
            <Select value={geo} onValueChange={setGeo}>
              <SelectTrigger aria-label="Trend context region">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={WORLDWIDE_GEO}>🌐 Worldwide (all regions)</SelectItem>
                {COUNTRIES.map((item) => (
                  <SelectItem key={item.geo} value={item.geo}>
                    {item.flag} {item.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-[10px] text-slate-400">
              Worldwide searches trend context across all available regions. Titles remain keyword- and language-focused.
            </p>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="audience">Target audience</Label>
            <Textarea
              id="audience"
              value={audience}
              onChange={(event) => setAudience(event.target.value)}
              className="min-h-[60px] text-sm"
              maxLength={140}
              placeholder="e.g. independent creators and small businesses"
            />
          </div>

          {error && (
            <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700 ring-1 ring-inset ring-rose-100">
              {error}
            </p>
          )}

          <Button onClick={generate} disabled={busy || remaining === 0} className="w-full gap-2">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            {busy ? "Generating…" : result ? "Regenerate titles" : "Generate titles"}
          </Button>
          <p className="text-center text-[10px] text-slate-400">
            {localReview
              ? `${remaining} of ${quota.limit} hosted Gemini requests left today · Qwen review runs locally`
              : `${remaining} of ${quota.limit} hosted requests left today`}
          </p>
          {remaining === 0 && (
            <p className="rounded-lg bg-amber-50 px-3 py-2 text-[11px] text-amber-800">
              Daily AI limit reached. It resets at midnight UTC.
            </p>
          )}
        </CardContent>
      </Card>

      <div className="space-y-4">
        {!result ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center gap-3 px-6 py-20 text-center">
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-brand-500 to-violet-500 text-white shadow-sm">
                <Sparkles className="h-5 w-5" />
              </span>
              <p className="text-sm font-semibold text-slate-900">Your titles will appear here</p>
              <p className="max-w-md text-xs leading-relaxed text-slate-500">
                  Generate YouTube title ideas from your keyword, then select one to create its SEO pack.
                  These are AI-generated suggestions, not a live list of viral videos. They can support relevance
                  and presentation but cannot guarantee views or ranking.
              </p>
            </CardContent>
          </Card>
        ) : (
          <>
            <Card>
              <CardHeader className="flex-row items-start justify-between space-y-0">
                <div className="space-y-1">
                  <CardTitle className="capitalize">{result.keyword}</CardTitle>
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    <Badge variant="secondary">YouTube title</Badge>
                    <Badge variant="outline">{result.language}</Badge>
                    <Badge variant="outline">{result.tone}</Badge>
                    <Badge variant="muted">{result.model}</Badge>
                  </div>
                </div>
                <Button variant="outline" size="sm" onClick={generate} disabled={busy} className="gap-1.5 bg-white">
                  {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
                  Regenerate
                </Button>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Search intent</p>
                  <p className="mt-1 text-sm leading-relaxed text-slate-700">{result.searchIntent}</p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Content angle</p>
                  <p className="mt-1 text-sm leading-relaxed text-slate-700">{result.contentAngle}</p>
                </div>
                {result.relatedKeywords.length > 0 && (
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                      Related keywords
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {result.relatedKeywords.map((item) => (
                        <Badge key={item} variant="secondary">
                          {item}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            <div className="space-y-2">
              {result.titles.map((title, index) => (
                <div
                  key={`${title.text}-${index}`}
                  className={cn(
                    "rounded-xl border bg-white p-3.5 shadow-card transition-shadow hover:shadow-soft",
                    selectedTitle === title.text ? "border-brand-500 ring-2 ring-brand-100" : "border-border/80",
                  )}
                >
                  <div className="flex items-start gap-3">
                    <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-md bg-slate-100 text-[11px] font-semibold text-slate-500">
                      {index + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium leading-snug text-slate-900">{title.text}</p>
                      <p className="mt-1 text-[11px] text-slate-500">{title.intent}</p>
                      <div className="mt-2 flex flex-wrap items-center gap-4">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] uppercase tracking-wide text-slate-400">Relevance</span>
                          <span className="text-[11px] font-medium text-slate-700">{title.keywordRelevance}</span>
                          <span className="h-1 w-14 overflow-hidden rounded-full bg-slate-100">
                            <span
                              className={cn("block h-full rounded-full bg-brand-500")}
                              style={{ width: `${title.keywordRelevance}%` }}
                            />
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] uppercase tracking-wide text-slate-400">Quality</span>
                          <span className="text-[11px] font-medium text-slate-700">{title.qualityScore}</span>
                          <span className="h-1 w-14 overflow-hidden rounded-full bg-slate-100">
                            <span
                              className="block h-full rounded-full bg-emerald-500"
                              style={{ width: `${title.qualityScore}%` }}
                            />
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <Button
                        variant={selectedTitle === title.text ? "default" : "outline"}
                        size="sm"
                        onClick={() => {
                          setSelectedTitle(title.text);
                          setSeoPack(null);
                          setSeoPackError(null);
                        }}
                        aria-pressed={selectedTitle === title.text}
                      >
                        {selectedTitle === title.text ? <Check className="mr-1 h-3.5 w-3.5" /> : null}
                        {selectedTitle === title.text ? "Selected" : "Choose"}
                      </Button>
                      <CopyButton value={title.text} size="icon" />
                      <Button
                        variant="ghost"
                        size="icon"
                        className={cn(
                          "h-8 w-8 text-slate-400 hover:text-brand-600",
                          savedTitles[title.text] && "text-brand-600",
                        )}
                        onClick={() => saveTitle(index)}
                        disabled={savedTitles[title.text]}
                        title={savedTitles[title.text] ? "Saved" : "Save title"}
                      >
                        <Save className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Build your YouTube SEO pack</CardTitle>
                <p className="text-xs text-slate-500">
                  Choose a title above, then generate a matching description, search tags, hashtags, and opening hook.
                </p>
              </CardHeader>
              <CardContent className="space-y-4">
                {selectedTitle ? (
                  <div className="rounded-lg bg-brand-50 p-3 text-sm text-brand-900">
                    Selected title: <strong>{selectedTitle}</strong>
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">Choose one of the suggested titles to continue.</p>
                )}
                {seoPackError && (
                  <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">{seoPackError}</p>
                )}
                <Button
                  onClick={generateSeoPack}
                  disabled={!selectedTitle || busy || seoPackBusy || remaining === 0}
                  className="gap-2"
                >
                  {seoPackBusy && <Loader2 className="h-4 w-4 animate-spin" />}
                  {seoPackBusy ? "Building SEO pack…" : seoPack ? "Regenerate SEO pack" : "Generate SEO pack"}
                </Button>
                {seoPack && (
                  <div className="space-y-4 rounded-lg border border-border/80 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Description</p>
                        <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-slate-700">
                          {seoPack.description}
                        </p>
                      </div>
                      <CopyButton value={seoPack.description} size="icon" />
                    </div>
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Opening hook</p>
                      <div className="mt-1 flex items-start justify-between gap-2">
                        <p className="text-sm text-slate-700">{seoPack.openingHook}</p>
                        <CopyButton value={seoPack.openingHook} size="icon" />
                      </div>
                    </div>
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Search tags</p>
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        {seoPack.tags.map((tag) => <Badge key={tag} variant="secondary">{tag}</Badge>)}
                      </div>
                    </div>
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Hashtags</p>
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        {seoPack.hashtags.map((tag) => <Badge key={tag} variant="outline">{tag}</Badge>)}
                      </div>
                    </div>
                    <p className="text-[11px] leading-relaxed text-slate-500">
                      These suggestions can improve relevance and presentation, but cannot guarantee views, virality, or a top search position.
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>

            <p className="rounded-lg bg-slate-50 px-3 py-2 text-[11px] leading-relaxed text-slate-500">
              Quality and relevance scores are editorial estimates, not YouTube ranking predictions.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
