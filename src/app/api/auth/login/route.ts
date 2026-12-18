import { NextResponse } from "next/server";
import { loginSchema } from "@/lib/validation/schemas";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { isServerSupabaseConfigured } from "@/lib/env.server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { readDemoDb, verifyPassword } from "@/lib/demo/store";
import { setDemoSessionCookie } from "@/lib/auth/session";
import type { Profile, UserRole } from "@/types/database";

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`auth-login:${ip}`, 15, 5 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many login attempts. Please wait a few minutes." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  try {
    const body = await request.json();
    const expectedRole = body?.expectedRole as UserRole | undefined;
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid credentials." },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase();
    const password = parsed.data.password;

    if (!isServerSupabaseConfigured()) {
      const db = readDemoDb();
      const authUser = db.users.find((u) => u.email.toLowerCase() === email);
      if (!authUser || !verifyPassword(password, authUser.passwordHash)) {
        return NextResponse.json(
          { error: "Invalid email or password." },
          { status: 401 }
        );
      }

      const profile = db.profiles.find((p) => p.id === authUser.id);
      if (!profile) {
        return NextResponse.json({ error: "Profile not found." }, { status: 404 });
      }

      if (expectedRole && expectedRole === "admin" && profile.role !== "admin") {
        return NextResponse.json(
          { error: "Access denied: this portal is restricted to Administrators." },
          { status: 403 }
        );
      }

      await setDemoSessionCookie(profile.id, profile.role);
      return NextResponse.json({ profile, demoMode: true });
    }

    const supabase = await createSupabaseServerClient();
    if (!supabase) {
      return NextResponse.json({ error: "Auth service unavailable." }, { status: 500 });
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error || !data.user) {
      return NextResponse.json(
        { error: error?.message ?? "Invalid email or password." },
        { status: 401 }
      );
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", data.user.id)
      .single();

    if (!profile) {
      return NextResponse.json({ error: "Profile missing." }, { status: 404 });
    }

    if (expectedRole === "admin" && profile.role !== "admin") {
      await supabase.auth.signOut();
      return NextResponse.json(
        { error: "Access denied: Administrator privileges required." },
        { status: 403 }
      );
    }

    return NextResponse.json({ profile: profile as Profile, demoMode: false });
  } catch {
    return NextResponse.json({ error: "Invalid login payload." }, { status: 400 });
  }
}
