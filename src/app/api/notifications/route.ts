import { handleRouteError } from "@/lib/api";
import { getApiUser, unauthorized } from "@/lib/auth";
import { getStore } from "@/lib/store";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const user = await getApiUser(request);
    if (!user) return unauthorized();
    const items = await getStore().listNotifications(user.uid, 20);
    return Response.json({ items });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const user = await getApiUser(request);
    if (!user) return unauthorized();
    await getStore().markNotificationsRead(user.uid);
    return Response.json({ ok: true });
  } catch (error) {
    return handleRouteError(error);
  }
}
