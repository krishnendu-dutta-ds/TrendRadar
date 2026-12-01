"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { PanelLeftClose, PanelLeft, Radar } from "lucide-react";

import { NavList } from "@/components/layout/nav-list";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

interface SidebarProps {
  plan: "free" | "pro";
  aiUsed: number;
  aiLimit: number;
  localModel: boolean;
  email: string | null;
}

export function Sidebar({ plan, aiUsed, aiLimit, localModel, email }: SidebarProps) {
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    try {
      setCollapsed(window.localStorage.getItem("tr_sidebar_collapsed") === "1");
    } catch {
      // localStorage may be unavailable in private modes.
    }
  }, []);

  function toggle() {
    setCollapsed((value) => {
      const next = !value;
      try {
        window.localStorage.setItem("tr_sidebar_collapsed", next ? "1" : "0");
      } catch {
        // ignore
      }
      return next;
    });
  }

  const percent = aiLimit > 0 ? Math.min(100, Math.round((aiUsed / aiLimit) * 100)) : 0;

  return (
    <aside
      className={cn(
        "sticky top-0 hidden h-screen shrink-0 flex-col border-r border-border/70 bg-white transition-[width] duration-200 lg:flex",
        collapsed ? "w-[76px]" : "w-[264px]",
      )}
    >
      <div className={cn("flex h-16 items-center gap-2.5 px-4", collapsed && "justify-center px-2")}>
        <Link href="/dashboard" className="flex items-center gap-2.5" aria-label="TrendRadar home">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-brand-500 to-violet-500 text-white shadow-sm">
            <Radar className="h-5 w-5" />
          </span>
          {!collapsed && (
            <span className="flex flex-col leading-none">
              <span className="text-[15px] font-semibold tracking-tight text-slate-900">TrendRadar</span>
              <span className="mt-1 text-[10px] font-medium uppercase tracking-widest text-slate-400">
                Search intelligence
              </span>
            </span>
          )}
        </Link>
      </div>

      <div className="flex-1 overflow-y-auto px-2.5 pb-4 no-scrollbar">
        <NavList collapsed={collapsed} />
      </div>

      <div className="space-y-3 border-t border-border/70 p-3">
        {!collapsed ? (
          <div className="rounded-xl border border-border/80 bg-slate-50/80 p-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                {plan === "pro" ? "Pro plan" : "Free plan"}
              </span>
              <Link href="/settings#billing" className="text-[11px] font-medium text-brand-600 hover:underline">
                Details
              </Link>
            </div>
            <p className="mt-1.5 text-[11px] text-slate-500">
              {localModel
                ? `YouTube Gemini requests: ${aiUsed}/${aiLimit} · local Qwen review`
                : `Hosted AI requests today: ${aiUsed}/${aiLimit}`}
            </p>
            <Progress value={percent} className="mt-2 h-1.5" />
            {email && <p className="mt-2 truncate text-[10px] text-slate-400">{email}</p>}
          </div>
        ) : (
          <div
            className="flex justify-center pb-1"
            title={localModel ? `YouTube Gemini requests: ${aiUsed}/${aiLimit}; local Qwen review` : `AI requests today: ${aiUsed}/${aiLimit}`}
          >
            <span className="text-[10px] font-semibold text-slate-400">
              {localModel ? `YT ${aiUsed}/${aiLimit}` : `${aiUsed}/${aiLimit}`}
            </span>
          </div>
        )}
        <Button
          variant="ghost"
          size="sm"
          onClick={toggle}
          className={cn("w-full justify-start gap-2 text-slate-500", collapsed && "justify-center")}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {collapsed ? <PanelLeft className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
          {!collapsed && <span className="text-xs">Collapse</span>}
        </Button>
      </div>
    </aside>
  );
}
