import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { generateQuizSet, type QuizCategory } from "@/lib/quiz/questions";
import { isServerSupabaseConfigured, serverEnv } from "@/lib/env.server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

function getQuizSecret(): string {
  return (
    serverEnv.cronSecret ||
    serverEnv.supabaseServiceRoleKey ||
    serverEnv.supabaseAnonKey ||
    "device-bridge-quiz-secret"
  );
}

function signQuizAnswers(answers: number[], category: string): string {
  const payload = Buffer.from(
    JSON.stringify({ a: answers, c: category, t: Date.now() })
  ).toString("base64url");
  const sig = crypto
    .createHmac("sha256", getQuizSecret())
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const rawCat = searchParams.get("category") ?? "all";
  const allowed: QuizCategory[] = [
    "all",
    "hardware",
    "coding",
    "networking",
    "security",
    "ai",
    "sustainability",
  ];
  const category: QuizCategory = allowed.includes(rawCat as QuizCategory)
    ? (rawCat as QuizCategory)
    : "all";
  const count = Math.min(20, Math.max(5, Number(searchParams.get("count") ?? 10) || 10));

  const fullSet = generateQuizSet(category, count);
  const answerToken = signQuizAnswers(
    fullSet.map((q) => q.correctIndex),
    category
  );

  let leaderboard: Array<{
    id: string;
    full_name: string;
    role: string;
    quiz_points: number;
    quiz_wins: number;
    quiz_streak: number;
  }> = [];

  if (isServerSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      const { data } = await supabase.rpc("get_quiz_leaderboard", { p_limit: 10 });
      leaderboard = (data as typeof leaderboard | null) ?? [];
    }
  }

  return NextResponse.json({
    category,
    totalBankLabel: "100,000+ Questions",
    questions: fullSet.map((q) => ({
      id: q.id,
      category: q.category,
      question: q.question,
      options: q.options,
      explanation: q.explanation,
    })),
    answerToken,
    leaderboard,
  });
}
