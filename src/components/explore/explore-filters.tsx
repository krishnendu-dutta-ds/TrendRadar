"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { FilterX } from "lucide-react";

import { CountrySelect } from "@/components/shared/country-select";
import { SearchField } from "@/components/shared/search-field";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CATEGORIES, GENERAL_CATEGORY } from "@/lib/categories";
import { STATUS_META } from "@/lib/trend-analysis";
import type { TrendStatus } from "@/lib/types";

const SORTS = [
  { value: "rank", label: "Source rank" },
  { value: "recent", label: "Recent activity" },
  { value: "growth", label: "Growth" },
  { value: "traffic", label: "Traffic estimate" },
];

const DAYS = [
  { value: "1", label: "Today" },
  { value: "7", label: "Last 7 days" },
  { value: "14", label: "Last 14 days" },
  { value: "30", label: "Last 30 days" },
];

const STATUSES: TrendStatus[] = [
  "emerging",
  "rising",
  "accelerating",
  "peaking",
  "declining",
  "stable",
  "insufficient_data",
];

export function ExploreFilters({
  geo,
  category,
  status,
  sort,
  days,
  search,
  customCategories,
}: {
  geo: string;
  category: string;
  status: string;
  sort: string;
  days: string;
  search: string;
  customCategories: { id: string; label: string }[];
}) {
  const router = useRouter();
  const params = useSearchParams();

  function setParam(key: string, value: string | null) {
    const next = new URLSearchParams(params.toString());
    if (value && value !== "all") next.set(key, value);
    else next.delete(key);
    router.push(`/explore?${next.toString()}`);
  }

  const hasFilters =
    Boolean(search) || (category && category !== "all") || (status && status !== "all") || sort !== "rank" || days !== "7";

  return (
    <div className="space-y-3">
      <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-6">
        <SearchField defaultValue={search} className="md:col-span-2" placeholder="Keyword or headline…" />
        <CountrySelect value={geo} />
        <Select value={category} onValueChange={(value) => setParam("category", value)}>
          <SelectTrigger aria-label="Filter by category">
            <SelectValue placeholder="Category" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All categories</SelectItem>
            {CATEGORIES.map((item) => (
              <SelectItem key={item.id} value={item.id}>
                {item.label}
              </SelectItem>
            ))}
            <SelectItem value={GENERAL_CATEGORY.id}>{GENERAL_CATEGORY.label}</SelectItem>
            {customCategories.map((item) => (
              <SelectItem key={item.id} value={item.id}>
                {item.label} (custom)
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={status} onValueChange={(value) => setParam("status", value)}>
          <SelectTrigger aria-label="Filter by trend status">
            <SelectValue placeholder="Trend status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Any trend status</SelectItem>
            <SelectItem value="hot">Rising or accelerating</SelectItem>
            {STATUSES.map((item) => (
              <SelectItem key={item} value={item}>
                {STATUS_META[item].label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={days} onValueChange={(value) => setParam("days", value)}>
          <SelectTrigger aria-label="Filter by date">
            <SelectValue placeholder="Date" />
          </SelectTrigger>
          <SelectContent>
            {DAYS.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={sort} onValueChange={(value) => setParam("sort", value)}>
          <SelectTrigger aria-label="Sort results">
            <SelectValue placeholder="Sort" />
          </SelectTrigger>
          <SelectContent>
            {SORTS.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {hasFilters && (
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            className="gap-1.5 text-xs text-slate-500"
            onClick={() => router.push(`/explore?geo=${geo}`)}
          >
            <FilterX className="h-3.5 w-3.5" />
            Reset filters
          </Button>
        </div>
      )}
    </div>
  );
}
