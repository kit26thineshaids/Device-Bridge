import { NextResponse } from "next/server";
import { getCurrentSessionProfile } from "@/lib/auth/session";
import { transitionBorrowRequest } from "@/lib/data/platform";
import { requestTransitionSchema } from "@/lib/validation/schemas";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { profile } = await getCurrentSessionProfile();
  if (!profile) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  try {
    const body = await request.json();
    const parsed = requestTransitionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid transition payload." },
        { status: 400 }
      );
    }

    const result = await transitionBorrowRequest({
      actor: profile,
      requestId: id,
      action: parsed.data.action,
      decisionNote: parsed.data.decision_note,
    });

    if (result.error) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json({ request: result.request });
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }
}
