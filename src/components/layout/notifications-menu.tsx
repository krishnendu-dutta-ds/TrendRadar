"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, BellRing } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { toast } from "@/components/ui/sonner";
import type { Notification } from "@/lib/types";
import { formatRelative } from "@/lib/utils";

export function NotificationsMenu({ notifications }: { notifications: Notification[] }) {
  const router = useRouter();
  const [items, setItems] = useState(notifications);
  const unread = items.filter((item) => !item.read).length;

  async function markAllRead() {
    if (unread === 0) return;
    setItems((current) => current.map((item) => ({ ...item, read: true })));
    try {
      const response = await fetch("/api/notifications", { method: "PATCH" });
      if (!response.ok) throw new Error("failed");
      router.refresh();
    } catch {
      toast.error("Could not mark notifications as read.");
      setItems(notifications);
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="relative" aria-label="Notifications">
          {unread > 0 ? <BellRing className="h-5 w-5" /> : <Bell className="h-5 w-5" />}
          {unread > 0 && (
            <span className="absolute right-1.5 top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-rose-500 px-1 text-[9px] font-semibold text-white">
              {unread > 9 ? "9+" : unread}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-[340px] p-0">
        <div className="flex items-center justify-between px-3 py-2.5">
          <DropdownMenuLabel className="p-0 text-xs font-semibold text-slate-900">
            Notifications
          </DropdownMenuLabel>
          <button
            type="button"
            onClick={markAllRead}
            className="text-[11px] font-medium text-brand-600 hover:underline disabled:text-slate-300"
            disabled={unread === 0}
          >
            Mark all read
          </button>
        </div>
        <DropdownMenuSeparator className="my-0" />
        <div className="max-h-80 overflow-y-auto">
          {items.length === 0 ? (
            <p className="px-3 py-8 text-center text-xs text-slate-500">
              No notifications yet. Alert matches and system updates appear here.
            </p>
          ) : (
            items.slice(0, 8).map((item) => (
              <div
                key={item.id}
                className="border-b border-border/60 px-3 py-2.5 last:border-0 hover:bg-slate-50"
              >
                <div className="flex items-start gap-2">
                  <span
                    className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${
                      item.read ? "bg-slate-200" : "bg-brand-500"
                    }`}
                  />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium text-slate-900">{item.title}</p>
                    <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-slate-500">
                      {item.body}
                    </p>
                    <div className="mt-1 flex items-center gap-2">
                      <span className="text-[10px] text-slate-400">{formatRelative(item.createdAt)}</span>
                      {item.href && (
                        <Link href={item.href} className="text-[10px] font-medium text-brand-600 hover:underline">
                          View
                        </Link>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
        <DropdownMenuSeparator className="my-0" />
        <div className="p-2">
          <Button asChild variant="ghost" size="sm" className="w-full text-xs">
            <Link href="/alerts">Manage alerts</Link>
          </Button>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
