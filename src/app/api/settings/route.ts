import { handleRouteError, readBody } from "@/lib/api";
import { getApiUser, unauthorized } from "@/lib/auth";
import { isGeoSelection, isGlobalGeo, WORLDWIDE_GEO } from "@/lib/countries";
import { CONTENT_TYPES, YOUTUBE_CATEGORIES } from "@/lib/settings";
import { normalizeProfileLinks } from "@/lib/profile-links";
import { getStore } from "@/lib/store";
import type { ContentType, UserSettings } from "@/lib/types";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const user = await getApiUser(request);
    if (!user) return unauthorized();
    return Response.json({ settings: await getStore().getSettings(user.uid) });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function PUT(request: Request) {
  try {
    const user = await getApiUser(request);
    if (!user) return unauthorized();

    const body = await readBody<Partial<UserSettings>>(request);
    if (!body) return Response.json({ error: "Invalid body." }, { status: 400 });

    const store = getStore();
    const current = await store.getSettings(user.uid);

    const contentType = CONTENT_TYPES.find((item) => item.value === body.defaultContentType)?.value;
    const youtubeCategory = YOUTUBE_CATEGORIES.find((category) => category === body.defaultYoutubeCategory);
    const profileLinks =
      body.profileLinks === undefined ? { ok: true as const, links: current.profileLinks } : normalizeProfileLinks(body.profileLinks);
    if (!profileLinks.ok) return Response.json({ error: profileLinks.error }, { status: 400 });

    const next: UserSettings = {
      ...current,
      defaultGeo:
        body.defaultGeo && isGeoSelection(body.defaultGeo)
          ? isGlobalGeo(body.defaultGeo)
            ? WORLDWIDE_GEO
            : body.defaultGeo.toUpperCase()
          : current.defaultGeo,
      defaultGeoCustomized: true,
      defaultLanguage: body.defaultLanguage?.slice(0, 40) || current.defaultLanguage,
      defaultTone: body.defaultTone?.slice(0, 40) || current.defaultTone,
      defaultAudience: body.defaultAudience?.slice(0, 80) || current.defaultAudience,
      defaultContentType: (contentType as ContentType | undefined) ?? current.defaultContentType,
      defaultYoutubeCategory: youtubeCategory ?? current.defaultYoutubeCategory,
      profileLinks: profileLinks.links,
      emailAlerts: typeof body.emailAlerts === "boolean" ? body.emailAlerts : current.emailAlerts,
      weeklyDigest: typeof body.weeklyDigest === "boolean" ? body.weeklyDigest : current.weeklyDigest,
      timezone: body.timezone?.slice(0, 60) || current.timezone,
      updatedAt: new Date().toISOString(),
    };

    await store.saveSettings(next);
    return Response.json({ settings: next });
  } catch (error) {
    return handleRouteError(error);
  }
}
