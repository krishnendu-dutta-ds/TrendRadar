import { randomUUID } from "node:crypto";

import { handleRouteError, jsonError, readBody } from "@/lib/api";
import { getApiUser, unauthorized } from "@/lib/auth";
import { isSupportedGeo } from "@/lib/countries";
import { isSystemCategory } from "@/lib/categories";
import { getStore } from "@/lib/store";
import type { AlertFrequency, AlertRule } from "@/lib/types";

export const runtime = "nodejs";

const FREQUENCIES: AlertFrequency[] = ["every_run", "hourly", "daily"];

export async function GET(request: Request) {
  try {
    const user = await getApiUser(request);
    if (!user) return unauthorized();
    return Response.json({ items: await getStore().listAlerts(user.uid) });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await getApiUser(request);
    if (!user) return unauthorized();

    const body = await readBody<{
      name?: string;
      keywords?: string | string[];
      geo?: string | null;
      categories?: string[];
      minGrowth?: number;
      frequency?: string;
      email?: boolean;
    }>(request);

    const name = body?.name?.trim();
    if (!name || name.length < 2) return jsonError("Give the alert a name of at least 2 characters.");

    const keywords = Array.isArray(body?.keywords)
      ? body.keywords
      : String(body?.keywords ?? "")
          .split(",")
          .map((item) => item.trim());

    const cleanKeywords = keywords
      .map((keyword) => String(keyword).trim())
      .filter(Boolean)
      .slice(0, 10);

    const categories = Array.isArray(body?.categories)
      ? body.categories.filter((category) => isSystemCategory(category)).slice(0, 9)
      : [];

    const minGrowth = Number.isFinite(body?.minGrowth) ? Math.min(Math.max(Number(body?.minGrowth), 0), 1000) : 0;
    const frequency = FREQUENCIES.includes(body?.frequency as AlertFrequency)
      ? (body?.frequency as AlertFrequency)
      : "daily";
    const geo = body?.geo && isSupportedGeo(body.geo) ? body.geo.toUpperCase() : null;

    const alert: AlertRule = {
      id: randomUUID(),
      userId: user.uid,
      name: name.slice(0, 80),
      keywords: cleanKeywords,
      geo,
      categories,
      minGrowth,
      frequency,
      email: Boolean(body?.email),
      emailAddress: user.email,
      active: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      lastTriggeredAt: null,
      triggeredCount: 0,
    };

    await getStore().saveAlert(alert);
    return Response.json({ alert });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const user = await getApiUser(request);
    if (!user) return unauthorized();

    const body = await readBody<{ id?: string; active?: boolean }>(request);
    if (!body?.id) return jsonError("id is required.");

    const store = getStore();
    const alerts = await store.listAlerts(user.uid);
    const existing = alerts.find((alert) => alert.id === body.id);
    if (!existing) return jsonError("Alert not found.", 404);

    const updated: AlertRule = {
      ...existing,
      active: typeof body.active === "boolean" ? body.active : existing.active,
      updatedAt: new Date().toISOString(),
    };
    await store.saveAlert(updated);
    return Response.json({ alert: updated });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function DELETE(request: Request) {
  try {
    const user = await getApiUser(request);
    if (!user) return unauthorized();
    const id = new URL(request.url).searchParams.get("id");
    if (!id) return jsonError("id is required.");
    await getStore().deleteAlert(user.uid, id);
    return Response.json({ ok: true });
  } catch (error) {
    return handleRouteError(error);
  }
}
