"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { COUNTRIES, WORLDWIDE_GEO } from "@/lib/countries";
import { cn } from "@/lib/utils";

export function CountrySelect({
  value,
  className,
  param = "geo",
  includeWorldwide = false,
}: {
  value: string;
  className?: string;
  param?: string;
  /** Adds the combined worldwide view, for pages that aggregate country feeds. */
  includeWorldwide?: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  function onChange(next: string) {
    const params = new URLSearchParams(searchParams.toString());
    params.set(param, next);
    router.push(`${pathname}?${params.toString()}`);
  }

  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className={cn("w-[190px] bg-white", className)} aria-label="Select country">
        <SelectValue placeholder="Country" />
      </SelectTrigger>
      <SelectContent>
        {includeWorldwide && (
          <SelectItem value={WORLDWIDE_GEO}>
            <span className="mr-1.5">🌍</span>
            Worldwide (all feeds)
          </SelectItem>
        )}
        {COUNTRIES.map((country) => (
          <SelectItem key={country.geo} value={country.geo}>
            <span className="mr-1.5">{country.flag}</span>
            {country.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
