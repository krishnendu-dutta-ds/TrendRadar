import { handleRouteError, jsonError, readBody } from "@/lib/api";
import { getApiUser, unauthorized } from "@/lib/auth";
import {
  getAiKeyState,
  maskAiKey,
  serverGeminiKey,
  validateGeminiKey,
} from "@/lib/ai/gemini";
import { getStore } from "@/lib/store";

export const runtime = "nodejs";

/** Reports only the source and a masked hint — never the key itself. */
export async function GET(request: Request) {
  try {
    const user = await getApiUser(request);
    if (!user) return unauthorized();
    const state = await getAiKeyState(user.uid);
    return Response.json({ ...state, serverKeyAvailable: Boolean(serverGeminiKey()) });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await getApiUser(request);
    if (!user) return unauthorized();

    const body = await readBody<{ apiKey?: string }>(request);
    const apiKey = body?.apiKey?.trim();
    if (!apiKey) return jsonError("Paste your Gemini API key first.");

    // Verify with Google before storing anything, so a broken key never
    // silently disables the user's AI features.
    await validateGeminiKey(apiKey);
    await getStore().saveAiKey(user.uid, apiKey);

    return Response.json({ ok: true, source: "user", hint: maskAiKey(apiKey) });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function DELETE(request: Request) {
  try {
    const user = await getApiUser(request);
    if (!user) return unauthorized();

    await getStore().deleteAiKey(user.uid);
    const state = await getAiKeyState(user.uid);
    return Response.json({ ok: true, ...state, serverKeyAvailable: Boolean(serverGeminiKey()) });
  } catch (error) {
    return handleRouteError(error);
  }
}
