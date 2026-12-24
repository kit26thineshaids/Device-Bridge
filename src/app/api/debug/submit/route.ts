import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import {
  checkCodeFix,
  type ConcreteDebugLanguage,
} from "@/lib/debug/challenges";
import { getCurrentSessionProfile } from "@/lib/auth/session";
import { isServerSupabaseConfigured, serverEnv } from "@/lib/env.server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const submitSchema = z.object({
  challengeToken: z.string().min(10),
  mode: z.enum(["code", "patch"]),
  submittedLine: z.string().max(400).optional(),
  selectedOptionIndex: z.number().int().min(0).max(3).optional(),
  usedHint: z.boolean().optional(),
});

interface SignedDebugPayload {
  id: string;
  l: ConcreteDebugLanguage;
  d: "easy" | "medium" | "hard";
  ti: string;
  f: string;
  a: string[];
  o: number;
  ex: string;
  t: number;
}

function getDebugSecret(): string {
  return (
    serverEnv.cronSecret ||
    serverEnv.supabaseServiceRoleKey ||
    serverEnv.supabaseAnonKey ||
    "device-bridge-debug-secret"
  );
}

function verifyDebugToken(token: string): SignedDebugPayload | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expected = crypto
    .createHmac("sha256", getDebugSecret())
    .update(payload)
    .digest("base64url");
  if (sig.length !== expected.length) return null;
  const ok = crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
  if (!ok) return null;
  try {
    const parsed = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf-8")
    ) as SignedDebugPayload;
    if (!Array.isArray(parsed?.a) || typeof parsed?.f !== "string") return null;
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
        { error: "Invalid debug submission." },
        { status: 400 }
      );
    }

    const decoded = verifyDebugToken(parsed.data.challengeToken);
    if (!decoded) {
      return NextResponse.json(
        { error: "Debug session expired or invalid. Load a fresh program." },
        { status: 400 }
      );
    }

    const usedHint = Boolean(parsed.data.usedHint);
    let solved = false;

    if (parsed.data.mode === "code") {
      solved = checkCodeFix(
        parsed.data.submittedLine ?? "",
        decoded.a,
        decoded.l
      );
    } else {
      solved = parsed.data.selectedOptionIndex === decoded.o;
    }

    const base =
      decoded.d === "hard" ? 40 : decoded.d === "medium" ? 25 : 15;
    const noHintBonus = solved && !usedHint ? 10 : 0;
    const codeBonus = solved && parsed.data.mode === "code" ? 10 : 0;
    const pointsEarned = solved ? base + noHintBonus + codeBonus : 0;

    const { profile } = await getCurrentSessionProfile();
    if (!profile || !isServerSupabaseConfigured()) {
      return NextResponse.json({
        saved: false,
        solved,
        correctLine: decoded.f,
        correctOptionIndex: decoded.o,
        explanation: decoded.ex,
        pointsEarned,
        noHintBonus,
        codeBonus,
        streakBonus: 0,
        message: "Sign in to save your Debug Today points to your Profile & Leaderboard!",
      });
    }

    const supabase = await createSupabaseServerClient();
    if (!supabase) {
      return NextResponse.json(
        { error: "Supabase unavailable" },
        { status: 500 }
      );
    }

    const { data, error } = await supabase.rpc("submit_debug_score", {
      p_language: decoded.l,
      p_difficulty: decoded.d,
      p_challenge_title: decoded.ti,
      p_solved: solved,
      p_used_hint: usedHint,
      p_solve_mode: parsed.data.mode,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const stats = data as {
      pointsEarned: number;
      solved: boolean;
      streakBonus: number;
      noHintBonus: number;
      codeBonus: number;
      debugPoints: number;
      debugSolved: number;
      debugAttempted: number;
      debugStreak: number;
      totalPoints: number;
    };

    return NextResponse.json({
      saved: true,
      solved,
      correctLine: decoded.f,
      correctOptionIndex: decoded.o,
      explanation: decoded.ex,
      pointsEarned: stats.pointsEarned,
      noHintBonus: stats.noHintBonus,
      codeBonus: stats.codeBonus,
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
