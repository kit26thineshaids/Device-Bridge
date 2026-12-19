import { NextResponse } from "next/server";
import { recommendationRequestSchema } from "@/lib/validation/schemas";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { listMarketplaceLaptops } from "@/lib/data/platform";
import { isGeminiConfigured } from "@/lib/env.server";
import { recommendLaptopsWithAI } from "@/lib/ai/gemini";
import { moderateContentWithGemini } from "@/lib/ai/moderation";

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`ai-recommend:${ip}`, 20, 5 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Recommendation rate limit reached." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  if (!isGeminiConfigured()) {
    return NextResponse.json(
      { error: "AI Recommendations require GEMINI_API_KEY to be configured on the server." },
      { status: 503 }
    );
  }

  try {
    const body = await request.json();
    const parsed = recommendationRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid input." },
        { status: 400 }
      );
    }

    const mod = await moderateContentWithGemini({
      contentType: "chat",
      text: `${parsed.data.course}\n${parsed.data.workload}`,
    });
    if (mod.flagged) {
      return NextResponse.json({ error: mod.reason, moderated: true }, { status: 422 });
    }

    const availableLaptops = await listMarketplaceLaptops();
    const result = await recommendLaptopsWithAI({
      ...parsed.data,
      availableLaptops,
    });

    const enriched = result.recommendations
      .map((rec) => ({
        ...rec,
        laptop: availableLaptops.find((l) => l.id === rec.laptopId) ?? null,
      }))
      .filter((r) => r.laptop !== null);

    return NextResponse.json({
      recommendations: enriched,
      mode: result.mode,
    });
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
}
