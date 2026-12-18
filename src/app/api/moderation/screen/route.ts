import { NextResponse } from "next/server";
import { getCurrentSessionProfile } from "@/lib/auth/session";
import { enforceModeration } from "@/lib/data/platform";
import { moderationScreenSchema } from "@/lib/validation/schemas";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`moderation:${ip}`, 30, 5 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Rate limit exceeded" }, { status: 429 });
  }

  const { profile } = await getCurrentSessionProfile();
  if (!profile) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = moderationScreenSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid moderation payload." },
        { status: 400 }
      );
    }

    const decision = await enforceModeration({
      user: profile,
      contentType: parsed.data.contentType,
      contentRef: parsed.data.contentRef,
      text: parsed.data.text,
      imageBase64: parsed.data.imageBase64,
      imageMime: parsed.data.imageMime,
    });

    return NextResponse.json({ decision });
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
}
