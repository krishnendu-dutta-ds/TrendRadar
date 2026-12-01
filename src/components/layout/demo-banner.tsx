import Link from "next/link";
import { Database, Info } from "lucide-react";

import { localStorePath } from "@/lib/store/local";

export function DemoBanner() {
  return (
    <div className="border-b border-amber-200/70 bg-amber-50/70">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2 text-[11px] text-amber-900 sm:px-6 lg:px-8">
        <span className="inline-flex items-center gap-1.5 font-semibold">
          <Info className="h-3.5 w-3.5" />
          Demo mode
        </span>
        <span className="text-amber-800">
          Data is stored in a local file, not Firestore. AI uses a local Hugging Face model by default; Firebase
          credentials are needed for real sign-in.
        </span>
        <span className="inline-flex items-center gap-1 text-amber-700/80" title={localStorePath()}>
          <Database className="h-3 w-3" />
          .data/trendradar.json
        </span>
        <Link href="/settings" className="ml-auto font-medium underline underline-offset-2">
          Setup status
        </Link>
      </div>
    </div>
  );
}
