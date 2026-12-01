import { applicationDefault, cert, getApps, initializeApp, type App } from "firebase-admin/app";
import { getAuth, type Auth } from "firebase-admin/auth";
import { getFirestore, type Firestore } from "firebase-admin/firestore";

/**
 * Firebase Admin initialization. Returns null when no service account is
 * configured, which puts the app into local demo mode instead of crashing.
 */

let cachedApp: App | null | undefined;
let adminWarning: string | null = null;

function readServiceAccount(): Record<string, unknown> | null {
  const json = process.env.FIREBASE_SERVICE_ACCOUNT_KEY?.trim();
  if (json) {
    try {
      return JSON.parse(json);
    } catch {
      adminWarning = "FIREBASE_SERVICE_ACCOUNT_KEY is not valid JSON.";
      return null;
    }
  }

  const base64 = process.env.FIREBASE_SERVICE_ACCOUNT_BASE64?.trim();
  if (base64) {
    try {
      return JSON.parse(Buffer.from(base64, "base64").toString("utf8"));
    } catch {
      adminWarning = "FIREBASE_SERVICE_ACCOUNT_BASE64 could not be decoded.";
      return null;
    }
  }

  const projectId = process.env.FIREBASE_PROJECT_ID?.trim();
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL?.trim();
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.trim();
  if (projectId && clientEmail && privateKey) {
    return {
      projectId,
      clientEmail,
      privateKey: privateKey.replace(/\\n/g, "\n"),
    };
  }

  return null;
}

export function isFirebaseAdminConfigured(): boolean {
  return Boolean(readServiceAccount());
}

export function getAdminApp(): App | null {
  if (cachedApp !== undefined) return cachedApp;

  const credentials = readServiceAccount();
  if (!credentials) {
    cachedApp = null;
    return null;
  }

  try {
    const existing = getApps()[0];
    if (existing) {
      cachedApp = existing;
      return cachedApp;
    }
    cachedApp = initializeApp({
      credential: cert(credentials as Parameters<typeof cert>[0]),
      projectId: (credentials.projectId as string | undefined) ?? process.env.FIREBASE_PROJECT_ID,
    });
    return cachedApp;
  } catch (error) {
    adminWarning = error instanceof Error ? error.message : "Unknown Firebase Admin error";
    cachedApp = null;
    return null;
  }
}

export function getAdminDb(): Firestore | null {
  const app = getAdminApp();
  if (!app) return null;
  try {
    return getFirestore(app);
  } catch {
    return null;
  }
}

export function getAdminAuth(): Auth | null {
  const app = getAdminApp();
  if (!app) return null;
  try {
    return getAuth(app);
  } catch {
    return null;
  }
}

/** Uses GOOGLE_APPLICATION_CREDENTIALS when explicit keys are absent (GCP/Functions). */
export function hasApplicationDefault(): boolean {
  return Boolean(process.env.GOOGLE_APPLICATION_CREDENTIALS);
}

export function adminConfigWarning(): string | null {
  return adminWarning;
}

export function initAdminWithApplicationDefault(): App | null {
  if (getAdminApp()) return getAdminApp();
  if (!hasApplicationDefault()) return null;
  try {
    const app = initializeApp({ credential: applicationDefault() });
    cachedApp = app;
    return app;
  } catch {
    return null;
  }
}
