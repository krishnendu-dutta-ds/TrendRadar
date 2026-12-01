import type { Metadata } from "next";
import { Bell } from "lucide-react";

import { AlertsManager } from "@/components/alerts/alerts-manager";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { requireUser } from "@/lib/auth";
import { getStore } from "@/lib/store";

export const metadata: Metadata = { title: "Trend Alerts" };
export const dynamic = "force-dynamic";

export default async function AlertsPage() {
  const user = await requireUser("/alerts");
  const alerts = await getStore().listAlerts(user.uid);
  const active = alerts.filter((alert) => alert.active).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Trend Alerts"
        description="Watch keywords, categories or growth thresholds. Matching alerts create in-app notifications after each collection run."
        actions={
          <Badge variant="muted" className="gap-1">
            <Bell className="h-3 w-3" />
            {active} active of {alerts.length}
          </Badge>
        }
      />

      <AlertsManager
        alerts={alerts.map((alert) => ({
          id: alert.id,
          name: alert.name,
          keywords: alert.keywords,
          geo: alert.geo,
          categories: alert.categories,
          minGrowth: alert.minGrowth,
          frequency: alert.frequency,
          email: alert.email,
          active: alert.active,
          lastTriggeredAt: alert.lastTriggeredAt,
          triggeredCount: alert.triggeredCount,
        }))}
      />

      <p className="text-[11px] text-slate-400">
        In-app notifications are always stored. Email delivery requires RESEND_API_KEY and ALERT_FROM_EMAIL on
        the server; without them alerts remain in-app only, and the UI does not claim an email was sent.
      </p>
    </div>
  );
}
