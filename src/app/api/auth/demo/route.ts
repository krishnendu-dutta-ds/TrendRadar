import { cookies } from "next/headers";

import { demoUser, SESSION_COOKIE, sessionCookieOptions } from "@/lib/auth";
import { isFirebaseAdminConfigured } from "@/lib/firebase-admin";

export const runtime = "nodejs";

/**
 * Demo sessions are only available while Firebase is not configured, so they
 * can never weaken a real deployment's authentication.
 */
export async function POST() {
  if (isFirebaseAdminConfigured()) {
    return Response.json(
      { error: "Demo mode is disabled because Firebase Authentication is configured." },
      { status: 409 },
    );
  }

  const store = await cookies();
  store.set(SESSION_COOKIE, "d:demo", sessionCookieOptions(60 * 60 * 24 * 30));
  return Response.json({ ok: true, user: demoUser().uid });
}
