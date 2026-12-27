"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Beaker,
  Calculator,
  CheckCircle2,
  Dna,
  Flame,
  Lightbulb,
  Microscope,
  Play,
  RefreshCw,
  Stethoscope,
  Trophy,
  XCircle,
} from "lucide-react";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import {
  BIO_DEBUG_TOPIC_LABELS,
  type BioDebugDifficulty,
  type BioDebugTopic,
  type ConcreteBioDebugDifficulty,
  type ConcreteBioDebugTopic,
} from "@/lib/bio-debug/cases";

interface ClientBioCase {
  id: string;
  topic: ConcreteBioDebugTopic;
  difficulty: ConcreteBioDebugDifficulty;
  title: string;
  scenario: string;
  protocolLines: string[];
  errorLine: number;
  errorLineText: string;
  expectedResult: string;
  actualResult: string;
  hint: string;
  patchOptions: [string, string, string, string];
  basePoints: number;
}

interface BioLeaderboardEntry {
  id: string;
  full_name: string;
  role: string;
  debug_points: number;
  debug_solved: number;
  debug_streak: number;
  total_points: number;
}

interface BioSubmitResult {
  saved: boolean;
  solved: boolean;
  correctLine: string;
  correctOptionIndex: number;
  explanation: string;
  pointsEarned: number;
  noHintBonus: number;
  codeBonus: number;
  streakBonus: number;
  message?: string;
  profileStats?: {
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
}

const TOPICS: BioDebugTopic[] = [
  "all",
  "pcr",
  "punnett",
  "food_web",
  "enzyme",
  "ph_buffer",
  "clinical",
];

const DIFF_BADGE: Record<ConcreteBioDebugDifficulty, "green" | "amber" | "red"> = {
  easy: "green",
  medium: "amber",
  hard: "red",
};

export function BioDebugClient({
  isSignedIn,
  initialDebugPoints,
  initialDebugSolved,
  initialDebugStreak,
  initialTotalPoints,
}: {
  isSignedIn: boolean;
  initialDebugPoints: number;
  initialDebugSolved: number;
  initialDebugStreak: number;
  initialTotalPoints: number;
}) {
  const { toast } = useToast();
  const [topic, setTopic] = useState<BioDebugTopic>("all");
  const [difficulty, setDifficulty] = useState<BioDebugDifficulty>("all");
  const [challenge, setChallenge] = useState<ClientBioCase | null>(null);
  const [challengeToken, setChallengeToken] = useState("");
  const [mode, setMode] = useState<"patch" | "code">("patch");
  const [editedText, setEditedText] = useState("");
  const [selectedOption, setSelectedOption] = useState(-1);
  const [showHint, setShowHint] = useState(false);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<BioSubmitResult | null>(null);
  const [leaderboard, setLeaderboard] = useState<BioLeaderboardEntry[]>([]);

  const [myPoints, setMyPoints] = useState(initialDebugPoints);
  const [mySolved, setMySolved] = useState(initialDebugSolved);
  const [myStreak, setMyStreak] = useState(initialDebugStreak);
  const [myTotal, setMyTotal] = useState(initialTotalPoints);

  // Interactive Lab Mini-Calculators
  const [calcTab, setCalcTab] = useState<"dilution" | "molarity" | "bmi" | "hw">("dilution");
  const [c1, setC1] = useState("10");
  const [c2, setC2] = useState("1");
  const [v2, setV2] = useState("500");
  const [moles, setMoles] = useState("0.5");
  const [liters, setLiters] = useState("1");
  const [weightKg, setWeightKg] = useState("65");
  const [heightCm, setHeightCm] = useState("170");
  const [alleleP, setAlleleP] = useState("0.6");

  const loadCase = async (
    targetTopic: BioDebugTopic = topic,
    targetDiff: BioDebugDifficulty = difficulty
  ) => {
    setLoading(true);
    setResult(null);
    setShowHint(false);
    setSelectedOption(-1);
    try {
      const res = await fetch(
        `/api/bio-debug?topic=${encodeURIComponent(targetTopic)}&difficulty=${encodeURIComponent(targetDiff)}`,
        { cache: "no-store" }
      );
      const data = (await res.json()) as {
        challenge?: ClientBioCase;
        challengeToken?: string;
        leaderboard?: BioLeaderboardEntry[];
      };
      if (data.challenge && data.challengeToken) {
        setChallenge(data.challenge);
        setChallengeToken(data.challengeToken);
        setEditedText(data.challenge.errorLineText);
      }
      if (data.leaderboard) setLeaderboard(data.leaderboard);
    } catch {
      toast({ type: "error", title: "Could not load bio lab case." });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadCase("all", "all");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSubmit = async () => {
    if (!challenge || !challengeToken) return;
    if (mode === "code" && !editedText.trim()) {
      toast({ type: "error", title: "Type your corrected step or value first." });
      return;
    }
    if (mode === "patch" && selectedOption < 0) {
      toast({ type: "error", title: "Select one of the lab fixes first." });
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/bio-debug/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          challengeToken,
          mode,
          submittedText: mode === "code" ? editedText : undefined,
          selectedOptionIndex: mode === "patch" ? selectedOption : undefined,
          usedHint: showHint,
        }),
      });
      const data = (await res.json()) as BioSubmitResult & { error?: string };
      if (!res.ok) {
        toast({ type: "error", title: data.error ?? "Failed to verify lab fix." });
        return;
      }
      setResult(data);
      if (data.profileStats) {
        setMyPoints(data.profileStats.debugPoints);
        setMySolved(data.profileStats.debugSolved);
        setMyStreak(data.profileStats.debugStreak);
        setMyTotal(data.profileStats.totalPoints);
      }
      toast({
        type: data.solved ? "success" : "info",
        title: data.solved
          ? `Lab Error Fixed! +${data.pointsEarned} pts`
          : "Not quite — review the explanation & try the next case!",
      });
      // Silently refresh leaderboard
      const lbRes = await fetch(
        `/api/bio-debug?topic=${encodeURIComponent(topic)}&difficulty=${encodeURIComponent(difficulty)}`,
        { cache: "no-store" }
      );
      if (lbRes.ok) {
        const lbJson = (await lbRes.json()) as { leaderboard?: BioLeaderboardEntry[] };
        if (lbJson.leaderboard) setLeaderboard(lbJson.leaderboard);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const dilV1 =
    Number(c1) > 0 && Number(c2) >= 0 && Number(v2) >= 0 && Number.isFinite((Number(c2) * Number(v2)) / Number(c1))
      ? ((Number(c2) * Number(v2)) / Number(c1)).toFixed(2)
      : "—";
  const molarityVal =
    Number(liters) > 0 && Number.isFinite(Number(moles) / Number(liters))
      ? (Number(moles) / Number(liters)).toFixed(3)
      : "—";
  const bmiNum =
    Number(heightCm) > 0
      ? Number(weightKg) / Math.pow(Number(heightCm) / 100, 2)
      : 0;
  const bmiCat =
    bmiNum === 0
      ? "—"
      : bmiNum < 18.5
        ? "Underweight"
        : bmiNum < 25
          ? "Normal"
          : bmiNum < 30
            ? "Overweight"
            : "Obese";
  const pVal = Math.min(1, Math.max(0, Number(alleleP) || 0));
  const qVal = 1 - pVal;

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="computer-grid relative mb-8 overflow-hidden rounded-3xl border border-emerald-200/80 bg-gradient-to-br from-emerald-50/80 via-surface to-brand-50/60 p-6 sm:p-8 dark:border-emerald-800/70 dark:from-emerald-950/50 dark:via-surface dark:to-brand-950/40">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="max-w-2xl">
            <Badge
              variant="green"
              className="mb-3 font-mono text-[11px] uppercase tracking-wider"
            >
              <Microscope className="h-3.5 w-3.5" /> Bio Lab Simulator &amp; Case Detective
            </Badge>
            <h1 className="text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
              Bio <span className="gradient-text">Debug</span>
            </h1>
            <p className="mt-2 text-sm text-muted sm:text-base">
              Spot real-world biology and lab protocol errors across PCR, Punnett squares,
              food webs, enzyme graphs, buffer pH dilutions, and clinical diagnoses — and
              earn Profile Points!
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Link href="/bio-today">
                <Button size="sm" variant="outline" leftIcon={<Dna className="h-3.5 w-3.5" />}>
                  Bio Today News
                </Button>
              </Link>
              <Link href="/debug-today">
                <Button size="sm" variant="ghost">
                  Switch to Code Debug →
                </Button>
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Card className="p-3.5 text-center">
              <Beaker className="mx-auto h-5 w-5 text-emerald-500" />
              <p className="mt-1 text-xl font-extrabold text-foreground">{myPoints}</p>
              <p className="text-[11px] text-muted">Debug/Lab Pts</p>
            </Card>
            <Card className="p-3.5 text-center">
              <CheckCircle2 className="mx-auto h-5 w-5 text-brand-500" />
              <p className="mt-1 text-xl font-extrabold text-foreground">{mySolved}</p>
              <p className="text-[11px] text-muted">Solved</p>
            </Card>
            <Card className="p-3.5 text-center">
              <Flame className="mx-auto h-5 w-5 text-orange-500" />
              <p className="mt-1 text-xl font-extrabold text-foreground">{myStreak}</p>
              <p className="text-[11px] text-muted">Streak</p>
            </Card>
            <Card className="p-3.5 text-center">
              <Trophy className="mx-auto h-5 w-5 text-amber-500" />
              <p className="mt-1 text-xl font-extrabold text-foreground">{myTotal}</p>
              <p className="text-[11px] text-muted">Total Pts</p>
            </Card>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {TOPICS.map((t) => (
            <Button
              key={t}
              size="sm"
              variant={topic === t ? "primary" : "outline"}
              onClick={() => {
                setTopic(t);
                void loadCase(t, difficulty);
              }}
            >
              {BIO_DEBUG_TOPIC_LABELS[t]}
            </Button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <select
            value={difficulty}
            onChange={(e) => {
              const next = e.target.value as BioDebugDifficulty;
              setDifficulty(next);
              void loadCase(topic, next);
            }}
            aria-label="Select difficulty"
            className="rounded-xl border border-slate-300 bg-surface px-3 py-1.5 text-xs font-medium text-foreground dark:border-slate-700"
          >
            <option value="all">All Levels</option>
            <option value="easy">Easy (+15)</option>
            <option value="medium">Medium (+25)</option>
            <option value="hard">Hard (+40)</option>
          </select>
          <Button
            size="sm"
            variant="secondary"
            isLoading={loading}
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            onClick={() => void loadCase(topic, difficulty)}
          >
            New Bio Case
          </Button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Main Case Workbench */}
        <div className="lg:col-span-8">
          {!isSignedIn && (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
              <span>Sign in to save your Bio Lab Debug points to your Profile &amp; Leaderboard!</span>
              <Link href="/auth/student" className="font-bold underline">
                Sign In →
              </Link>
            </div>
          )}

          {challenge ? (
            <Card className="space-y-5 p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="mb-2 flex flex-wrap items-center gap-2">
                    <Badge variant="green">{BIO_DEBUG_TOPIC_LABELS[challenge.topic]}</Badge>
                    <Badge variant={DIFF_BADGE[challenge.difficulty]} className="capitalize">
                      {challenge.difficulty}
                    </Badge>
                    <Badge variant="outline" className="font-mono text-[11px]">
                      +{challenge.basePoints} base pts
                    </Badge>
                  </div>
                  <h2 className="text-xl font-bold text-foreground">{challenge.title}</h2>
                  <p className="mt-1 text-sm text-muted">{challenge.scenario}</p>
                </div>

                <Button
                  size="sm"
                  variant="outline"
                  disabled={showHint || Boolean(result)}
                  leftIcon={<Lightbulb className="h-3.5 w-3.5 text-amber-500" />}
                  onClick={() => setShowHint(true)}
                >
                  {showHint ? "Hint Shown" : "Show Hint (-10 bonus)"}
                </Button>
              </div>

              {showHint && (
                <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                  <strong>Lab Hint:</strong> {challenge.hint}
                </div>
              )}

              {/* Protocol / Case Sheet */}
              <div className="overflow-hidden rounded-2xl border border-emerald-900/60 bg-[#061311] text-emerald-50 shadow-inner">
                <div className="flex items-center justify-between border-b border-emerald-900/60 bg-[#0a1e1b] px-4 py-2 text-[11px] font-mono text-emerald-300">
                  <span className="flex items-center gap-2">
                    <Stethoscope className="h-3.5 w-3.5" />
                    lab_protocol.sheet
                  </span>
                  <span className="text-rose-400">Error on Line {challenge.errorLine}</span>
                </div>
                <div className="space-y-1 p-4 font-mono text-xs leading-relaxed sm:text-sm">
                  {challenge.protocolLines.map((line, i) => {
                    const lineNo = i + 1;
                    const isErr = lineNo === challenge.errorLine;
                    return (
                      <div
                        key={`${challenge.id}-${lineNo}`}
                        className={`flex gap-4 rounded px-2 py-1 ${
                          isErr
                            ? result?.solved
                              ? "bg-emerald-500/20 text-emerald-200"
                              : "bg-rose-500/20 text-rose-200"
                            : ""
                        }`}
                      >
                        <span className="w-5 shrink-0 select-none text-right text-emerald-600">
                          {lineNo}
                        </span>
                        <span>{isErr && result?.solved ? result.correctLine : line}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-xs dark:border-emerald-900 dark:bg-emerald-950/30">
                  <p className="font-mono font-bold uppercase text-emerald-700 dark:text-emerald-400">
                    Expected Lab Outcome
                  </p>
                  <p className="mt-1 text-foreground">{challenge.expectedResult}</p>
                </div>
                <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-3 text-xs dark:border-rose-900 dark:bg-rose-950/30">
                  <p className="font-mono font-bold uppercase text-rose-700 dark:text-rose-400">
                    Observed Error / Issue
                  </p>
                  <p className="mt-1 text-foreground">{challenge.actualResult}</p>
                </div>
              </div>

              {result ? (
                <div className="space-y-4 rounded-2xl border border-emerald-200 bg-emerald-50/60 p-5 dark:border-emerald-800 dark:bg-emerald-950/30">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      {result.solved ? (
                        <CheckCircle2 className="h-9 w-9 text-emerald-500" />
                      ) : (
                        <XCircle className="h-9 w-9 text-rose-500" />
                      )}
                      <div>
                        <h3 className="text-lg font-extrabold text-foreground">
                          {result.solved ? "Lab Error Diagnosed & Fixed!" : "Review the Lab Solution"}
                        </h3>
                        <p className="text-xs text-muted">
                          {result.saved
                            ? `Saved! Debug/Lab Points: ${myPoints} • Combined Total: ${myTotal}`
                            : result.message}
                        </p>
                      </div>
                    </div>
                    <Badge variant={result.solved ? "green" : "red"} className="font-mono text-sm">
                      +{result.pointsEarned} pts
                    </Badge>
                  </div>

                  <div className="rounded-xl bg-[#061311] p-3 font-mono text-xs text-emerald-300">
                    <span className="text-emerald-600">Correct Line {challenge.errorLine}: </span>
                    {result.correctLine}
                  </div>
                  <p className="text-xs text-foreground">{result.explanation}</p>

                  <div className="flex flex-wrap gap-3">
                    <Button
                      variant="primary"
                      leftIcon={<Play className="h-4 w-4" />}
                      onClick={() => void loadCase(topic, difficulty)}
                    >
                      Next Bio Case
                    </Button>
                    <Link href="/profile">
                      <Button variant="outline">View My Profile Points</Button>
                    </Link>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant={mode === "patch" ? "primary" : "outline"}
                      onClick={() => setMode("patch")}
                    >
                      Pick Diagnosis Fix
                    </Button>
                    <Button
                      size="sm"
                      variant={mode === "code" ? "purple" : "outline"}
                      onClick={() => setMode("code")}
                    >
                      Type Direct Fix (+10 bonus)
                    </Button>
                  </div>

                  {mode === "patch" ? (
                    <div className="grid gap-2.5">
                      {challenge.patchOptions.map((opt, idx) => {
                        const active = selectedOption === idx;
                        return (
                          <button
                            key={`${challenge.id}-opt-${idx}`}
                            type="button"
                            onClick={() => setSelectedOption(idx)}
                            className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-left text-xs transition-colors sm:text-sm ${
                              active
                                ? "border-emerald-500 bg-emerald-50 text-emerald-950 dark:bg-emerald-950/60 dark:text-emerald-200"
                                : "border-slate-200 bg-surface text-foreground hover:border-emerald-400 dark:border-slate-800"
                            }`}
                          >
                            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-surface-elevated font-mono font-bold">
                              {String.fromCharCode(65 + idx)}
                            </span>
                            <span>{opt}</span>
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <input
                      type="text"
                      value={editedText}
                      onChange={(e) => setEditedText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          void handleSubmit();
                        }
                      }}
                      className="w-full rounded-xl border border-emerald-500 bg-[#061311] px-4 py-3 font-mono text-sm text-emerald-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                      placeholder="Type the corrected line or numeric answer..."
                    />
                  )}

                  <div className="flex items-center justify-between gap-3">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => void loadCase(topic, difficulty)}
                    >
                      Skip Case →
                    </Button>
                    <Button
                      variant="primary"
                      size="sm"
                      isLoading={submitting}
                      leftIcon={<Play className="h-4 w-4" />}
                      onClick={handleSubmit}
                    >
                      Verify Fix &amp; Earn Points
                    </Button>
                  </div>
                </div>
              )}
            </Card>
          ) : (
            <Card className="p-10 text-center text-sm text-muted">
              Loading biology lab case...
            </Card>
          )}
        </div>

        {/* Right Sidebar: Interactive Lab Calculators + Leaderboard */}
        <div className="space-y-6 lg:col-span-4">
          <Card className="space-y-4 p-5">
            <h3 className="flex items-center gap-2 text-sm font-bold text-foreground">
              <Calculator className="h-4 w-4 text-emerald-500" />
              Interactive Bio Lab Calculators
            </h3>
            <div className="grid grid-cols-2 gap-1.5">
              {[
                { id: "dilution", label: "C₁V₁ = C₂V₂" },
                { id: "molarity", label: "Molarity" },
                { id: "bmi", label: "BMI" },
                { id: "hw", label: "Hardy-Weinberg" },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setCalcTab(t.id as typeof calcTab)}
                  className={`rounded-lg px-2 py-1.5 text-[11px] font-semibold transition-colors ${
                    calcTab === t.id
                      ? "bg-emerald-600 text-white"
                      : "bg-surface-elevated text-muted hover:text-foreground"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {calcTab === "dilution" && (
              <div className="space-y-2 text-xs">
                <div className="grid grid-cols-3 gap-2">
                  <label>
                    <span className="text-muted">C₁ (M)</span>
                    <input value={c1} onChange={(e) => setC1(e.target.value)} type="number" step="any" className="mt-0.5 w-full rounded-lg border border-slate-300 bg-background px-2 py-1 dark:border-slate-700" />
                  </label>
                  <label>
                    <span className="text-muted">C₂ (M)</span>
                    <input value={c2} onChange={(e) => setC2(e.target.value)} type="number" step="any" className="mt-0.5 w-full rounded-lg border border-slate-300 bg-background px-2 py-1 dark:border-slate-700" />
                  </label>
                  <label>
                    <span className="text-muted">V₂ (mL)</span>
                    <input value={v2} onChange={(e) => setV2(e.target.value)} type="number" step="any" className="mt-0.5 w-full rounded-lg border border-slate-300 bg-background px-2 py-1 dark:border-slate-700" />
                  </label>
                </div>
                <p className="rounded-lg bg-emerald-50 p-2 font-mono font-bold text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300">
                  V₁ = {dilV1} mL stock
                </p>
              </div>
            )}

            {calcTab === "molarity" && (
              <div className="space-y-2 text-xs">
                <div className="grid grid-cols-2 gap-2">
                  <label>
                    <span className="text-muted">Solute (mol)</span>
                    <input value={moles} onChange={(e) => setMoles(e.target.value)} type="number" step="any" className="mt-0.5 w-full rounded-lg border border-slate-300 bg-background px-2 py-1 dark:border-slate-700" />
                  </label>
                  <label>
                    <span className="text-muted">Volume (L)</span>
                    <input value={liters} onChange={(e) => setLiters(e.target.value)} type="number" step="any" className="mt-0.5 w-full rounded-lg border border-slate-300 bg-background px-2 py-1 dark:border-slate-700" />
                  </label>
                </div>
                <p className="rounded-lg bg-emerald-50 p-2 font-mono font-bold text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300">
                  M = {molarityVal} mol/L
                </p>
              </div>
            )}

            {calcTab === "bmi" && (
              <div className="space-y-2 text-xs">
                <div className="grid grid-cols-2 gap-2">
                  <label>
                    <span className="text-muted">Weight (kg)</span>
                    <input value={weightKg} onChange={(e) => setWeightKg(e.target.value)} type="number" step="any" className="mt-0.5 w-full rounded-lg border border-slate-300 bg-background px-2 py-1 dark:border-slate-700" />
                  </label>
                  <label>
                    <span className="text-muted">Height (cm)</span>
                    <input value={heightCm} onChange={(e) => setHeightCm(e.target.value)} type="number" step="any" className="mt-0.5 w-full rounded-lg border border-slate-300 bg-background px-2 py-1 dark:border-slate-700" />
                  </label>
                </div>
                <p className="rounded-lg bg-emerald-50 p-2 font-mono font-bold text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300">
                  BMI = {bmiNum > 0 ? bmiNum.toFixed(1) : "—"} ({bmiCat})
                </p>
              </div>
            )}

            {calcTab === "hw" && (
              <div className="space-y-2 text-xs">
                <label className="block">
                  <span className="text-muted">Dominant allele freq p (0 to 1)</span>
                  <input value={alleleP} onChange={(e) => setAlleleP(e.target.value)} type="number" min="0" max="1" step="0.05" className="mt-0.5 w-full rounded-lg border border-slate-300 bg-background px-2 py-1 dark:border-slate-700" />
                </label>
                <div className="rounded-lg bg-emerald-50 p-2 font-mono text-[11px] font-semibold text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300">
                  q = {qVal.toFixed(2)} &bull; p² = {(pVal * pVal).toFixed(3)} &bull; 2pq = {(2 * pVal * qVal).toFixed(3)} &bull; q² = {(qVal * qVal).toFixed(3)}
                </div>
              </div>
            )}
          </Card>

          <Card className="p-5">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-sm font-bold text-foreground">
                <Trophy className="h-4 w-4 text-amber-500" />
                Top Debug &amp; Lab Leaders
              </h3>
              <Badge variant="outline" className="font-mono text-[10px]">
                LIVE
              </Badge>
            </div>
            {leaderboard.length === 0 ? (
              <p className="text-xs text-muted">
                Solve the first bio lab error to claim #1!
              </p>
            ) : (
              <div className="space-y-2">
                {leaderboard.map((entry, idx) => (
                  <div
                    key={entry.id}
                    className="flex items-center justify-between rounded-xl border border-slate-200 p-2.5 text-xs dark:border-slate-800"
                  >
                    <span className="truncate font-semibold text-foreground">
                      #{idx + 1} {entry.full_name}
                    </span>
                    <Badge variant="green" className="font-mono">
                      {entry.debug_points} pts
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
