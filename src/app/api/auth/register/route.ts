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
    } = parsed.data;
    const cleanEmail = email.toLowerCase();

    async function uploadStaffIdCard(
      client: NonNullable<Awaited<ReturnType<typeof createSupabaseServerClient>>>,
      userId: string
    ): Promise<string | null> {
      if (role !== "faculty_senior" || !staffIdCardBase64 || !staffIdCardMime) {
        return null;
      }
      const ext =
        staffIdCardMime === "image/png"
          ? "png"
          : staffIdCardMime === "image/webp"
            ? "webp"
            : staffIdCardMime === "application/pdf"
              ? "pdf"
              : "jpg";
      const filePath = `${userId}/staff-id.${ext}`;
      const base64Clean = staffIdCardBase64.includes(",")
        ? staffIdCardBase64.split(",")[1]
        : staffIdCardBase64;
      const buffer = Buffer.from(base64Clean, "base64");
      if (buffer.byteLength > 5 * 1024 * 1024) {
        throw new Error("Staff ID card file must be 5 MB or smaller.");
      }
      const { error: uploadErr } = await client.storage
        .from("staff-id-cards")
        .upload(filePath, buffer, {
          contentType: staffIdCardMime,
          upsert: true,
        });
      if (uploadErr) {
        throw new Error(`Staff ID card upload failed: ${uploadErr.message}`);
      }
      await client
        .from("profiles")
        .update({ staff_id_card_path: filePath })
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
          await uploadStaffIdCard(adminClient, created.user.id);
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
        await uploadStaffIdCard(supabase, data.user.id);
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
