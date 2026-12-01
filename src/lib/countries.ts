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

/** Countries the scheduled collector queries by default. */
export function collectionGeos(): string[] {
  const raw = process.env.TRENDRADAR_COLLECT_GEOS;
  const configured = raw
    ? raw
        .split(",")
        .map((item) => item.trim().toUpperCase())
        .filter(Boolean)
    : [DEFAULT_GEO, "US", "GB", "AE"];
  const supported = Array.from(new Set(configured.filter((geo) => isSupportedGeo(geo))));
  return supported.length > 0 ? supported : [DEFAULT_GEO, "US", "GB", "AE"];
}
