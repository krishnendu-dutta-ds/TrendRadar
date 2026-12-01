import { handleRouteError, jsonError } from "@/lib/api";
import { getApiUser, unauthorized } from "@/lib/auth";
import { getStore } from "@/lib/store";

export const runtime = "nodejs";

export async function DELETE(request: Request) {
  try {
    const user = await getApiUser(request);
    if (!user) return unauthorized();

    const id = new URL(request.url).searchParams.get("id")?.trim();
    if (!id) return jsonError("A title generation id is required.");

    const deleted = await getStore().deleteTitleSet(user.uid, id);
    if (!deleted) return jsonError("Title generation not found.", 404);
    return Response.json({ ok: true });
  } catch (error) {
    return handleRouteError(error);
  }
}
