import { NextResponse } from "next/server";
import { loginSchema } from "@/lib/validation/schemas";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { isServerSupabaseConfigured } from "@/lib/env.server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Profile, UserRole } from "@/types/database";

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`auth-login:${ip}`, 200, 5 * 60 * 1000);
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

    // Per IP+email brute-force throttle (prevents credential stuffing without blocking shared campus Wi-Fi)
    const emailRl = checkRateLimit(`auth-login-email:${ip}:${email}`, 15, 5 * 60 * 1000);
    if (!emailRl.allowed) {
      return NextResponse.json(
        { error: "Too many attempts for this account. Please wait a few minutes and try again." },
        { status: 429, headers: { "Retry-After": String(emailRl.retryAfterSeconds) } }
      );
    }

    if (!isServerSupabaseConfigured()) {
      return NextResponse.json(
        {
          error:
            "Authentication requires Supabase environment variables (NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY).",
        },
        { status: 503 }
      );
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

    if (profile.role === "student" && !profile.is_verified) {
      await supabase.auth.signOut();
      return NextResponse.json(
        {
          error:
            "Your student account is pending admin approval. Please wait until an administrator approves your account before signing in.",
        },
        { status: 403 }
      );
    }

    if (profile.role !== "admin" && profile.restriction_status === "permanently_blocked") {
      await supabase.auth.signOut();
      return NextResponse.json(
        {
          error:
            profile.restriction_reason ||
            "Your account has been blocked from using donated laptops due to prohibited (18+ or safety policy) activity.",
        },
        { status: 403 }
      );
    }

    return NextResponse.json({ profile: profile as Profile, demoMode: false });
  } catch {
    return NextResponse.json({ error: "Invalid login payload." }, { status: 400 });
  }
}
