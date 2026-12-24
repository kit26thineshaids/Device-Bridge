import crypto from "node:crypto";
import { NextResponse } from "next/server";
import {
  generateBioDebugChallenge,
  type BioDebugDifficulty,
  type BioDebugTopic,
} from "@/lib/bio-debug/cases";
import { isServerSupabaseConfigured, serverEnv } from "@/lib/env.server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

function getSecret(): string {
  return (
    serverEnv.cronSecret ||
    serverEnv.supabaseServiceRoleKey ||
    serverEnv.supabaseAnonKey ||
    "device-bridge-bio-debug-secret"
  );
}

function signToken(payloadObj: {
  id: string;
  to: string;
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
    .createHmac("sha256", getSecret())
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const rawTopic = searchParams.get("topic") ?? "all";
  const rawDiff = searchParams.get("difficulty") ?? "all";

  const allowedTopics: BioDebugTopic[] = [
    "all",
    "pcr",
    "punnett",
    "food_web",
    "enzyme",
    "ph_buffer",
    "clinical",
  ];
  const allowedDiffs: BioDebugDifficulty[] = ["all", "easy", "medium", "hard"];

  const topic: BioDebugTopic = allowedTopics.includes(rawTopic as BioDebugTopic)
    ? (rawTopic as BioDebugTopic)
    : "all";
  const difficulty: BioDebugDifficulty = allowedDiffs.includes(rawDiff as BioDebugDifficulty)
    ? (rawDiff as BioDebugDifficulty)
    : "all";

  const challenge = generateBioDebugChallenge(topic, difficulty);
  const challengeToken = signToken({
    id: challenge.id,
    to: challenge.topic,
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
      topic: challenge.topic,
      difficulty: challenge.difficulty,
      title: challenge.title,
      scenario: challenge.scenario,
      protocolLines: challenge.protocolLines,
      errorLine: challenge.errorLine,
      errorLineText: challenge.errorLineText,
      expectedResult: challenge.expectedResult,
      actualResult: challenge.actualResult,
      hint: challenge.hint,
      patchOptions: challenge.patchOptions,
      basePoints: challenge.basePoints,
    },
    challengeToken,
    leaderboard,
  });
}
