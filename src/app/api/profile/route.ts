import { NextResponse } from "next/server";
import { getCurrentSessionProfile } from "@/lib/auth/session";
import { profileUpdateSchema } from "@/lib/validation/schemas";
import { isServerSupabaseConfigured } from "@/lib/env.server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { readDemoDb, writeDemoDb } from "@/lib/demo/store";
import { sanitizeText } from "@/lib/utils";

export async function GET() {
  const { profile, isDemoMode } = await getCurrentSessionProfile();
  if (!profile) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return NextResponse.json({ profile, isDemoMode });
}

export async function PATCH(request: Request) {
  const { profile } = await getCurrentSessionProfile();
  if (!profile) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = profileUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid profile data." },
        { status: 400 }
      );
    }

    const patch = {
      full_name: sanitizeText(parsed.data.full_name),
      department: parsed.data.department ? sanitizeText(parsed.data.department) : null,
      institution: parsed.data.institution ? sanitizeText(parsed.data.institution) : null,
      student_id: parsed.data.student_id ? sanitizeText(parsed.data.student_id) : null,
      phone: parsed.data.phone ? sanitizeText(parsed.data.phone) : null,
      bio: parsed.data.bio ? sanitizeText(parsed.data.bio) : null,
      e2ee_public_key: parsed.data.e2ee_public_key ?? profile.e2ee_public_key,
    };

    if (!isServerSupabaseConfigured()) {
      const db = readDemoDb();
      const target = db.profiles.find((p) => p.id === profile.id);
      if (!target) {
        return NextResponse.json({ error: "Profile not found" }, { status: 404 });
      }
      Object.assign(target, patch, { updated_at: new Date().toISOString() });
      writeDemoDb(db);
      return NextResponse.json({ profile: target });
    }

    const supabase = await createSupabaseServerClient();
    if (!supabase) {
      return NextResponse.json({ error: "Supabase unavailable" }, { status: 500 });
    }

    const { data, error } = await supabase
      .from("profiles")
      .update(patch)
      .eq("id", profile.id)
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ profile: data });
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
}
