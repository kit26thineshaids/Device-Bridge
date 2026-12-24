import crypto from "node:crypto";
import { NextResponse } from "next/server";
import {
  generateDebugChallenge,
  getDebugPointsPreview,
  type DebugDifficulty,
  type DebugLanguage,
} from "@/lib/debug/challenges";
import { isServerSupabaseConfigured, serverEnv } from "@/lib/env.server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

function getDebugSecret(): string {
  return (
    serverEnv.cronSecret ||
    serverEnv.supabaseServiceRoleKey ||
    serverEnv.supabaseAnonKey ||
    "device-bridge-debug-secret"
  );
}

function signDebugChallenge(payloadObj: {
  id: string;
  l: string;
  d: string;
  ti: string;
  f: string;
  a: string[];
  o: number;
  ex: string;
}): string {
  const payload = Buffer.from(
    JSON.stringify({ ...payloadObj, t: Date.now() })
  ).toString("base64url");
  const sig = crypto
    .createHmac("sha256", getDebugSecret())
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const rawLang = searchParams.get("language") ?? "all";
  const rawDiff = searchParams.get("difficulty") ?? "all";

  const allowedLangs: DebugLanguage[] = [
    "all",
    "python",
    "javascript",
    "c",
    "java",
    "sql",
  ];
  const allowedDiffs: DebugDifficulty[] = ["all", "easy", "medium", "hard"];

  const language: DebugLanguage = allowedLangs.includes(rawLang as DebugLanguage)
    ? (rawLang as DebugLanguage)
    : "all";
  const difficulty: DebugDifficulty = allowedDiffs.includes(rawDiff as DebugDifficulty)
    ? (rawDiff as DebugDifficulty)
    : "all";

  const challenge = generateDebugChallenge(language, difficulty);
  const challengeToken = signDebugChallenge({
    id: challenge.id,
    l: challenge.language,
    d: challenge.difficulty,
    ti: challenge.title,
    f: challenge.fixedLineText,
    a: challenge.acceptedFixes,
    o: challenge.correctOptionIndex,
    ex: challenge.explanation,
  });

  let leaderboard: Array<{
    id: string;
    full_name: string;
    role: string;
    debug_points: number;
    debug_solved: number;
    debug_streak: number;
    quiz_points: number;
    total_points: number;
  }> = [];

  if (isServerSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      const { data } = await supabase.rpc("get_debug_leaderboard", { p_limit: 10 });
      leaderboard = (data as typeof leaderboard | null) ?? [];
    }
  }

  return NextResponse.json({
    challenge: {
      id: challenge.id,
      language: challenge.language,
      difficulty: challenge.difficulty,
      title: challenge.title,
      description: challenge.description,
      codeLines: challenge.codeLines,
      bugLine: challenge.bugLine,
      buggyLineText: challenge.buggyLineText,
      expectedOutput: challenge.expectedOutput,
      actualOutput: challenge.actualOutput,
      hint: challenge.hint,
      patchOptions: challenge.patchOptions,
      pointsPreview: getDebugPointsPreview(challenge.difficulty),
    },
    challengeToken,
    leaderboard,
  });
}
