"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Search, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export function SearchField({
  defaultValue = "",
  placeholder = "Search keywords…",
  className,
}: {
  defaultValue?: string;
  placeholder?: string;
  className?: string;
}) {
  const router = useRouter();
  const [value, setValue] = useState(defaultValue);
  const [busy, setBusy] = useState(false);

  function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    const params = new URLSearchParams(window.location.search);
    if (value.trim()) params.set("search", value.trim());
    else params.delete("search");
    router.push(`${window.location.pathname}?${params.toString()}`);
    setTimeout(() => setBusy(false), 400);
  }

  return (
    <form onSubmit={submit} className={cn("relative flex items-center", className)} role="search">
      <Search className="pointer-events-none absolute left-3 h-4 w-4 text-slate-400" />
      <Input
        value={value}
        onChange={(event) => setValue(event.target.value)}
        placeholder={placeholder}
        className="h-9 bg-white pl-9 pr-16"
        aria-label={placeholder}
      />
      {value && (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => {
            setValue("");
            const params = new URLSearchParams(window.location.search);
            params.delete("search");
            router.push(`${window.location.pathname}?${params.toString()}`);
          }}
          className="absolute right-12 rounded p-1 text-slate-400 hover:text-slate-600"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
      <Button type="submit" size="sm" variant="ghost" className="absolute right-1 h-7 px-2 text-xs" disabled={busy}>
        {busy ? "…" : "Go"}
      </Button>
    </form>
  );
}
