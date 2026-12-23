import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const { searchParams, origin: rawOrigin } = new URL(request.url);
  const forwardedHost = request.headers.get("x-forwarded-host");
  const forwardedProto = request.headers.get("x-forwarded-proto") ?? "https";
  const origin = (
    forwardedHost
      ? `${forwardedProto}://${forwardedHost}`
      : process.env.NEXT_PUBLIC_APP_URL || rawOrigin
  ).replace(/\/$/, "");
  const code = searchParams.get("code");
  const next = searchParams.get("next") ?? "/marketplace";

  if (code) {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (!error) {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (user) {
          const { data: profile } = await supabase
            .from("profiles")
            .select("role, is_verified")
            .eq("id", user.id)
            .single();

          if (profile?.role === "student" && !profile?.is_verified) {
            await supabase.auth.signOut();
            return NextResponse.redirect(`${origin}/auth/student?pending=approval`);
          }

          const dest =
            profile?.role === "admin"
              ? "/admin"
              : profile?.role === "donor" || profile?.role === "faculty_senior"
                ? "/dashboard/donor"
                : "/dashboard/student";
          return NextResponse.redirect(`${origin}${dest}`);
        }
        return NextResponse.redirect(`${origin}${next}`);
      }
    }
  }

  return NextResponse.redirect(`${origin}/auth/student?error=verification_failed`);
}
