import { MAX_PROFILE_LINKS, PROFILE_LINK_TYPES } from "@/lib/settings";
import type { ProfileLink } from "@/lib/types";

export type ProfileLinksValidation =
  | { ok: true; links: ProfileLink[] }
  | { ok: false; error: string };

export function normalizeProfileLinks(value: unknown): ProfileLinksValidation {
  if (!Array.isArray(value)) {
    return { ok: false, error: "Profile links must be a list." };
  }
  if (value.length > MAX_PROFILE_LINKS) {
    return { ok: false, error: `Add no more than ${MAX_PROFILE_LINKS} profile links.` };
  }

  const links: ProfileLink[] = [];
  const seenUrls = new Set<string>();

  for (const [index, item] of value.entries()) {
    if (!item || typeof item !== "object") {
      return { ok: false, error: `Profile link ${index + 1} is invalid.` };
    }

    const candidate = item as Record<string, unknown>;
    const type = PROFILE_LINK_TYPES.find((option) => option.value === candidate.type)?.value;
    const rawUrl = typeof candidate.url === "string" ? candidate.url.trim() : "";
    if (!type || !rawUrl || rawUrl.length > 500) {
      return { ok: false, error: `Profile link ${index + 1} needs a supported type and a URL under 500 characters.` };
    }

    let url: URL;
    try {
      url = new URL(/^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`);
    } catch {
      return { ok: false, error: `Profile link ${index + 1} is not a valid URL.` };
    }

    if (!["http:", "https:"].includes(url.protocol) || !url.hostname || url.username || url.password) {
      return { ok: false, error: `Profile link ${index + 1} must use HTTP or HTTPS and not contain embedded credentials.` };
    }

    const normalizedUrl = url.toString();
    const duplicateKey = normalizedUrl.toLowerCase();
    if (seenUrls.has(duplicateKey)) {
      return { ok: false, error: "Remove duplicate profile links before saving." };
    }
    seenUrls.add(duplicateKey);
    links.push({ type, url: normalizedUrl });
  }

  return { ok: true, links };
}
