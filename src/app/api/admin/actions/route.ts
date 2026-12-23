import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentSessionProfile } from "@/lib/auth/session";
import {
  adminDecideModeration,
  adminReviewAppeal,
  adminUpdateLaptopStatus,
  adminUpdateUserStatus,
} from "@/lib/data/platform";
import { isServerSupabaseConfigured } from "@/lib/env.server";
import { readDemoDb, writeDemoDb } from "@/lib/demo/store";
import { createSupabaseAdminClient, createSupabaseServerClient } from "@/lib/supabase/server";

const adminActionSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("verify_user"),
    userId: z.string().min(1),
    isVerified: z.boolean(),
  }),
  z.object({
    type: z.literal("restrict_user"),
    userId: z.string().min(1),
    restrictionStatus: z.enum([
      "active",
      "warned",
      "temporarily_restricted",
      "suspended",
      "permanently_blocked",
    ]),
    reason: z.string().max(400).optional(),
  }),
  z.object({
    type: z.literal("laptop_status"),
    laptopId: z.string().min(1),
    status: z.enum([
      "pending_review",
      "available",
      "reserved",
      "borrowed",
      "donated",
      "rejected",
      "removed",
    ]),
    moderationStatus: z.enum(["pending", "approved", "flagged"]).optional(),
  }),
  z.object({
    type: z.literal("moderation_decision"),
    logId: z.string().min(1),
    decision: z.enum(["confirmed", "overturned"]),
  }),
  z.object({
    type: z.literal("appeal_decision"),
    appealId: z.string().min(1),
    status: z.enum(["approved", "rejected"]),
    adminNote: z.string().min(3).max(500),
  }),
  z.object({
    type: z.literal("report_status"),
    reportId: z.string().min(1),
    status: z.enum(["open", "investigating", "resolved", "dismissed"]),
    adminNote: z.string().max(500).optional(),
  }),
]);

export async function POST(request: Request) {
  const { profile } = await getCurrentSessionProfile();
  if (!profile) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (profile.role !== "admin") {
    return NextResponse.json({ error: "Forbidden: Admin only" }, { status: 403 });
  }

  try {
    const body = await request.json();
    const parsed = adminActionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid admin action." },
        { status: 400 }
      );
    }

    const action = parsed.data;
    if (action.type === "verify_user") {
      const updated = await adminUpdateUserStatus({
        adminUser: profile,
        targetUserId: action.userId,
        isVerified: action.isVerified,
      });
      return NextResponse.json({ updated });
    }

    if (action.type === "restrict_user") {
      const updated = await adminUpdateUserStatus({
        adminUser: profile,
        targetUserId: action.userId,
        restrictionStatus: action.restrictionStatus,
        reason: action.reason,
      });
      return NextResponse.json({ updated });
    }

    if (action.type === "laptop_status") {
      const updated = await adminUpdateLaptopStatus({
        adminUser: profile,
        laptopId: action.laptopId,
        status: action.status,
        moderationStatus: action.moderationStatus,
      });
      return NextResponse.json({ updated });
    }

    if (action.type === "moderation_decision") {
      const updated = await adminDecideModeration({
        adminUser: profile,
        logId: action.logId,
        decision: action.decision,
      });
      return NextResponse.json({ updated });
    }

    if (action.type === "appeal_decision") {
      const updated = await adminReviewAppeal({
        adminUser: profile,
        appealId: action.appealId,
        status: action.status,
        adminNote: action.adminNote,
      });
      return NextResponse.json({ updated });
    }

    if (action.type === "report_status") {
      if (!isServerSupabaseConfigured()) {
        const db = readDemoDb();
        const report = db.reports.find((r) => r.id === action.reportId);
        if (report) {
          report.status = action.status;
          report.admin_note = action.adminNote ?? null;
          writeDemoDb(db);
        }
        return NextResponse.json({ updated: report });
      }
      const admin =
        createSupabaseAdminClient() ?? (await createSupabaseServerClient());
      const { data } = admin
        ? await admin
            .from("reports")
            .update({ status: action.status, admin_note: action.adminNote ?? null })
            .eq("id", action.reportId)
            .select("*")
            .single()
        : { data: null };
      return NextResponse.json({ updated: data });
    }

    return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
}
