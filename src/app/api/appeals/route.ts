import { NextResponse } from "next/server";
import { getCurrentSessionProfile } from "@/lib/auth/session";
import { submitAppeal } from "@/lib/data/platform";
import { appealSchema } from "@/lib/validation/schemas";
import { isServerSupabaseConfigured } from "@/lib/env.server";
import { readDemoDb } from "@/lib/demo/store";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";

export async function GET() {
  const { profile } = await getCurrentSessionProfile();
  if (!profile) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!isServerSupabaseConfigured()) {
    const db = readDemoDb();
    const appeals = db.appeals.filter((a) => a.user_id === profile.id);
    const restrictions = db.restrictions.filter((r) => r.user_id === profile.id);
    return NextResponse.json({ appeals, restrictions });
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return NextResponse.json({ appeals: [], restrictions: [] });

  const [appealsRes, restrictionsRes] = await Promise.all([
    supabase
      .from("appeals")
      .select("*")
      .eq("user_id", profile.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("restrictions")
      .select("*")
      .eq("user_id", profile.id)
      .order("created_at", { ascending: false }),
  ]);

  return NextResponse.json({
    appeals: appealsRes.data ?? [],
    restrictions: restrictionsRes.data ?? [],
  });
}

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`appeals:${ip}`, 10, 15 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Rate limit exceeded." }, { status: 429 });
  }

  const { profile } = await getCurrentSessionProfile();
  if (!profile) {
    return NextResponse.json({ error: "Sign in to submit an appeal." }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = appealSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid appeal payload." },
        { status: 400 }
      );
    }

    const result = await submitAppeal({
      user: profile,
      reason: parsed.data.reason,
      evidence: parsed.data.evidence,
      restrictionId: parsed.data.restriction_id,
    });

    if (result.error) {
      return NextResponse.json({ error: result.error }, { status: 422 });
    }

    return NextResponse.json({ appeal: result.appeal }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
}
