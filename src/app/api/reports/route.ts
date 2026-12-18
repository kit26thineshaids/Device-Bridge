import { NextResponse } from "next/server";
import { getCurrentSessionProfile } from "@/lib/auth/session";
import { submitReport } from "@/lib/data/platform";
import { reportSchema } from "@/lib/validation/schemas";

export async function POST(request: Request) {
  const { profile } = await getCurrentSessionProfile();
  if (!profile) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = reportSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid report data." },
        { status: 400 }
      );
    }

    const result = await submitReport({
      user: profile,
      category: parsed.data.category,
      description: parsed.data.description,
      laptopId: parsed.data.laptop_id,
      targetUserId: parsed.data.target_user_id,
    });

    if (result.error) {
      return NextResponse.json({ error: result.error }, { status: 422 });
    }

    return NextResponse.json({ report: result.report }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
}
