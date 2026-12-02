import { getAiModelState, isValidLocalModelId } from "@/lib/ai/provider";
import { handleRouteError, jsonError, readBody } from "@/lib/api";
import { getApiUser, unauthorized } from "@/lib/auth";
import { getStore } from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** The local model stored for this user (never an API key — none is needed). */
export async function GET(request: Request) {
  try {
    const user = await getApiUser(request);
    if (!user) return unauthorized();
    return Response.json(await getAiModelState(user.uid), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await getApiUser(request);
    if (!user) return unauthorized();

    const body = await readBody<{ model?: string }>(request);
    const model = body?.model?.trim();
    if (!model) return jsonError("Enter a Hugging Face model id first.");
    if (!isValidLocalModelId(model)) {
      return jsonError("Use a Hugging Face repo id in the form owner/model, for example onnx-community/Qwen3-0.6B-ONNX.");
    }

    await getStore().saveAiModel(user.uid, model);
    return Response.json({ ok: true, ...(await getAiModelState(user.uid)) });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function DELETE(request: Request) {
  try {
    const user = await getApiUser(request);
    if (!user) return unauthorized();

    await getStore().deleteAiModel(user.uid);
    return Response.json({ ok: true, ...(await getAiModelState(user.uid)) });
  } catch (error) {
    return handleRouteError(error);
  }
}
