/** Public (NEXT_PUBLIC_*) configuration checks usable on the server and client. */
export function isFirebaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_FIREBASE_API_KEY &&
      process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN &&
      process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID &&
      process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  );
}

export const APP_NAME = "TrendRadar";
export const APP_TAGLINE = "Know What's Trending. Before Everyone Else.";
