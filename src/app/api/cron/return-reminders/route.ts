import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { getCurrentSessionProfile } from "@/lib/auth/session";
import { isServerSupabaseConfigured, serverEnv } from "@/lib/env.server";
import { createSupabaseAdminClient, createSupabaseServerClient } from "@/lib/supabase/server";
import { readDemoDb, writeDemoDb } from "@/lib/demo/store";

export async function POST(request: Request) {
  const authHeader = request.headers.get("authorization");
  const expectedSecret = serverEnv.cronSecret;
  const hasCronAuth =
    Boolean(expectedSecret) && authHeader === `Bearer ${expectedSecret}`;

  if (!hasCronAuth) {
    const { profile } = await getCurrentSessionProfile();
    if (!profile || profile.role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  if (!isServerSupabaseConfigured()) {
    const db = readDemoDb();
    const now = Date.now();
    let count = 0;

    for (const req of db.borrow_requests) {
      if (!req.due_at || !["handed_over", "overdue"].includes(req.status)) continue;
      const dueMs = new Date(req.due_at).getTime();
      const laptop = db.laptops.find((l) => l.id === req.laptop_id);
      const laptopName = laptop ? `${laptop.brand} ${laptop.model}` : "borrowed laptop";

      if (dueMs < now) {
        req.status = "overdue";
      }
      if (dueMs <= now + 2 * 86400000) {
        db.notifications.unshift({
          id: crypto.randomUUID(),
          user_id: req.student_id,
          title:
            req.status === "overdue"
              ? "Account Blocked: Overdue Laptop Return"
              : "Return Warning: 2 Days Remaining",
          message:
            req.status === "overdue"
              ? `Your borrowed ${laptopName} is overdue. Account blocked until returned to the donor.`
              : `WARNING: Your borrowed ${laptopName} is due within 2 days. Return it to avoid account blocking.`,
          type: req.status === "overdue" ? "restriction" : "return_reminder",
          is_read: false,
          link: req.status === "overdue" ? "/restrictions" : "/dashboard/student",
          created_at: new Date().toISOString(),
        });
        count += 1;
      }
    }
    writeDemoDb(db);
    return NextResponse.json({ remindersSent: count, mode: "demo" });
  }

  const dbClient =
    createSupabaseAdminClient() ?? (await createSupabaseServerClient());
  if (!dbClient) {
    return NextResponse.json({ error: "Supabase client unavailable" }, { status: 500 });
  }
  const { data, error } = await dbClient.rpc("process_return_reminders");
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ remindersSent: data ?? 0, mode: "supabase" });
}
