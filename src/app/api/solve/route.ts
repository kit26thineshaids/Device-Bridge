import crypto from "node:crypto";
import { NextResponse } from "next/server";
import {
  generateSolveProblem,
  type ConcreteSolveLanguage,
  type ConcreteSolveLevel,
  type SolveLanguage,
  type SolveLevel,
} from "@/lib/solve/problems";
import { generateSolveProblemWithAI } from "@/lib/solve/ai-evaluator";
import { isGeminiConfigured, isServerSupabaseConfigured, serverEnv } from "@/lib/env.server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

function getSolveSecret(): string {
  return (
    serverEnv.cronSecret ||
    serverEnv.supabaseServiceRoleKey ||
    serverEnv.supabaseAnonKey ||
    "device-bridge-solve-secret"
  );
}

function signProblemToken(data: {
  id: string;
  l: string;
  lv: string;
  ti: string;
  d: string;
  sc: string;
  sol: string;
  rp: string[];
  tc: string;
}): string {
  const payload = Buffer.from(
    JSON.stringify({ ...data, t: Date.now() })
  ).toString("base64url");
  const sig = crypto
    .createHmac("sha256", getSolveSecret())
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const rawLang = searchParams.get("language") ?? "all";
  const rawLevel = searchParams.get("level") ?? "all";

  const allowedLangs: SolveLanguage[] = [
    "all",
    "python",
    "javascript",
    "typescript",
    "java",
    "c",
    "cpp",
    "go",
    "rust",
    "sql",
  ];
  const allowedLevels: SolveLevel[] = [
    "all",
    "beginner",
    "intermediate",
    "advanced",
    "expert",
  ];

  const language: SolveLanguage = allowedLangs.includes(rawLang as SolveLanguage)
    ? (rawLang as SolveLanguage)
    : "all";
  const level: SolveLevel = allowedLevels.includes(rawLevel as SolveLevel)
    ? (rawLevel as SolveLevel)
    : "all";

  const pickLang: ConcreteSolveLanguage =
    language === "all"
      ? (["python", "javascript", "typescript", "java", "c", "cpp", "go", "rust", "sql"] as ConcreteSolveLanguage[])[
          Math.floor(Math.random() * 9)
        ]
      : language;
  const pickLevel: ConcreteSolveLevel =
    level === "all"
      ? (["beginner", "intermediate", "advanced", "expert"] as ConcreteSolveLevel[])[
          Math.floor(Math.random() * 4)
        ]
      : level;

  const aiGenerated = await generateSolveProblemWithAI({
    language: pickLang,
    level: pickLevel,
  });

  const problem = aiGenerated?.problem ?? generateSolveProblem(pickLang, pickLevel);
  const generator = aiGenerated?.generator ?? "procedural-ai";

  const problemToken = signProblemToken({
    id: problem.id,
    l: problem.language,
    lv: problem.level,
    ti: problem.title,
    d: problem.description,
    sc: problem.starterCode,
    sol: problem.solutionCode,
    rp: problem.requiredPatterns,
    tc: problem.targetComplexity,
  });

  let leaderboard: Array<{
    id: string;
    full_name: string;
    role: string;
    solve_points: number;
    solve_completed: number;
    solve_streak: number;
    total_points: number;
  }> = [];

  if (isServerSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      const { data } = await supabase.rpc("get_solve_leaderboard", { p_limit: 10 });
      leaderboard = (data as typeof leaderboard | null) ?? [];
    }
  }

  return NextResponse.json({
    generator,
    reviewerAvailable: isGeminiConfigured() ? "gemini-ai" : "static-ai-reviewer",
    problem: {
      id: problem.id,
      language: problem.language,
      level: problem.level,
      title: problem.title,
      description: problem.description,
      concepts: problem.concepts,
      estimatedMinutes: problem.estimatedMinutes,
      targetComplexity: problem.targetComplexity,
      constraints: problem.constraints,
      testCases: problem.testCases,
      starterCode: problem.starterCode,
      hint: problem.hint,
      aiClassificationNote: problem.aiClassificationNote,
      basePoints: problem.basePoints,
    },
    problemToken,
    leaderboard,
  });
}
