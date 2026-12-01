import { isEmailConfigured, sendAlertEmail } from "@/lib/notifications/email";
import { getStore } from "@/lib/store";
import type { AlertRule, Notification, Trend } from "@/lib/types";
import { sanitizeDocId } from "@/lib/utils";

const FREQUENCY_MS: Record<AlertRule["frequency"], number> = {
  every_run: 0,
  hourly: 60 * 60 * 1000,
  daily: 24 * 60 * 60 * 1000,
};

function matches(alert: AlertRule, trend: Trend): boolean {
  if (!alert.active) return false;
  if (alert.geo && alert.geo !== trend.geo) return false;
  if (alert.categories.length > 0 && !alert.categories.includes(trend.category)) return false;

  if (alert.keywords.length > 0) {
    const haystack = `${trend.normalizedQuery} ${trend.news.map((item) => item.title.toLowerCase()).join(" ")}`;
    const keywordMatch = alert.keywords.some((keyword) =>
      haystack.includes(keyword.toLowerCase().trim()),
    );
    if (!keywordMatch) return false;
  }

  if (alert.minGrowth > 0) {
    if (trend.growthPct === null || trend.growthPct < alert.minGrowth) return false;
  }

  return true;
}

function withinCooldown(alert: AlertRule, now: Date): boolean {
  if (!alert.lastTriggeredAt) return false;
  const window = FREQUENCY_MS[alert.frequency];
  if (window === 0) return false;
  return now.getTime() - new Date(alert.lastTriggeredAt).getTime() < window;
}

/** Evaluates every active alert against freshly collected trends. */
export async function evaluateAlerts(trends: Trend[]): Promise<{ triggered: number }> {
  const store = getStore();
  const alerts = await store.listAllAlerts();
  if (alerts.length === 0 || trends.length === 0) return { triggered: 0 };

  const now = new Date();
  let triggered = 0;

  for (const alert of alerts) {
    if (withinCooldown(alert, now)) continue;

    const hits = trends.filter((trend) => matches(alert, trend));
    if (hits.length === 0) continue;

    const top = [...hits].sort((a, b) => a.rank - b.rank).slice(0, 3);
    const notification: Notification = {
      id: sanitizeDocId(`alert_${alert.id}_${now.toISOString()}`),
      userId: alert.userId,
      title: `Alert: ${alert.name}`,
      body:
        hits.length === 1
          ? `"${top[0].query}" matched your alert in ${top[0].country}.`
          : `${hits.length} keywords matched your alert, including "${top[0].query}" and "${top[1]?.query ?? ""}".`,
      href: `/explore?search=${encodeURIComponent(top[0].query)}&geo=${top[0].geo}`,
      kind: "alert",
      read: false,
      createdAt: now.toISOString(),
    };
    await store.addNotification(notification);

    if (alert.email && isEmailConfigured() && process.env.ALERT_FROM_EMAIL) {
      // Alerts store the owner's email so notifications do not need an Admin lookup.
      const recipient = alert.emailAddress ?? null;
      if (recipient) {
        await sendAlertEmail({
          to: recipient,
          subject: `TrendRadar alert: ${alert.name}`,
          html: `<h2>${alert.name}</h2><p>${hits.length} keyword(s) matched.</p><ul>${top
            .map((trend) => `<li><strong>${escapeHtml(trend.query)}</strong> — ${escapeHtml(trend.country)}</li>`)
            .join("")}</ul>`,
        });
      }
    }

    await store.saveAlert({
      ...alert,
      lastTriggeredAt: now.toISOString(),
      triggeredCount: alert.triggeredCount + 1,
      updatedAt: now.toISOString(),
    });
    triggered += 1;
  }

  return { triggered };
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => {
    switch (char) {
      case "&":
        return "&amp;";
      case "<":
        return "&lt;";
      case ">":
        return "&gt;";
      case '"':
        return "&quot;";
      default:
        return "&#39;";
    }
  });
}
