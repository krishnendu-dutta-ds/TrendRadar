import { randomUUID } from "node:crypto";

import { handleRouteError, jsonError, readBody } from "@/lib/api";
import { getApiUser, unauthorized } from "@/lib/auth";
import { isSystemCategory } from "@/lib/categories";
import { getStore } from "@/lib/store";
import type { CustomCategory } from "@/lib/types";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const user = await getApiUser(request);
    if (!user) return unauthorized();
    return Response.json({ items: await getStore().listCustomCategories(user.uid) });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await getApiUser(request);
    if (!user) return unauthorized();

    const body = await readBody<{ label?: string; keywords?: string | string[] }>(request);
    const label = body?.label?.trim();
    if (!label || label.length < 2) return jsonError("Category name must be at least 2 characters.");
    if (label.length > 40) return jsonError("Category name must be 40 characters or fewer.");

    const keywords = Array.isArray(body?.keywords)
      ? body.keywords
      : String(body?.keywords ?? "")
          .split(",")
          .map((item) => item.trim());

    const clean = Array.from(
      new Set(
        keywords
          .map((keyword) => String(keyword).trim().toLowerCase())
          .filter(Boolean),
      ),
    ).slice(0, 20);

    if (clean.length === 0) return jsonError("Add at least one keyword so trends can be matched.");

    const store = getStore();
    const existing = await store.listCustomCategories(user.uid);
    if (existing.some((category) => category.label.toLowerCase() === label.toLowerCase())) {
      return jsonError("You already have a category with that name.", 409);
    }

    const category: CustomCategory = {
      id: randomUUID(),
      userId: user.uid,
      label,
      keywords: clean,
      createdAt: new Date().toISOString(),
    };

    await store.saveCustomCategory(category);
    return Response.json({ category });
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
    if (isSystemCategory(id)) return jsonError("System categories cannot be deleted.", 400);
    await getStore().deleteCustomCategory(user.uid, id);
    return Response.json({ ok: true });
  } catch (error) {
    return handleRouteError(error);
  }
}
