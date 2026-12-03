import type { Metadata } from "next";
import { Activity, CreditCard, Cpu, ShieldCheck } from "lucide-react";

import { PageHeader } from "@/components/layout/page-header";
import { LocalModelCard } from "@/components/settings/local-model-card";
import { SettingsForm } from "@/components/settings/settings-form";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getAiModelState } from "@/lib/ai/provider";
import { requireUser } from "@/lib/auth";
import { getStore } from "@/lib/store";
import { formatDateTime } from "@/lib/utils";

export const metadata: Metadata = { title: "Settings" };
export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const user = await requireUser("/settings");
  const store = getStore();
  const [settings, health, aiState] = await Promise.all([
    store.getSettings(user.uid),
    store.healthCheck(),
    getAiModelState(user.uid),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
        description="Your profile, generation defaults, the local model that writes your content, and the storage backend this deployment is using."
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
                defaultYoutubeCategory: settings.defaultYoutubeCategory,
                profileLinks: settings.profileLinks,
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
                <Cpu className="h-4 w-4" />
              </span>
              <div>
                <CardTitle>Local AI model</CardTitle>
                <p className="mt-1 text-xs text-slate-500">
                  Titles, SEO packs, insights and content ideas are generated on this server. No API key, no hosted
                  provider.
                </p>
              </div>
            </CardHeader>
            <CardContent>
              <LocalModelCard
                model={aiState.model}
                source={aiState.source}
                defaultModel={aiState.defaultModel}
              />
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
                This build runs on free-tier services: Firestore for storage, transformers.js for AI and Vercel
                hosting. Billing is not wired into the app, so no upgrade is offered here.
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
              <div className="flex items-center justify-between gap-2 border-t border-border/60 pt-2">
                <span className="inline-flex items-center gap-1">
                  <ShieldCheck className="h-3.5 w-3.5" /> AI provider
                </span>
                <span className="truncate text-emerald-600">Local · {aiState.model}</span>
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
