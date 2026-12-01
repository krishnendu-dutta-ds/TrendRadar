import { randomUUID } from "node:crypto";

import { handleRouteError, jsonError, readBody } from "@/lib/api";
import { getApiUser, unauthorized } from "@/lib/auth";
import { getStore } from "@/lib/store";
import { CONTENT_TYPES } from "@/lib/settings";
import type { ContentType } from "@/lib/types";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const user = await getApiUser(request);
    if (!user) return unauthorized();
    return Response.json({ items: await getStore().listSavedTitles(user.uid) });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await getApiUser(request);
    if (!user) return unauthorized();

    const body = await readBody<{
      text?: string;
      keyword?: string;
      contentType?: string;
      qualityScore?: number;
      trendId?: string;
    }>(request);

    const text = body?.text?.trim();
    if (!text) return jsonError("Title text is required.");

    const contentType =
      (CONTENT_TYPES.find((item) => item.value === body?.contentType)?.value as ContentType) ?? "seo_blog";

    const id = randomUUID();
    await getStore().saveSavedTitle({
      id,
      userId: user.uid,
      trendId: body?.trendId ?? null,
      keyword: body?.keyword?.trim() ?? "",
      text: text.slice(0, 300),
      contentType,
      qualityScore: Math.max(0, Math.min(100, Math.round(body?.qualityScore ?? 0))),
      createdAt: new Date().toISOString(),
    });

    return Response.json({ ok: true, id });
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
    await getStore().deleteSavedTitle(user.uid, id);
    return Response.json({ ok: true });
  } catch (error) {
    return handleRouteError(error);
  }
}
