import { getAdminDb, isFirebaseAdminConfigured } from "@/lib/firebase-admin";
import { FirestoreStore } from "./firestore";
import { LocalStore } from "./local";
import type { Store } from "./types";

const globalForStore = globalThis as unknown as { __trendradarStore?: Store };

/**
 * Returns the configured store. Firestore when a service account is present,
 * otherwise the local file store (demo mode) so the app is usable out of the box.
 */
export function getStore(): Store {
  // In development, hot reloads can keep a stale singleton alive across code
  // changes (missing new methods). Recreate it per request outside production.
  if (process.env.NODE_ENV !== "production" && globalForStore.__trendradarStore) {
    globalForStore.__trendradarStore = undefined;
  }
  if (globalForStore.__trendradarStore) return globalForStore.__trendradarStore;

  const db = getAdminDb();
  const store: Store = db ? new FirestoreStore(db) : new LocalStore();
  globalForStore.__trendradarStore = store;
  return store;
}

export function isDemoMode(): boolean {
  return !isFirebaseAdminConfigured();
}

export function isFirestoreMode(): boolean {
  return getStore().kind === "firestore";
}

export type { Store } from "./types";
