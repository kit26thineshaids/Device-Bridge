import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { getCurrentSessionProfile, isUserRestricted } from "@/lib/auth/session";
import { listHandoverMessages } from "@/lib/data/platform";
import { handoverMessageSchema } from "@/lib/validation/schemas";
import { isServerSupabaseConfigured } from "@/lib/env.server";
import { readDemoDb, writeDemoDb } from "@/lib/demo/store";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const { profile } = await getCurrentSessionProfile();
  if (!profile) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { searchParams } = new URL(request.url);
  const requestId = searchParams.get("requestId");
  if (!requestId) {
    return NextResponse.json({ error: "requestId is required" }, { status: 400 });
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

  try {
    const body = await request.json();
    const parsed = handoverMessageSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid encrypted message." },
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
