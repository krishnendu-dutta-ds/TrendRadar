export interface CountryOption {
  /** Google Trends geo code (ISO 3166-1 alpha-2). */
  geo: string;
  name: string;
  flag: string;
  region: string;
}

/**
 * Country codes with a Google Trends "Trending Now" RSS feed and useful
 * audience size for the target market. Worldwide is a UI/context option, not
 * a feed geo, so it must not be added to this list.
 */
export const COUNTRIES: CountryOption[] = [
  { geo: "IN", name: "India", flag: "🇮🇳", region: "Asia" },
  { geo: "US", name: "United States", flag: "🇺🇸", region: "North America" },
  { geo: "GB", name: "United Kingdom", flag: "🇬🇧", region: "Europe" },
  { geo: "AE", name: "United Arab Emirates", flag: "🇦🇪", region: "Middle East" },
  { geo: "CA", name: "Canada", flag: "🇨🇦", region: "North America" },
  { geo: "AU", name: "Australia", flag: "🇦🇺", region: "Oceania" },
  { geo: "SG", name: "Singapore", flag: "🇸🇬", region: "Asia" },
  { geo: "PK", name: "Pakistan", flag: "🇵🇰", region: "Asia" },
  { geo: "BD", name: "Bangladesh", flag: "🇧🇩", region: "Asia" },
  { geo: "LK", name: "Sri Lanka", flag: "🇱🇰", region: "Asia" },
  { geo: "NP", name: "Nepal", flag: "🇳🇵", region: "Asia" },
  { geo: "ID", name: "Indonesia", flag: "🇮🇩", region: "Asia" },
  { geo: "PH", name: "Philippines", flag: "🇵🇭", region: "Asia" },
  { geo: "MY", name: "Malaysia", flag: "🇲🇾", region: "Asia" },
  { geo: "JP", name: "Japan", flag: "🇯🇵", region: "Asia" },
  { geo: "KR", name: "South Korea", flag: "🇰🇷", region: "Asia" },
  { geo: "SA", name: "Saudi Arabia", flag: "🇸🇦", region: "Middle East" },
  { geo: "QA", name: "Qatar", flag: "🇶🇦", region: "Middle East" },
  { geo: "ZA", name: "South Africa", flag: "🇿🇦", region: "Africa" },
  { geo: "NG", name: "Nigeria", flag: "🇳🇬", region: "Africa" },
  { geo: "KE", name: "Kenya", flag: "🇰🇪", region: "Africa" },
  { geo: "DE", name: "Germany", flag: "🇩🇪", region: "Europe" },
  { geo: "FR", name: "France", flag: "🇫🇷", region: "Europe" },
  { geo: "NL", name: "Netherlands", flag: "🇳🇱", region: "Europe" },
  { geo: "ES", name: "Spain", flag: "🇪🇸", region: "Europe" },
  { geo: "IT", name: "Italy", flag: "🇮🇹", region: "Europe" },
  { geo: "BR", name: "Brazil", flag: "🇧🇷", region: "South America" },
  { geo: "MX", name: "Mexico", flag: "🇲🇽", region: "North America" },
  { geo: "NZ", name: "New Zealand", flag: "🇳🇿", region: "Oceania" },
  { geo: "IE", name: "Ireland", flag: "🇮🇪", region: "Europe" },
  { geo: "TR", name: "Türkiye", flag: "🇹🇷", region: "Middle East" },
];

export const DEFAULT_GEO = "IN";
export const WORLDWIDE_GEO = "WORLDWIDE";

const byGeo = new Map(COUNTRIES.map((country) => [country.geo, country]));

export function getCountry(geo: string): CountryOption {
  if (geo.toUpperCase() === "WW" || geo.toUpperCase() === WORLDWIDE_GEO) {
    return { geo: WORLDWIDE_GEO, name: "Worldwide", flag: "🌍", region: "Global" };
  }
  return (
    byGeo.get(geo.toUpperCase()) ?? {
      geo: geo.toUpperCase(),
      name: geo.toUpperCase(),
      flag: "🏳️",
      region: "Other",
    }
  );
}

export function countryName(geo: string): string {
  return getCountry(geo).name;
}

export function countryFlag(geo: string): string {
  return getCountry(geo).flag;
}

export function isSupportedGeo(geo: string | null | undefined): boolean {
  if (!geo) return false;
  return byGeo.has(geo.toUpperCase());
}

/** True when the value asks for the combined worldwide view. */
export function isGlobalGeo(geo: string | null | undefined): boolean {
  if (!geo) return false;
  const value = geo.toUpperCase();
  return value === "WW" || value === WORLDWIDE_GEO;
}

/** A selectable view: a Google Trends country feed or the worldwide aggregate. */
export function isGeoSelection(geo: string | null | undefined): boolean {
  return isGlobalGeo(geo) || isSupportedGeo(geo);
}

/** Every country with a supported feed, used for the worldwide collection. */
export const ALL_COLLECTION_GEOS = COUNTRIES.map((country) => country.geo);

/**
 * Countries the collector queries by default. Google Trends has no single
 * worldwide feed, so "worldwide" means every supported country feed; the
 * aggregate is what the Worldwide view ranks.
 */
export function collectionGeos(): string[] {
  const raw = process.env.TRENDRADAR_COLLECT_GEOS;
  if (!raw) return ALL_COLLECTION_GEOS;

  const configured = raw
    .split(",")
    .map((item) => item.trim().toUpperCase())
    .filter(Boolean);
  if (configured.some((geo) => isGlobalGeo(geo))) return ALL_COLLECTION_GEOS;

  const supported = Array.from(new Set(configured.filter((geo) => isSupportedGeo(geo))));
  return supported.length > 0 ? supported : ALL_COLLECTION_GEOS;
}

/** Resolves a page/API geo param to a selectable view, falling back to the saved preference. */
export function resolveGeo(requested: string | null | undefined, fallback: string | null | undefined): string {
  if (requested && isGeoSelection(requested)) {
    return isGlobalGeo(requested) ? WORLDWIDE_GEO : requested.toUpperCase();
  }
  const preferred = fallback ?? WORLDWIDE_GEO;
  if (isGlobalGeo(preferred)) return WORLDWIDE_GEO;
  return isSupportedGeo(preferred) ? preferred.toUpperCase() : DEFAULT_GEO;
}

/** Country-only pages cannot render the worldwide aggregate, so they use the default country. */
export function resolveCountryGeo(requested: string | null | undefined, fallback: string | null | undefined): string {
  if (requested && isSupportedGeo(requested)) return requested.toUpperCase();
  const preferred = fallback ?? DEFAULT_GEO;
  return isSupportedGeo(preferred) ? preferred.toUpperCase() : DEFAULT_GEO;
}
