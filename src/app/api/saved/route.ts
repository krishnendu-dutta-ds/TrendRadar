import { handleRouteError, jsonError, readBody } from "@/lib/api";
import { getApiUser, unauthorized } from "@/lib/auth";
import { getStore } from "@/lib/store";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const user = await getApiUser(request);
    if (!user) return unauthorized();
    const items = await getStore().listSaved(user.uid);
    return Response.json({ items });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await getApiUser(request);
    if (!user) return unauthorized();

    const body = await readBody<{ trendId?: string; note?: string }>(request);
    if (!body?.trendId) return jsonError("trendId is required.");

    const store = getStore();
    const trend = await store.getTrend(body.trendId);
    if (!trend) return jsonError("That trend no longer exists.", 404);

    await store.saveSaved({
      id: `${user.uid}_${trend.id}`,
      userId: user.uid,
      trendId: trend.id,
      query: trend.query,
      geo: trend.geo,
      category: trend.category,
      note: body.note?.slice(0, 280) ?? null,
      approxTraffic: trend.approxTraffic,
      status: trend.status,
      savedAt: new Date().toISOString(),
    });

    return Response.json({ ok: true });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function DELETE(request: Request) {
  try {
    const user = await getApiUser(request);
    if (!user) return unauthorized();

    const body = await readBody<{ trendId?: string }>(request);
    const trendId = body?.trendId ?? new URL(request.url).searchParams.get("trendId");
    if (!trendId) return jsonError("trendId is required.");

    await getStore().deleteSaved(user.uid, trendId);
    return Response.json({ ok: true });
  } catch (error) {
    return handleRouteError(error);
  }
}
