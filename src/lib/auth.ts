import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { getAdminAuth, isFirebaseAdminConfigured } from "@/lib/firebase-admin";
import type { AppUser } from "@/lib/types";

export const SESSION_COOKIE = "tr_session";
export const DEMO_UID = "demo-user";
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 5; // 5 days

export function demoUser(): AppUser {
  return {
    uid: DEMO_UID,
    email: "demo@trendradar.local",
    name: "Demo Explorer",
    picture: null,
    demo: true,
    plan: "free",
  };
}

function buildUser(decoded: {
  uid: string;
  email?: string;
  name?: string;
  picture?: string;
}): AppUser {
  return {
    uid: decoded.uid,
    email: decoded.email ?? null,
    name: decoded.name ?? decoded.email?.split("@")[0] ?? "TrendRadar user",
    picture: decoded.picture ?? null,
    demo: false,
    plan: "free",
  };
}

/** Resolves a session cookie of the form "d:...", "s:<sessionCookie>" or "t:<idToken>". */
export async function resolveSessionValue(raw: string | null | undefined): Promise<AppUser | null> {
  if (!raw) return null;
  const separator = raw.indexOf(":");
  if (separator === -1) return null;
  const kind = raw.slice(0, separator);
  const token = raw.slice(separator + 1);
  if (!token) return null;

  if (kind === "d") {
    // Demo sessions exist only when Firebase Admin is not configured, so they
    // can never be used to bypass a real deployment's authentication.
    if (isFirebaseAdminConfigured()) return null;
    return demoUser();
  }

  const auth = getAdminAuth();
  if (!auth) return null;

  try {
    if (kind === "s") {
      const decoded = await auth.verifySessionCookie(token, true);
      return buildUser({
        uid: decoded.uid,
        email: decoded.email,
        name: decoded.name,
        picture: decoded.picture,
      });
    }
    if (kind === "t") {
      const decoded = await auth.verifyIdToken(token, true);
      return buildUser({
        uid: decoded.uid,
        email: decoded.email,
        name: decoded.name,
        picture: decoded.picture,
      });
    }
  } catch {
    return null;
  }

  return null;
}

export async function getCurrentUser(): Promise<AppUser | null> {
  const store = await cookies();
  return resolveSessionValue(store.get(SESSION_COOKIE)?.value);
}

/** Reads the session from the cookie or an Authorization: Bearer <idToken> header. */
export async function getApiUser(request: Request): Promise<AppUser | null> {
  const header = request.headers.get("authorization");
  if (header?.toLowerCase().startsWith("bearer ")) {
    const token = header.slice(7).trim();
    const user = await resolveSessionValue(`t:${token}`);
    if (user) return user;
  }
  return getCurrentUser();
}

export async function requireUser(nextPath = "/dashboard"): Promise<AppUser> {
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  return user;
}

export function sessionCookieOptions(maxAge = SESSION_MAX_AGE_SECONDS) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge,
  };
}

/** Exchanges a Firebase ID token for a long-lived session cookie. */
export async function createSessionValue(idToken: string): Promise<{ value: string; maxAge: number }> {
  const auth = getAdminAuth();
  if (!auth) throw new Error("Firebase Admin SDK is not configured on the server");

  await auth.verifyIdToken(idToken, true);
  try {
    const sessionCookie = await auth.createSessionCookie(idToken, {
      expiresIn: SESSION_MAX_AGE_SECONDS * 1000,
    });
    return { value: `s:${sessionCookie}`, maxAge: SESSION_MAX_AGE_SECONDS };
  } catch {
    // Service accounts without the required IAM role can still verify tokens.
    return { value: `t:${idToken}`, maxAge: 60 * 60 };
  }
}

export function unauthorized(message = "You need to sign in to do that.") {
  return Response.json({ error: message }, { status: 401 });
}
