import Link from "next/link";
import { Search } from "lucide-react";

import { MobileNav } from "@/components/layout/mobile-nav";
import { NotificationsMenu } from "@/components/layout/notifications-menu";
import { UserMenu } from "@/components/layout/user-menu";
import { Input } from "@/components/ui/input";
import type { AppUser, Notification } from "@/lib/types";

export function Topbar({
  user,
  notifications,
}: {
  user: AppUser;
  notifications: Notification[];
}) {
  return (
    <header className="sticky top-0 z-30 border-b border-border/70 bg-white/85 backdrop-blur supports-[backdrop-filter]:bg-white/70">
      <div className="flex h-16 items-center gap-3 px-4 sm:px-6 lg:px-8">
        <MobileNav />

        <Link href="/dashboard" className="flex items-center gap-2 lg:hidden">
          <span className="text-sm font-semibold tracking-tight">TrendRadar</span>
        </Link>

        <form action="/explore" className="ml-auto hidden max-w-md flex-1 items-center md:flex lg:ml-0">
          <div className="relative w-full">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              type="search"
              name="search"
              placeholder="Search keywords, topics or headlines…"
              className="h-9 bg-slate-50 pl-9 shadow-none focus-visible:bg-white"
              aria-label="Search keywords"
            />
          </div>
        </form>

        <div className="ml-auto flex items-center gap-1.5">
          {user.demo && (
            <span className="hidden rounded-full bg-amber-50 px-2.5 py-1 text-[10px] font-medium text-amber-800 ring-1 ring-inset ring-amber-200 sm:inline-flex">
              Demo mode
            </span>
          )}
          <Link
            href="/explore"
            className="grid h-9 w-9 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 md:hidden"
            aria-label="Search keywords"
          >
            <Search className="h-5 w-5" />
          </Link>
          <NotificationsMenu notifications={notifications} />
          <UserMenu user={user} />
        </div>
      </div>
    </header>
  );
}
