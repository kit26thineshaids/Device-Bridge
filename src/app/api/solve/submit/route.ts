import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import type { ConcreteSolveLanguage, ConcreteSolveLevel } from "@/lib/solve/problems";
import { reviewSolveSubmission } from "@/lib/solve/ai-evaluator";
import { getCurrentSessionProfile } from "@/lib/auth/session";
import { isServerSupabaseConfigured, serverEnv } from "@/lib/env.server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const submitSchema = z.object({
  problemToken: z.string().min(10),
  code: z.string().min(1).max(8000),
  usedAiHint: z.boolean().optional(),
});

interface SignedSolvePayload {
  id: string;
  l: ConcreteSolveLanguage;
  lv: ConcreteSolveLevel;
  ti: string;
  d: string;
  sc: string;
  sol: string;
  rp: string[];
  tc: string;
  t: number;
}

function getSolveSecret(): string {
  return (
    serverEnv.cronSecret ||
    serverEnv.supabaseServiceRoleKey ||
    serverEnv.supabaseAnonKey ||
    "device-bridge-solve-secret"
  );
}

function verifyProblemToken(token: string): SignedSolvePayload | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expected = crypto
    .createHmac("sha256", getSolveSecret())
    .update(payload)
    .digest("base64url");
  if (sig.length !== expected.length) return null;
  const ok = crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
  if (!ok) return null;
  try {
    const parsed = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf-8")
    ) as SignedSolvePayload;
    if (!parsed?.ti || typeof parsed?.sol !== "string") return null;
    if (Date.now() - Number(parsed.t ?? 0) > 2 * 60 * 60 * 1000) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = submitSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please submit valid code (max 8,000 characters)." },
        { status: 400 }
      );
    }

    const decoded = verifyProblemToken(parsed.data.problemToken);
    if (!decoded) {
      return NextResponse.json(
        { error: "Coding session expired or invalid. Generate a new problem." },
        { status: 400 }
      );
    }

    const usedAiHint = Boolean(parsed.data.usedAiHint);
    const evaluation = await reviewSolveSubmission({
      code: parsed.data.code,
      starterCode: decoded.sc,
      language: decoded.l,
      level: decoded.lv,
      title: decoded.ti,
      description: decoded.d,
      requiredPatterns: decoded.rp ?? [],
      targetComplexity: decoded.tc ?? "O(n)",
    });

    const base =
      decoded.lv === "expert"
        ? 80
        : decoded.lv === "advanced"
          ? 55
          : decoded.lv === "intermediate"
            ? 35
            : 20;
    const noHintBonus = evaluation.passed && !usedAiHint ? 10 : 0;
    const pointsEarned = evaluation.passed ? base + noHintBonus : 0;

    const { profile } = await getCurrentSessionProfile();
    if (!profile || !isServerSupabaseConfigured()) {
      return NextResponse.json({
        saved: false,
        evaluation,
        referenceSolution: decoded.sol,
        pointsEarned,
        noHintBonus,
        streakBonus: 0,
        message: "Sign in to save your Solve Bridge points to your Profile & Leaderboard!",
      });
    }

    const supabase = await createSupabaseServerClient();
    if (!supabase) {
      return NextResponse.json({ error: "Supabase unavailable" }, { status: 500 });
    }

    const { data, error } = await supabase.rpc("submit_solve_score", {
      p_language: decoded.l,
      p_level: decoded.lv,
      p_problem_title: decoded.ti,
      p_passed: evaluation.passed,
      p_score: evaluation.score,
      p_used_ai_hint: usedAiHint,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const stats = data as {
      pointsEarned: number;
      passed: boolean;
      noHintBonus: number;
      streakBonus: number;
      solvePoints: number;
      solveCompleted: number;
      solveAttempted: number;
      solveStreak: number;
      totalPoints: number;
    };

    return NextResponse.json({
      saved: true,
      evaluation,
      referenceSolution: decoded.sol,
      pointsEarned: stats.pointsEarned,
      noHintBonus: stats.noHintBonus,
      streakBonus: stats.streakBonus,
      profileStats: stats,
    });
  } catch {
    return NextResponse.json(
      { error: "Invalid request payload." },
      { status: 400 }
    );
  }
}
