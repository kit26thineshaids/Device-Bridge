import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { getCurrentSessionProfile, isUserRestricted } from "@/lib/auth/session";
import { listHandoverMessages } from "@/lib/data/platform";
import { handoverMessageSchema } from "@/lib/validation/schemas";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { isServerSupabaseConfigured } from "@/lib/env.server";
import { readDemoDb, writeDemoDb } from "@/lib/demo/store";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const SAFE_ID_REGEX = /^[a-zA-Z0-9_-]{1,100}$/;

export async function GET(request: Request) {
  const { profile } = await getCurrentSessionProfile();
  if (!profile) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { searchParams } = new URL(request.url);
  const requestId = searchParams.get("requestId");
  if (!requestId || !SAFE_ID_REGEX.test(requestId)) {
    return NextResponse.json({ error: "A valid requestId is required" }, { status: 400 });
  }

  const messages = await listHandoverMessages(requestId, profile.id);
  return NextResponse.json({ messages });
}

export async function POST(request: Request) {
  const { profile } = await getCurrentSessionProfile();
  if (!profile) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (isUserRestricted(profile)) {
    return NextResponse.json({ error: "Account restricted." }, { status: 403 });
  }

  const rl = checkRateLimit(`handover-msg:${profile.id}`, 30, 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Sending messages too fast. Please wait a moment." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  try {
    const body = await request.json();
    const parsed = handoverMessageSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid encrypted message." },
        { status: 400 }
      );
    }

    if (parsed.data.recipient_id === profile.id) {
      return NextResponse.json(
        { error: "Cannot send an encrypted handover message to yourself." },
        { status: 400 }
      );
    }

    if (!isServerSupabaseConfigured()) {
      const db = readDemoDb();
      const req = db.borrow_requests.find((r) => r.id === parsed.data.request_id);
      if (
        !req ||
        (req.student_id !== profile.id && req.owner_id !== profile.id) ||
        !["approved", "handed_over", "return_pending", "overdue"].includes(req.status)
      ) {
        return NextResponse.json(
          { error: "Handover chat is only open to participants of an approved request." },
          { status: 403 }
        );
      }

      const msg = {
        id: crypto.randomUUID(),
        request_id: parsed.data.request_id,
        sender_id: profile.id,
        recipient_id: parsed.data.recipient_id,
        ciphertext: parsed.data.ciphertext,
        iv: parsed.data.iv,
        sender_public_key: parsed.data.sender_public_key,
        is_e2ee: parsed.data.is_e2ee,
        created_at: new Date().toISOString(),
      };
      db.handover_messages.push(msg);
      writeDemoDb(db);
      return NextResponse.json({ message: msg }, { status: 201 });
    }

    const supabase = await createSupabaseServerClient();
    if (!supabase) return NextResponse.json({ error: "Supabase unavailable" }, { status: 500 });

    // Defense-in-depth: confirm caller & recipient are the two participants on an approved request
    const { data: reqRow, error: reqErr } = await supabase
      .from("borrow_requests")
      .select("id, student_id, owner_id, status")
      .eq("id", parsed.data.request_id)
      .single();

    if (
      reqErr ||
      !reqRow ||
      !["approved", "handed_over", "return_pending", "overdue"].includes(reqRow.status)
    ) {
      return NextResponse.json(
        { error: "Handover chat is only open to approved requests." },
        { status: 403 }
      );
    }

    const isStudent = reqRow.student_id === profile.id && reqRow.owner_id === parsed.data.recipient_id;
    const isOwner = reqRow.owner_id === profile.id && reqRow.student_id === parsed.data.recipient_id;
    if (!isStudent && !isOwner) {
      return NextResponse.json(
        { error: "You are not authorized to message in this handover channel." },
        { status: 403 }
      );
    }

    const { data, error } = await supabase
      .from("handover_messages")
      .insert({
        request_id: parsed.data.request_id,
        sender_id: profile.id,
        recipient_id: parsed.data.recipient_id,
        ciphertext: parsed.data.ciphertext,
        iv: parsed.data.iv,
        sender_public_key: parsed.data.sender_public_key,
        is_e2ee: parsed.data.is_e2ee,
      })
      .select("*")
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ message: data }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
}
