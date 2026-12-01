import { getAiProvider, isAiConfigured, isLocalAiProvider } from "@/lib/ai/gemini";
import { isFirebaseAdminConfigured } from "@/lib/firebase-admin";
import { getStore, isDemoMode } from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const store = getStore();
  const health = await store.healthCheck();

  return Response.json(
    {
      ok: health.ok,
      timestamp: new Date().toISOString(),
      store: { kind: store.kind, ok: health.ok, detail: health.detail },
      features: {
        firebaseAuth: isFirebaseAdminConfigured(),
        ai: isAiConfigured(),
        aiProvider: getAiProvider(),
        gemini: !isLocalAiProvider() && isAiConfigured(),
        demoMode: isDemoMode(),
      },
    },
    { status: health.ok ? 200 : 503, headers: { "Cache-Control": "no-store" } },
  );
}
