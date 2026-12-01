import type { Metadata } from "next";
import { Activity, CreditCard, KeyRound, ShieldCheck, Sparkles } from "lucide-react";

import { PageHeader } from "@/components/layout/page-header";
import { GeminiKeyCard } from "@/components/settings/gemini-key-card";
import { SettingsForm } from "@/components/settings/settings-form";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { getAiKeyState } from "@/lib/ai/gemini";
import { getQuota } from "@/lib/ai/quota";
import { requireUser } from "@/lib/auth";
import { AI_DAILY_LIMIT } from "@/lib/settings";
import { getStore } from "@/lib/store";
import { formatDateTime } from "@/lib/utils";

export const metadata: Metadata = { title: "Settings" };
export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const user = await requireUser("/settings");
  const store = getStore();
  const [settings, quota, health, aiState] = await Promise.all([
    store.getSettings(user.uid),
    getQuota(user.uid),
    store.healthCheck(),
    getAiKeyState(user.uid),
  ]);

  const aiConfigured = aiState.source !== "none";
  const serverKeyAvailable = Boolean(process.env.GEMINI_API_KEY?.trim());

  const limit = AI_DAILY_LIMIT;
  const used = Math.max(0, limit - quota.remaining);
  const usedPct = limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
        description="Your profile, generation defaults, AI usage and the storage backend this deployment is using."
      />

      <div className="grid gap-4 lg:grid-cols-[1.6fr_1fr]">
        <Card>
          <CardHeader>
            <CardTitle>Profile</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="mb-5 flex items-center gap-3 rounded-lg border border-border bg-slate-50/60 p-3">
              <span className="grid h-10 w-10 place-items-center rounded-full bg-brand-600 text-sm font-semibold text-white">
                {(user.name ?? user.email ?? "T").slice(0, 1).toUpperCase()}
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-slate-900">{user.name ?? "TrendRadar user"}</p>
                <p className="truncate text-xs text-slate-500">{user.email ?? "No email on the session"}</p>
              </div>
              <div className="ml-auto flex items-center gap-1.5">
                {user.demo && <Badge variant="warning">Demo</Badge>}
                <Badge variant="muted">{user.uid.slice(0, 8)}</Badge>
              </div>
            </div>
            <SettingsForm
              settings={{
                defaultGeo: settings.defaultGeo,
                defaultLanguage: settings.defaultLanguage,
                defaultTone: settings.defaultTone,
                defaultAudience: settings.defaultAudience,
                defaultContentType: settings.defaultContentType,
                emailAlerts: settings.emailAlerts,
                weeklyDigest: settings.weeklyDigest,
                timezone: settings.timezone,
              }}
            />
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader className="flex-row items-center gap-2 space-y-0">
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-slate-100 text-slate-600 ring-1 ring-inset ring-slate-200">
                <KeyRound className="h-4 w-4" />
              </span>
              <div>
                <CardTitle>AI provider</CardTitle>
                <p className="mt-1 text-xs text-slate-500">
                  YouTube titles and SEO packs use Gemini, then Qwen reviews the results locally.
                </p>
              </div>
            </CardHeader>
            <CardContent>
              <GeminiKeyCard
                source={aiState.source}
                hint={aiState.hint}
                serverKeyAvailable={serverKeyAvailable}
              />
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex-row items-center gap-2 space-y-0">
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-violet-50 text-violet-600 ring-1 ring-inset ring-violet-100">
                <Sparkles className="h-4 w-4" />
              </span>
              <CardTitle>AI usage today</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-end justify-between">
                <p className="text-2xl font-semibold tracking-tight">{used}</p>
                <p className="text-xs text-slate-400">
                  {aiState.source === "local" ? "hosted requests used" : `of ${limit} hosted requests`}
                </p>
              </div>
              <Progress value={usedPct} />
              <p className="text-[11px] leading-relaxed text-slate-400">
                {aiConfigured
                  ? aiState.source === "local"
                    ? "Qwen review runs locally. YouTube generation uses Gemini and consumes hosted quota; other local generations do not."
                    : `${quota.remaining} hosted Gemini requests remain today. ${
                        aiState.source === "user" ? "Requests use your saved Gemini key." : "Requests use the deployment's Gemini key."
                      } The limit is set by TRENDRADAR_AI_DAILY_LIMIT.`
                  : "No Gemini key is configured for hosted mode. Add one above or switch back to local inference."}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-center gap-2 space-y-0">
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-50 text-brand-600 ring-1 ring-inset ring-brand-100">
                <CreditCard className="h-4 w-4" />
              </span>
              <CardTitle>Subscription</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium capitalize">{user.plan} plan</p>
                <Badge variant="success">Active</Badge>
              </div>
              <p className="text-[11px] leading-relaxed text-slate-400">
                This build runs on free-tier services: Firestore for storage, Gemini free tier for AI and
                Vercel hosting. Billing is not wired into the app, so no upgrade is offered here.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-center gap-2 space-y-0">
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-emerald-50 text-emerald-600 ring-1 ring-inset ring-emerald-100">
                <Activity className="h-4 w-4" />
              </span>
              <CardTitle>System status</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-xs text-slate-600">
              <div className="flex items-center justify-between">
                <span>Storage backend</span>
                <Badge variant={health.ok ? "success" : "destructive"}>
                  {store.kind === "firestore" ? "Firestore" : "Local file"}
                </Badge>
              </div>
              <p className="text-[11px] text-slate-500">{health.detail}</p>
              <div className="flex items-center justify-between border-t border-border/60 pt-2">
                <span className="inline-flex items-center gap-1">
                  <ShieldCheck className="h-3.5 w-3.5" /> AI provider
                </span>
                <span className={aiConfigured ? "text-emerald-600" : "text-amber-600"}>
                  {aiConfigured
                    ? aiState.source === "user"
                      ? `Your key (${aiState.hint})`
                      : aiState.source === "server"
                        ? "Server key"
                        : "Gemini key needed for YouTube"
                    : "Not configured"}
                </span>
              </div>
              <div className="flex items-center justify-between border-t border-border/60 pt-2">
                <span>Settings updated</span>
                <span className="text-slate-400">{formatDateTime(settings.updatedAt)}</span>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      <div className="rounded-lg border border-border bg-slate-50/60 p-4 text-[11px] leading-relaxed text-slate-500">
        <p className="font-semibold text-slate-700">Data honesty</p>
        <p className="mt-1">
          Every number in TrendRadar comes from stored collection runs. Google Trends&apos; RSS feed publishes a
          ranked list and an approximate traffic label — not exact search volume. TrendRadar labels its derived
          rank index and growth estimates as derived, and shows &ldquo;Insufficient data&rdquo; rather than a
          predicted trend class when there are fewer than three observations.
        </p>
      </div>
    </div>
  );
}
