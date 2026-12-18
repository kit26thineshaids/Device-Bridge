import { NextResponse } from "next/server";
import { getCurrentSessionProfile } from "@/lib/auth/session";
import { listUserNotifications } from "@/lib/data/platform";
import { isServerSupabaseConfigured } from "@/lib/env.server";
import { readDemoDb, writeDemoDb } from "@/lib/demo/store";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET() {
  const { profile } = await getCurrentSessionProfile();
  if (!profile) {
    return NextResponse.json({ notifications: [], unreadCount: 0 });
  }
  const notifications = await listUserNotifications(profile.id);
  const unreadCount = notifications.filter((n) => !n.is_read).length;
  return NextResponse.json({ notifications, unreadCount });
}

export async function PATCH(request: Request) {
  const { profile } = await getCurrentSessionProfile();
  if (!profile) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as { id?: string; markAll?: boolean };

    if (!isServerSupabaseConfigured()) {
      const db = readDemoDb();
      db.notifications.forEach((n) => {
        if (n.user_id !== profile.id) return;
        if (body.markAll || (body.id && n.id === body.id)) {
          n.is_read = true;
        }
      });
      writeDemoDb(db);
      return NextResponse.json({ ok: true });
    }

    const supabase = await createSupabaseServerClient();
    if (!supabase) return NextResponse.json({ error: "Supabase unavailable" }, { status: 500 });

    if (body.markAll) {
      await supabase
        .from("notifications")
        .update({ is_read: true })
        .eq("user_id", profile.id)
        .eq("is_read", false);
    } else if (body.id) {
      await supabase
        .from("notifications")
        .update({ is_read: true })
        .eq("id", body.id)
        .eq("user_id", profile.id);
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
}
