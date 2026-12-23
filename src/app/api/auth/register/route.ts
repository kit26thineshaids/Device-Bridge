import { NextResponse } from "next/server";
import { registerSchema } from "@/lib/validation/schemas";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { isServerSupabaseConfigured } from "@/lib/env.server";
import { createSupabaseAdminClient, createSupabaseServerClient } from "@/lib/supabase/server";
import { notifyAdmins } from "@/lib/data/platform";
import { sanitizeText } from "@/lib/utils";

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`auth-register:${ip}`, 200, 10 * 60 * 1000);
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

    const {
      fullName,
      email,
      password,
      role,
      institution,
      department,
      studentId,
      staffIdCardBase64,
      staffIdCardMime,
      studentIdCardBase64,
      studentIdCardMime,
    } = parsed.data;
    const cleanEmail = email.toLowerCase();

    async function uploadIdCard(
      client: NonNullable<Awaited<ReturnType<typeof createSupabaseServerClient>>>,
      userId: string
    ): Promise<string | null> {
      const isFaculty = role === "faculty_senior";
      const isStudent = role === "student";
      const base64 = isFaculty ? staffIdCardBase64 : isStudent ? studentIdCardBase64 : null;
      const mime = isFaculty ? staffIdCardMime : isStudent ? studentIdCardMime : null;
      if (!base64 || !mime) return null;

      const bucket = isFaculty ? "staff-id-cards" : "student-id-cards";
      const column = isFaculty ? "staff_id_card_path" : "student_id_card_path";
      const label = isFaculty ? "Staff ID card" : "Student ID card";
      const ext =
        mime === "image/png"
          ? "png"
          : mime === "image/webp"
            ? "webp"
            : mime === "application/pdf"
              ? "pdf"
              : "jpg";
      const filePath = `${userId}/${isFaculty ? "staff-id" : "student-id"}.${ext}`;
      const base64Clean = base64.includes(",") ? base64.split(",")[1] : base64;
      const buffer = Buffer.from(base64Clean, "base64");
      if (buffer.byteLength > 5 * 1024 * 1024) {
        throw new Error(`${label} file must be 5 MB or smaller.`);
      }
      const { error: uploadErr } = await client.storage
        .from(bucket)
        .upload(filePath, buffer, {
          contentType: mime,
          upsert: true,
        });
      if (uploadErr) {
        throw new Error(`${label} upload failed: ${uploadErr.message}`);
      }
      await client
        .from("profiles")
        .update({ [column]: filePath })
        .eq("id", userId);
      return filePath;
    }

    if (!isServerSupabaseConfigured()) {
      return NextResponse.json(
        {
          error:
            "Registration requires Supabase environment variables (NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY).",
        },
        { status: 503 }
      );
    }

    const supabase = await createSupabaseServerClient();
    if (!supabase) {
      return NextResponse.json({ error: "Auth service unavailable." }, { status: 500 });
    }

    const forwardedHost = request.headers.get("x-forwarded-host");
    const forwardedProto = request.headers.get("x-forwarded-proto") ?? "https";
    const requestOrigin = forwardedHost
      ? `${forwardedProto}://${forwardedHost}`
      : new URL(request.url).origin;
    const baseUrl = (
      process.env.NEXT_PUBLIC_APP_URL ||
      (requestOrigin.includes("localhost")
        ? "https://device-bridge-tau.vercel.app"
        : requestOrigin)
    ).replace(/\/$/, "");

    const metadata = {
      full_name: sanitizeText(fullName),
      role,
      institution: sanitizeText(institution),
      department: department ? sanitizeText(department) : null,
      student_id: studentId ? sanitizeText(studentId) : null,
    };

    // If SUPABASE_SERVICE_ROLE_KEY is configured, create the user without hitting
    // Supabase's built-in 2-emails/hour confirmation limit.
    const adminClient = createSupabaseAdminClient();
    if (adminClient) {
      const { data: created, error: createErr } = await adminClient.auth.admin.createUser({
        email: cleanEmail,
        password,
        email_confirm: true,
        user_metadata: metadata,
      });

      if (createErr) {
        const isDuplicate =
          createErr.message.toLowerCase().includes("already") ||
          createErr.message.toLowerCase().includes("exists");
        return NextResponse.json(
          {
            error: isDuplicate
              ? "An account with this email already exists. Please sign in instead."
              : createErr.message,
          },
          { status: isDuplicate ? 409 : 400 }
        );
      }

      if (role === "student") {
        if (created.user?.id) {
          try {
            await uploadIdCard(adminClient, created.user.id);
          } catch (uploadErr) {
            return NextResponse.json(
              { error: uploadErr instanceof Error ? uploadErr.message : "Student ID upload failed." },
              { status: 400 }
            );
          }
        }
        try {
          await notifyAdmins(
            "New Student Pending Approval",
            `${sanitizeText(fullName)} (${cleanEmail}) registered as a student and is waiting for admin approval.`,
            "/admin"
          );
        } catch {
          // Non-fatal
        }
        return NextResponse.json({
          user: created.user,
          requiresEmailVerification: false,
          pendingAdminApproval: true,
          demoMode: false,
        });
      }

      if (role === "faculty_senior" && created.user?.id) {
        try {
          await uploadIdCard(adminClient, created.user.id);
        } catch (uploadErr) {
          return NextResponse.json(
            { error: uploadErr instanceof Error ? uploadErr.message : "Staff ID upload failed." },
            { status: 400 }
          );
        }
      }

      // Sign the newly created donor/faculty user in right away
      const { data: signInData } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });

      return NextResponse.json({
        user: signInData.user ?? created.user,
        requiresEmailVerification: false,
        pendingAdminApproval: false,
        demoMode: false,
      });
    }

    const { data, error } = await supabase.auth.signUp({
      email: cleanEmail,
      password,
      options: {
        emailRedirectTo: `${baseUrl}/auth/callback`,
        data: metadata,
      },
    });

    if (error) {
      const isEmailLimit =
        error.message.toLowerCase().includes("rate limit") ||
        (error as { code?: string }).code === "over_email_send_rate_limit";
      return NextResponse.json(
        {
          error: isEmailLimit
            ? "Signup email limit reached on Supabase's free mailer. Ask the admin to turn OFF 'Confirm email' in Supabase Auth → Providers → Email (or add SUPABASE_SERVICE_ROLE_KEY on Vercel) to allow unlimited signups."
            : error.message,
        },
        { status: isEmailLimit ? 429 : 400 }
      );
    }

    if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      return NextResponse.json(
        { error: "An account with this email already exists. Please sign in instead." },
        { status: 409 }
      );
    }

    if (role === "student") {
      if (data.user?.id && data.session) {
        try {
          await uploadIdCard(supabase, data.user.id);
        } catch (uploadErr) {
          await supabase.auth.signOut();
          return NextResponse.json(
            { error: uploadErr instanceof Error ? uploadErr.message : "Student ID upload failed." },
            { status: 400 }
          );
        }
      }
      if (data.session) {
        await supabase.auth.signOut();
      }
      try {
        await notifyAdmins(
          "New Student Pending Approval",
          `${sanitizeText(fullName)} (${cleanEmail}) registered as a student and is waiting for admin approval.`,
          "/admin"
        );
      } catch {
        // Non-fatal if service role notification client is unavailable
      }
      return NextResponse.json({
        user: data.user,
        requiresEmailVerification: !data.session,
        pendingAdminApproval: true,
        demoMode: false,
      });
    }

    if (role === "faculty_senior" && data.user?.id && data.session) {
      try {
        await uploadIdCard(supabase, data.user.id);
      } catch (uploadErr) {
        return NextResponse.json(
          { error: uploadErr instanceof Error ? uploadErr.message : "Staff ID upload failed." },
          { status: 400 }
        );
      }
    }

    return NextResponse.json({
      user: data.user,
      requiresEmailVerification: !data.session,
      pendingAdminApproval: false,
      demoMode: false,
    });
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }
}
