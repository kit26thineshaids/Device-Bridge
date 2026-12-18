"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Bell, CheckCheck } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { formatDateTime } from "@/lib/utils";
import type { NotificationItem } from "@/types/database";

export function NotificationBell({
  userId,
  isDemoMode,
}: {
  userId?: string;
  isDemoMode: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const loadNotifications = useCallback(async () => {
    if (!userId) return;
    try {
      const res = await fetch("/api/notifications", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as {
        notifications: NotificationItem[];
        unreadCount: number;
      };
      setItems(data.notifications ?? []);
      setUnreadCount(data.unreadCount ?? 0);
    } catch {
      // Silent retry
    }
  }, [userId]);

  useEffect(() => {
    if (!userId) return;
    void loadNotifications();

    if (!isDemoMode) {
      const supabase = createSupabaseBrowserClient();
      if (supabase) {
        const channel = supabase
          .channel(`notifications:${userId}`)
          .on(
            "postgres_changes",
            {
              event: "INSERT",
              schema: "public",
              table: "notifications",
              filter: `user_id=eq.${userId}`,
            },
            () => {
              void loadNotifications();
            }
          )
          .subscribe();

        return () => {
          void supabase.removeChannel(channel);
        };
      }
    }

    const interval = setInterval(() => {
      void loadNotifications();
    }, 15000);
    return () => clearInterval(interval);
  }, [userId, isDemoMode, loadNotifications]);

  if (!userId) return null;

  const markRead = async (id?: string) => {
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(id ? { id } : { markAll: true }),
    });
    await loadNotifications();
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label="Open notifications"
        className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-surface text-foreground transition-colors hover:bg-surface-elevated dark:border-slate-700"
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-accent-600 px-1 text-[10px] font-bold text-white">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 rounded-2xl border border-slate-200 bg-surface p-3 shadow-2xl sm:w-96 dark:border-slate-800">
          <div className="mb-2 flex items-center justify-between border-b border-slate-200 pb-2 dark:border-slate-800">
            <span className="text-sm font-semibold text-foreground">
              Notifications ({unreadCount} unread)
            </span>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => void markRead()}
                className="inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:underline dark:text-brand-400"
              >
                <CheckCheck className="h-3.5 w-3.5" /> Mark all read
              </button>
            )}
          </div>
          <div className="max-h-80 space-y-2 overflow-y-auto">
            {items.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted">
                No notifications yet.
              </p>
            ) : (
              items.slice(0, 12).map((n) => (
                <div
                  key={n.id}
                  onClick={() => {
                    if (!n.is_read) void markRead(n.id);
                    setOpen(false);
                  }}
                  className={`cursor-pointer rounded-xl border p-2.5 text-xs transition-colors ${
                    n.is_read
                      ? "border-transparent bg-transparent hover:bg-surface-elevated"
                      : "border-brand-200 bg-brand-50/70 dark:border-brand-900 dark:bg-brand-950/40"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-semibold text-foreground">{n.title}</p>
                    {!n.is_read && (
                      <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-brand-600" />
                    )}
                  </div>
                  <p className="mt-1 text-muted">{n.message}</p>
                  <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-400">
                    <span>{formatDateTime(n.created_at)}</span>
                    {n.link && (
                      <Link
                        href={n.link}
                        className="font-medium text-brand-600 hover:underline dark:text-brand-400"
                      >
                        View
                      </Link>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
