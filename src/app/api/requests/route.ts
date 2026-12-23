import { NextResponse } from "next/server";
import { getCurrentSessionProfile } from "@/lib/auth/session";
import { createBorrowRequest, listRequestsForUser } from "@/lib/data/platform";
import { borrowRequestSchema } from "@/lib/validation/schemas";

export async function GET() {
  const { profile } = await getCurrentSessionProfile();
  if (!profile) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const requests = await listRequestsForUser(profile);
  return NextResponse.json({ requests });
}

export async function POST(request: Request) {
  const { profile } = await getCurrentSessionProfile();
  if (!profile) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (profile.role === "student" && !profile.is_verified) {
    return NextResponse.json(
      { error: "Your student account must be approved by an admin before requesting a laptop." },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const parsed = borrowRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid borrow request." },
        { status: 400 }
      );
    }

    const result = await createBorrowRequest({
      student: profile,
      laptopId: parsed.data.laptop_id,
      purpose: parsed.data.purpose,
      courseOrNeed: parsed.data.course_or_need,
      requestedDays: parsed.data.requested_days,
    });

    if (result.error) {
      return NextResponse.json({ error: result.error }, { status: 422 });
    }

    return NextResponse.json({ request: result.request }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }
}
