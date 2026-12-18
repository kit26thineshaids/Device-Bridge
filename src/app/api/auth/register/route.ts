import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { registerSchema } from "@/lib/validation/schemas";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { isServerSupabaseConfigured } from "@/lib/env.server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { hashPassword, readDemoDb, writeDemoDb } from "@/lib/demo/store";
import { setDemoSessionCookie } from "@/lib/auth/session";
import { sanitizeText } from "@/lib/utils";
import type { Profile } from "@/types/database";

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`auth-register:${ip}`, 10, 10 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many registration attempts. Please try again later." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  try {
    const body = await request.json();
    // Explicitly reject any attempt to self-assign admin before Zod runs
    if (body?.role === "admin") {
      return NextResponse.json(
        { error: "Admin accounts cannot be self-registered." },
        { status: 403 }
      );
    }

    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid registration data." },
        { status: 400 }
      );
    }

    const { fullName, email, password, role, institution, department, studentId } =
      parsed.data;
    const cleanEmail = email.toLowerCase();

    if (!isServerSupabaseConfigured()) {
      const db = readDemoDb();
      if (db.users.some((u) => u.email.toLowerCase() === cleanEmail)) {
        return NextResponse.json(
          { error: "An account with this email already exists." },
          { status: 409 }
        );
      }

      const id = crypto.randomUUID();
      const now = new Date().toISOString();
      db.users.push({
        id,
        email: cleanEmail,
        passwordHash: hashPassword(password),
        emailVerified: true, // Demo mode auto-verifies after simulated email notice
      });

      const profile: Profile = {
        id,
        email: cleanEmail,
        full_name: sanitizeText(fullName),
        role,
        department: department ? sanitizeText(department) : null,
        institution: sanitizeText(institution),
        student_id: studentId ? sanitizeText(studentId) : null,
        phone: null,
        bio: null,
        is_verified: false,
        restriction_status: "active",
        restriction_reason: null,
        restricted_until: null,
        warning_count: 0,
        e2ee_public_key: null,
        created_at: now,
        updated_at: now,
      };
      db.profiles.push(profile);
      db.notifications.unshift({
        id: crypto.randomUUID(),
        user_id: id,
        title: "Account Created (Demo Mode)",
        message: `Welcome ${profile.full_name}! Your ${role.replace("_", "/")} profile is ready.`,
        type: "handover",
        is_read: false,
        link: role === "student" ? "/dashboard/student" : "/dashboard/donor",
        created_at: now,
      });
      writeDemoDb(db);
      await setDemoSessionCookie(id, role);

      return NextResponse.json({
        user: profile,
        requiresEmailVerification: false,
        demoMode: true,
      });
    }

    const supabase = await createSupabaseServerClient();
    if (!supabase) {
      return NextResponse.json({ error: "Auth service unavailable." }, { status: 500 });
    }

    const { data, error } = await supabase.auth.signUp({
      email: cleanEmail,
      password,
      options: {
        emailRedirectTo: `${process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"}/auth/callback`,
        data: {
          full_name: sanitizeText(fullName),
          role,
          institution: sanitizeText(institution),
          department: department ? sanitizeText(department) : null,
          student_id: studentId ? sanitizeText(studentId) : null,
        },
      },
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({
      user: data.user,
      requiresEmailVerification: !data.session,
      demoMode: false,
    });
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }
}
