import { NextResponse } from "next/server";
import { clearDemoSessionCookie } from "@/lib/auth/session";
import { isServerSupabaseConfigured } from "@/lib/env.server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function POST() {
  if (isServerSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    await supabase?.auth.signOut();
  }
  await clearDemoSessionCookie();
  return NextResponse.json({ ok: true });
}
