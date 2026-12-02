"use client";

import { useEffect, useState } from "react";

function isLikelyEnglish(keyword: string): boolean {
  // ASCII-only keywords (Latin script) are treated as English; only keywords
  // written in a non-Latin script (Devanagari, Arabic, CJK, Cyrillic, …) are
  // routed to the translation flow.
  return /^[\x20-\x7E]*$/.test(keyword);
}

/**
 * Shows the English version of a keyword that the source feeds collected in
 * another language, in parentheses beside the original title.
 */
export function EnglishQuery({
  trendId,
  keyword,
  initial,
}: {
  trendId: string;
  keyword: string;
  initial: string | null;
}) {
  const [english, setEnglish] = useState<string | null>(initial);

  useEffect(() => {
    if (initial) return;
    if (isLikelyEnglish(keyword)) return;
    let cancelled = false;

    fetch("/api/translate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ trendId }),
    })
      .then((response) => (response.ok ? response.json() : null))
      .then((payload) => {
        if (!cancelled && typeof payload?.english === "string" && payload.english.trim()) {
          setEnglish(payload.english.trim());
        }
      })
      .catch(() => {
        // Leave the title untranslated when the translation cannot be fetched.
      });

    return () => {
      cancelled = true;
    };
  }, [trendId, keyword, initial]);

  if (!english || english.trim().toLowerCase() === keyword.trim().toLowerCase()) return null;

  return (
    <span className="ml-1.5 align-middle font-normal normal-case text-slate-500">({english.trim()})</span>
  );
}
