import { NextResponse } from "next/server";
import { chatMessageSchema } from "@/lib/validation/schemas";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { getCurrentSessionProfile } from "@/lib/auth/session";
import { isGeminiConfigured } from "@/lib/env.server";
import { enforceModeration, listMarketplaceLaptops } from "@/lib/data/platform";
import { generateStudentChatReply } from "@/lib/ai/gemini";
import { moderateContentWithGemini } from "@/lib/ai/moderation";

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`ai-chat:${ip}`, 25, 5 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Chat rate limit reached. Please wait a minute." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  try {
    const body = await request.json();
    const parsed = chatMessageSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Enter a valid question." },
        { status: 400 }
      );
    }

    const { profile } = await getCurrentSessionProfile();

    // Always run 18+ AI Safety Bot check FIRST (even if GEMINI_API_KEY is not set)
    const moderation = profile
      ? await enforceModeration({
          user: profile,
          contentType: "chat",
          text: parsed.data.message,
        })
      : await moderateContentWithGemini({
          contentType: "chat",
          text: parsed.data.message,
        });

    if (moderation.flagged) {
      return NextResponse.json(
        {
          error: moderation.reason,
          moderated: true,
          severity: moderation.severity,
        },
        { status: 422 }
      );
    }

    if (!isGeminiConfigured()) {
      return NextResponse.json(
        { error: "AI Assistant requires GEMINI_API_KEY to be configured on the server." },
        { status: 503 }
      );
    }

    const availableLaptops = await listMarketplaceLaptops();
    const aiResult = await generateStudentChatReply({
      message: parsed.data.message,
      availableLaptops,
    });

    return NextResponse.json(aiResult);
  } catch {
    return NextResponse.json({ error: "Invalid chat request." }, { status: 400 });
  }
}
