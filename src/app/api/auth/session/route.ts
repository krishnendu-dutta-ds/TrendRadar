import { cookies } from "next/headers";

import { createSessionValue, SESSION_COOKIE, sessionCookieOptions } from "@/lib/auth";
import { isFirebaseAdminConfigured } from "@/lib/firebase-admin";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!isFirebaseAdminConfigured()) {
    return Response.json(
      { error: "Firebase Admin SDK is not configured on the server." },
      { status: 503 },
    );
  }

  let idToken: string | undefined;
  try {
    const body = (await request.json()) as { idToken?: string };
    idToken = body.idToken;
  } catch {
    return Response.json({ error: "Invalid request body." }, { status: 400 });
  }

  if (!idToken) return Response.json({ error: "Missing idToken." }, { status: 400 });

  try {
    const session = await createSessionValue(idToken);
    const store = await cookies();
    store.set(SESSION_COOKIE, session.value, sessionCookieOptions(session.maxAge));
    return Response.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not verify the session.";
    return Response.json({ error: message }, { status: 401 });
  }
}

export async function DELETE() {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
  return Response.json({ ok: true });
}
