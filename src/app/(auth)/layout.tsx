import Link from "next/link";
import { Radar, Sparkles, TrendingUp } from "lucide-react";

import { APP_TAGLINE } from "@/lib/config";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      <div className="relative hidden flex-col justify-between overflow-hidden bg-slate-950 p-10 text-white lg:flex">
        <div className="absolute inset-0 subtle-grid opacity-[0.07]" />
        <div className="absolute -right-24 top-1/3 h-80 w-80 rounded-full bg-brand-500/25 blur-3xl" />
        <div className="absolute -left-16 bottom-0 h-64 w-64 rounded-full bg-violet-500/20 blur-3xl" />

        <Link href="/" className="relative flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-brand-400 to-violet-500">
            <Radar className="h-5 w-5" />
          </span>
          <span className="text-lg font-semibold tracking-tight">TrendRadar</span>
        </Link>

        <div className="relative max-w-md space-y-6">
          <h2 className="text-3xl font-semibold leading-tight tracking-tight text-balance">
            {APP_TAGLINE}
          </h2>
          <p className="text-sm leading-relaxed text-slate-300">
            Ranked Google trending searches, keyword momentum and AI content opportunities — collected
            every hour, organised by country and category.
          </p>
          <ul className="space-y-3 text-sm text-slate-200">
            <li className="flex items-start gap-2.5">
              <TrendingUp className="mt-0.5 h-4 w-4 text-emerald-400" />
              Track rising and accelerating keywords with real stored observations.
            </li>
            <li className="flex items-start gap-2.5">
              <Sparkles className="mt-0.5 h-4 w-4 text-violet-300" />
              Turn any trend into ten SEO-ready titles with the local model.
            </li>
          </ul>
        </div>

        <p className="relative text-[11px] text-slate-500">
          Trends data from the public Google Trends RSS feed. Traffic labels are the source&apos;s
          approximations, never exact search volumes.
        </p>
      </div>

      <div className="flex min-h-screen items-center justify-center bg-slate-50/60 px-4 py-10 sm:px-8">
        <div className="w-full max-w-md">
          <div className="mb-6 flex items-center gap-2.5 lg:hidden">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-brand-500 to-violet-500 text-white">
              <Radar className="h-5 w-5" />
            </span>
            <span className="text-base font-semibold tracking-tight">TrendRadar</span>
          </div>
          <div className="rounded-2xl border border-border bg-white p-6 shadow-soft sm:p-8">{children}</div>
        </div>
      </div>
    </div>
  );
}
