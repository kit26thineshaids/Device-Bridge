import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentSessionProfile } from "@/lib/auth/session";
import { isServerSupabaseConfigured, serverEnv } from "@/lib/env.server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const submitSchema = z.object({
  answerToken: z.string().min(10),
  selectedIndices: z.array(z.number().int().min(-1).max(3)).min(1).max(20),
});

function getQuizSecret(): string {
  return (
    serverEnv.cronSecret ||
    serverEnv.supabaseServiceRoleKey ||
    serverEnv.supabaseAnonKey ||
    "device-bridge-quiz-secret"
  );
}

function verifyQuizToken(token: string): { a: number[]; c: string; t: number } | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expected = crypto
    .createHmac("sha256", getQuizSecret())
    .update(payload)
    .digest("base64url");
  if (sig.length !== expected.length) return null;
  const ok = crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
  if (!ok) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf-8"));
    if (!Array.isArray(parsed?.a)) return null;
    // Token valid for 2 hours
    if (Date.now() - Number(parsed.t ?? 0) > 2 * 60 * 60 * 1000) return null;
    return parsed as { a: number[]; c: string; t: number };
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = submitSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid quiz submission." }, { status: 400 });
    }

    const decoded = verifyQuizToken(parsed.data.answerToken);
    if (!decoded) {
      return NextResponse.json(
        { error: "Quiz session expired or invalid. Please start a fresh quiz." },
        { status: 400 }
      );
    }

    const total = decoded.a.length;
    let correct = 0;
    for (let i = 0; i < total; i++) {
      if (parsed.data.selectedIndices[i] === decoded.a[i]) {
        correct += 1;
      }
    }

    const won = correct / total >= 0.6;
    const pointsEarned =
      correct * 10 + (won ? 25 : 0) + (correct === total ? 15 : 0);

    const { profile } = await getCurrentSessionProfile();
    if (!profile || !isServerSupabaseConfigured()) {
      return NextResponse.json({
        saved: false,
        correct,
        total,
        correctAnswers: decoded.a,
        won,
        pointsEarned,
        message: "Sign in to save your quiz points to your profile and leaderboard!",
      });
    }

    const supabase = await createSupabaseServerClient();
    if (!supabase) {
      return NextResponse.json({ error: "Supabase unavailable" }, { status: 500 });
    }

    const { data, error } = await supabase.rpc("submit_quiz_score", {
      p_category: decoded.c,
      p_correct: correct,
      p_total: total,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      saved: true,
      correct,
      total,
      correctAnswers: decoded.a,
      won,
      pointsEarned,
      profileStats: data,
    });
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }
}
