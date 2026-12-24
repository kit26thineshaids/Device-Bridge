"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Bug,
  CheckCircle2,
  Code2,
  Flame,
  Lightbulb,
  Play,
  RefreshCw,
  Terminal,
  Trophy,
  Wrench,
  XCircle,
} from "lucide-react";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { BrowserRunOutput } from "@/components/features/BrowserRunOutput";
import {
  buildProgramWithPatchedLine,
  compareRunnerOutput,
  isBrowserRunnableLanguage,
  runCodeInBrowser,
  type BrowserRunResult,
} from "@/lib/runner/browser-runner";
import {
  DEBUG_DIFFICULTY_LABELS,
  DEBUG_LANGUAGE_LABELS,
  getDebugRank,
  type ConcreteDebugDifficulty,
  type ConcreteDebugLanguage,
  type DebugDifficulty,
  type DebugLanguage,
  type DebugPointsBreakdown,
} from "@/lib/debug/challenges";

interface ClientChallenge {
  id: string;
  language: ConcreteDebugLanguage;
  difficulty: ConcreteDebugDifficulty;
  title: string;
  description: string;
  codeLines: string[];
  bugLine: number;
  buggyLineText: string;
  expectedOutput: string;
  actualOutput: string;
  hint: string;
  patchOptions: [string, string, string, string];
  pointsPreview: DebugPointsBreakdown;
}

interface DebugLeaderboardEntry {
  id: string;
  full_name: string;
  role: string;
  debug_points: number;
  debug_solved: number;
  debug_streak: number;
  quiz_points: number;
  total_points: number;
}

interface DebugResult {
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

const LANGUAGES: DebugLanguage[] = [
  "all",
  "python",
  "javascript",
  "c",
  "java",
  "sql",
];

const DIFFICULTIES: DebugDifficulty[] = ["all", "easy", "medium", "hard"];

const DIFF_BADGE_VARIANT: Record<
  ConcreteDebugDifficulty,
  "green" | "amber" | "red"
> = {
  easy: "green",
  medium: "amber",
  hard: "red",
};

export function DebugTodayClient({
  isSignedIn,
  initialDebugPoints,
  initialDebugSolved,
  initialDebugStreak,
  initialQuizPoints,
}: {
  isSignedIn: boolean;
  initialDebugPoints: number;
  initialDebugSolved: number;
  initialDebugStreak: number;
  initialQuizPoints: number;
}) {
  const { toast } = useToast();
  const [language, setLanguage] = useState<DebugLanguage>("all");
  const [difficulty, setDifficulty] = useState<DebugDifficulty>("all");
  const [challenge, setChallenge] = useState<ClientChallenge | null>(null);
  const [challengeToken, setChallengeToken] = useState("");
  const [mode, setMode] = useState<"code" | "patch">("code");
  const [editedLine, setEditedLine] = useState("");
  const [selectedOption, setSelectedOption] = useState<number>(-1);
  const [showHint, setShowHint] = useState(false);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<DebugResult | null>(null);
  const [leaderboard, setLeaderboard] = useState<DebugLeaderboardEntry[]>([]);
  const [runResult, setRunResult] = useState<BrowserRunResult | null>(null);
  const [runningCode, setRunningCode] = useState(false);
  const [runnerStatus, setRunnerStatus] = useState<string | null>(null);

  const [myPoints, setMyPoints] = useState(initialDebugPoints);
  const [mySolved, setMySolved] = useState(initialDebugSolved);
  const [myStreak, setMyStreak] = useState(initialDebugStreak);
  const [myTotalPoints, setMyTotalPoints] = useState(
    initialDebugPoints + initialQuizPoints
  );

  const loadChallenge = async (
    targetLang: DebugLanguage = language,
    targetDiff: DebugDifficulty = difficulty
  ) => {
    setLoading(true);
    setResult(null);
    setShowHint(false);
    setSelectedOption(-1);
    setRunResult(null);
    setRunnerStatus(null);
    try {
      const res = await fetch(
        `/api/debug?language=${encodeURIComponent(targetLang)}&difficulty=${encodeURIComponent(targetDiff)}`,
        { cache: "no-store" }
      );
      const data = (await res.json()) as {
        challenge?: ClientChallenge;
        challengeToken?: string;
        leaderboard?: DebugLeaderboardEntry[];
      };
      if (data.challenge && data.challengeToken) {
        setChallenge(data.challenge);
        setChallengeToken(data.challengeToken);
        setEditedLine(data.challenge.buggyLineText);
      }
      if (data.leaderboard) {
        setLeaderboard(data.leaderboard);
      }
    } catch {
      toast({ type: "error", title: "Could not load debug challenge." });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadChallenge("all", "all");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSubmit = async () => {
    if (!challenge || !challengeToken) return;
    if (mode === "code" && !editedLine.trim()) {
      toast({ type: "error", title: "Enter your fixed code line first." });
      return;
    }
    if (mode === "patch" && selectedOption < 0) {
      toast({ type: "error", title: "Pick one of the patch options first." });
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/debug/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          challengeToken,
          mode,
          submittedLine: mode === "code" ? editedLine : undefined,
          selectedOptionIndex: mode === "patch" ? selectedOption : undefined,
          usedHint: showHint,
        }),
      });
      const data = (await res.json()) as DebugResult & { error?: string };
      if (!res.ok) {
        toast({ type: "error", title: data.error ?? "Failed to verify fix." });
        return;
      }
      setResult(data);
      if (data.profileStats) {
        setMyPoints(data.profileStats.debugPoints);
        setMySolved(data.profileStats.debugSolved);
        setMyStreak(data.profileStats.debugStreak);
        setMyTotalPoints(data.profileStats.totalPoints);
      }
      toast({
        type: data.solved ? "success" : "info",
        title: data.solved
          ? `Bug Fixed! +${data.pointsEarned} pts`
          : "Not quite — review the fix & try the next program!",
        description: data.saved
          ? "Saved to your Profile points."
          : "Sign in to save points to your Profile.",
      });
      // Refresh leaderboard quietly
      const lbRes = await fetch(
        `/api/debug?language=${encodeURIComponent(language)}&difficulty=${encodeURIComponent(difficulty)}`,
        { cache: "no-store" }
      );
      if (lbRes.ok) {
        const lbJson = (await lbRes.json()) as {
          leaderboard?: DebugLeaderboardEntry[];
        };
        if (lbJson.leaderboard) setLeaderboard(lbJson.leaderboard);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleRunInBrowser = async () => {
    if (!challenge || !isBrowserRunnableLanguage(challenge.language)) return;
    const candidateLine =
      mode === "code"
        ? editedLine
        : selectedOption >= 0
          ? challenge.patchOptions[selectedOption]
          : challenge.buggyLineText;
    const fullProgram = buildProgramWithPatchedLine(
      challenge.codeLines,
      challenge.bugLine,
      candidateLine
    );

    setRunningCode(true);
    setRunnerStatus(null);
    setRunResult(null);
    try {
      const output = await runCodeInBrowser(
        challenge.language,
        fullProgram,
        (msg) => setRunnerStatus(msg)
      );
      setRunResult(output);
    } finally {
      setRunningCode(false);
      setRunnerStatus(null);
    }
  };

  const rank = getDebugRank(myPoints);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Header Banner */}
      <div className="computer-grid relative mb-8 overflow-hidden rounded-3xl border border-brand-200/80 bg-gradient-to-br from-brand-50/80 via-surface to-accent-50/60 p-6 sm:p-8 dark:border-brand-800/70 dark:from-brand-950/60 dark:via-surface dark:to-accent-950/40">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="max-w-2xl">
            <Badge
              variant="blue"
              className="mb-3 font-mono text-[11px] uppercase tracking-wider"
            >
              <Bug className="h-3.5 w-3.5" /> Unlimited Live Debugging Arena
            </Badge>
            <h1 className="text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
              Debug <span className="gradient-text">Today</span>
            </h1>
            <p className="mt-2 text-sm text-muted sm:text-base">
              Hunt real bugs across <strong>unlimited</strong> generated Python,
              JavaScript, C, Java, and SQL programs. Fix the buggy line directly
              for bonus points or choose the right patch!
            </p>
            <p className="mt-2 font-mono text-xs text-brand-600 dark:text-brand-400">
              Easy +15 &bull; Medium +25 &bull; Hard +40 &bull; +10 direct code
              fix &bull; +10 no hint &bull; +15 every 3-streak
            </p>
            <div className="mt-3">
              <Link href="/bio-debug">
                <Button size="sm" variant="outline">
                  Biology Student? Try Bio Lab Debug →
                </Button>
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Card className="p-3.5 text-center">
              <Bug className="mx-auto h-5 w-5 text-brand-500" />
              <p className="mt-1 text-xl font-extrabold text-foreground">
                {myPoints}
              </p>
              <p className="text-[11px] text-muted">Debug Pts</p>
            </Card>
            <Card className="p-3.5 text-center">
              <CheckCircle2 className="mx-auto h-5 w-5 text-emerald-500" />
              <p className="mt-1 text-xl font-extrabold text-foreground">
                {mySolved}
              </p>
              <p className="text-[11px] text-muted">Fixed</p>
            </Card>
            <Card className="p-3.5 text-center">
              <Flame className="mx-auto h-5 w-5 text-orange-500" />
              <p className="mt-1 text-xl font-extrabold text-foreground">
                {myStreak}
              </p>
              <p className="text-[11px] text-muted">Streak</p>
            </Card>
            <Card className="p-3.5 text-center">
              <Trophy className="mx-auto h-5 w-5 text-amber-500" />
              <p className="mt-1 text-xl font-extrabold text-foreground">
                {myTotalPoints}
              </p>
              <p className="text-[11px] text-muted">Total Pts</p>
            </Card>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {LANGUAGES.map((lang) => (
            <Button
              key={lang}
              size="sm"
              variant={language === lang ? "primary" : "outline"}
              onClick={() => {
                setLanguage(lang);
                void loadChallenge(lang, difficulty);
              }}
            >
              {DEBUG_LANGUAGE_LABELS[lang]}
            </Button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={difficulty}
            onChange={(e) => {
              const nextDiff = e.target.value as DebugDifficulty;
              setDifficulty(nextDiff);
              void loadChallenge(language, nextDiff);
            }}
            aria-label="Select difficulty"
            className="rounded-xl border border-slate-300 bg-surface px-3 py-1.5 text-xs font-medium text-foreground dark:border-slate-700"
          >
            {DIFFICULTIES.map((d) => (
              <option key={d} value={d}>
                {DEBUG_DIFFICULTY_LABELS[d]}
              </option>
            ))}
          </select>
          <Button
            size="sm"
            variant="secondary"
            isLoading={loading}
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            onClick={() => void loadChallenge(language, difficulty)}
          >
            New Program
          </Button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Main Debug Workbench */}
        <div className="lg:col-span-8">
          {!isSignedIn && (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
              <span>
                Sign in to save your Debug Today points to your Profile &amp;
                Leaderboard!
              </span>
              <Link href="/auth/student" className="font-bold underline">
                Sign In →
              </Link>
            </div>
          )}

          {challenge ? (
            <Card className="space-y-5 p-6">
              {/* Challenge Title & Meta */}
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="mb-2 flex flex-wrap items-center gap-2">
                    <Badge variant="purple" className="font-mono uppercase">
                      {DEBUG_LANGUAGE_LABELS[challenge.language]}
                    </Badge>
                    <Badge
                      variant={DIFF_BADGE_VARIANT[challenge.difficulty]}
                      className="capitalize"
                    >
                      {challenge.difficulty}
                    </Badge>
                    <Badge variant="outline" className="font-mono text-[11px]">
                      Up to +{challenge.pointsPreview.maxPoints} pts
                    </Badge>
                  </div>
                  <h2 className="text-xl font-bold text-foreground">
                    {challenge.title}
                  </h2>
                  <p className="mt-1 text-sm text-muted">
                    {challenge.description}
                  </p>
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
                  <strong>Hint:</strong> {challenge.hint}
                </div>
              )}

              {/* Terminal / Code Editor View */}
              <div className="overflow-hidden rounded-2xl border border-slate-800 bg-[#0b1120] text-slate-100 shadow-inner">
                <div className="flex items-center justify-between border-b border-slate-800 bg-[#0f172a] px-4 py-2 text-[11px] font-mono text-slate-400">
                  <span className="flex items-center gap-2">
                    <Terminal className="h-3.5 w-3.5 text-sky-400" />
                    debug_challenge.
                    {challenge.language === "python"
                      ? "py"
                      : challenge.language === "javascript"
                        ? "js"
                        : challenge.language === "sql"
                          ? "sql"
                          : challenge.language}
                  </span>
                  <span className="text-rose-400">
                    Bug on Line {challenge.bugLine}
                  </span>
                </div>
                <pre className="overflow-x-auto p-4 font-mono text-xs leading-relaxed sm:text-sm">
                  {challenge.codeLines.map((line, i) => {
                    const lineNo = i + 1;
                    const isBug = lineNo === challenge.bugLine;
                    return (
                      <div
                        key={`${challenge.id}-${lineNo}`}
                        className={`flex gap-4 rounded px-2 py-0.5 ${
                          isBug
                            ? result?.solved
                              ? "bg-emerald-500/15 text-emerald-200"
                              : "bg-rose-500/15 text-rose-200"
                            : ""
                        }`}
                      >
                        <span className="w-5 shrink-0 select-none text-right text-slate-500">
                          {lineNo}
                        </span>
                        <code className="whitespace-pre">
                          {isBug && result?.solved ? result.correctLine : line}
                        </code>
                      </div>
                    );
                  })}
                </pre>
              </div>

              {/* Expected vs Actual Output */}
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-xs dark:border-emerald-900 dark:bg-emerald-950/30">
                  <p className="font-mono font-bold uppercase text-emerald-700 dark:text-emerald-400">
                    Expected Output
                  </p>
                  <pre className="mt-1 whitespace-pre-wrap font-mono text-foreground">
                    {challenge.expectedOutput}
                  </pre>
                </div>
                <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-3 text-xs dark:border-rose-900 dark:bg-rose-950/30">
                  <p className="font-mono font-bold uppercase text-rose-700 dark:text-rose-400">
                    Current Buggy Output
                  </p>
                  <pre className="mt-1 whitespace-pre-wrap font-mono text-foreground">
                    {challenge.actualOutput}
                  </pre>
                </div>
              </div>

              {/* Solve Mode Toggle & Inputs OR Result */}
              {result ? (
                <div className="space-y-4 rounded-2xl border border-brand-200 bg-brand-50/60 p-5 dark:border-brand-800 dark:bg-brand-950/40">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      {result.solved ? (
                        <CheckCircle2 className="h-9 w-9 text-emerald-500" />
                      ) : (
                        <XCircle className="h-9 w-9 text-rose-500" />
                      )}
                      <div>
                        <h3 className="text-lg font-extrabold text-foreground">
                          {result.solved
                            ? "Bug Fixed Successfully!"
                            : "Fix Didn't Match — Learn & Retry!"}
                        </h3>
                        <p className="text-xs text-muted">
                          {result.saved ? (
                            <>
                              Rank: <strong>{rank.title}</strong> ({myPoints}{" "}
                              debug pts &bull; {myTotalPoints} total pts)
                            </>
                          ) : (
                            result.message
                          )}
                        </p>
                      </div>
                    </div>
                    <Badge
                      variant={result.solved ? "green" : "red"}
                      className="font-mono text-sm"
                    >
                      +{result.pointsEarned} pts
                    </Badge>
                  </div>

                  {result.solved && (
                    <div className="flex flex-wrap gap-2 text-[11px] font-mono">
                      <Badge variant="blue">
                        Base +{challenge.pointsPreview.basePoints}
                      </Badge>
                      {result.noHintBonus > 0 && (
                        <Badge variant="green">
                          No Hint +{result.noHintBonus}
                        </Badge>
                      )}
                      {result.codeBonus > 0 && (
                        <Badge variant="purple">
                          Direct Code Fix +{result.codeBonus}
                        </Badge>
                      )}
                      {result.streakBonus > 0 && (
                        <Badge variant="amber">
                          3-Streak Bonus +{result.streakBonus}
                        </Badge>
                      )}
                    </div>
                  )}

                  <div className="rounded-xl bg-[#0b1120] p-3 font-mono text-xs text-emerald-300">
                    <span className="text-slate-400">
                      Canonical Line {challenge.bugLine} Fix:{" "}
                    </span>
                    {result.correctLine}
                  </div>
                  <p className="text-xs text-foreground">{result.explanation}</p>

                  <div className="flex flex-wrap gap-3">
                    <Button
                      variant="primary"
                      leftIcon={<Play className="h-4 w-4" />}
                      onClick={() => void loadChallenge(language, difficulty)}
                    >
                      Next Unlimited Program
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
                      variant={mode === "code" ? "primary" : "outline"}
                      leftIcon={<Code2 className="h-3.5 w-3.5" />}
                      onClick={() => setMode("code")}
                    >
                      Edit Line {challenge.bugLine} Directly (+10 bonus)
                    </Button>
                    <Button
                      size="sm"
                      variant={mode === "patch" ? "purple" : "outline"}
                      leftIcon={<Wrench className="h-3.5 w-3.5" />}
                      onClick={() => setMode("patch")}
                    >
                      Pick Quick Patch
                    </Button>
                  </div>

                  {mode === "code" ? (
                    <div className="space-y-2">
                      <label className="block text-xs font-semibold text-foreground">
                        Replace Line {challenge.bugLine} with your fix:
                      </label>
                      <input
                        type="text"
                        value={editedLine}
                        onChange={(e) => setEditedLine(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            void handleSubmit();
                          }
                        }}
                        spellCheck={false}
                        className="w-full rounded-xl border border-brand-400 bg-[#0b1120] px-4 py-3 font-mono text-sm text-sky-200 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/40"
                        placeholder="Type the corrected code line..."
                      />
                    </div>
                  ) : (
                    <div className="grid gap-2.5">
                      {challenge.patchOptions.map((opt, idx) => {
                        const active = selectedOption === idx;
                        return (
                          <button
                            key={`${challenge.id}-opt-${idx}`}
                            type="button"
                            onClick={() => setSelectedOption(idx)}
                            className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-left font-mono text-xs transition-colors sm:text-sm ${
                              active
                                ? "border-brand-500 bg-brand-50 text-brand-900 dark:bg-brand-950/70 dark:text-brand-200"
                                : "border-slate-200 bg-surface text-foreground hover:border-brand-400 dark:border-slate-800"
                            }`}
                          >
                            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-surface-elevated font-bold">
                              {String.fromCharCode(65 + idx)}
                            </span>
                            <code className="break-all">{opt.trim()}</code>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => void loadChallenge(language, difficulty)}
                    >
                      Skip Program →
                    </Button>
                    <div className="flex flex-wrap items-center gap-2">
                      {isBrowserRunnableLanguage(challenge.language) && (
                        <Button
                          variant="secondary"
                          size="sm"
                          isLoading={runningCode}
                          leftIcon={<Terminal className="h-4 w-4" />}
                          onClick={() => void handleRunInBrowser()}
                        >
                          Run in Browser ({challenge.language === "python" ? "WASM" : "JS"})
                        </Button>
                      )}
                      <Button
                        variant="purple"
                        size="sm"
                        isLoading={submitting}
                        leftIcon={<Play className="h-4 w-4" />}
                        onClick={handleSubmit}
                      >
                        Verify Fix &amp; Claim Points
                      </Button>
                    </div>
                  </div>

                  {isBrowserRunnableLanguage(challenge.language) ? (
                    <BrowserRunOutput
                      result={runResult}
                      running={runningCode}
                      statusMessage={runnerStatus}
                      expectedOutput={challenge.expectedOutput}
                      outputMatched={
                        runResult && !runResult.error
                          ? compareRunnerOutput(runResult.stdout, challenge.expectedOutput)
                          : runResult
                            ? false
                            : undefined
                      }
                    />
                  ) : (
                    <p className="text-[11px] text-muted">
                      Tip: Live in-browser execution runs for <strong>Python (Pyodide WASM)</strong> &amp;{" "}
                      <strong>JavaScript (Web Worker)</strong>. C, Java, and SQL fixes are verified server-side.
                    </p>
                  )}
                </div>
              )}
            </Card>
          ) : (
            <Card className="p-10 text-center text-sm text-muted">
              Generating a fresh buggy program...
            </Card>
          )}
        </div>

        {/* Leaderboard Sidebar */}
        <div className="lg:col-span-4">
          <Card className="p-5">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-sm font-bold text-foreground">
                <Trophy className="h-4 w-4 text-amber-500" />
                Top Debug Leaderboard
              </h3>
              <Badge variant="outline" className="font-mono text-[10px]">
                LIVE
              </Badge>
            </div>
            {leaderboard.length === 0 ? (
              <p className="text-xs text-muted">
                No bugs squashed yet — solve the first program to claim #1!
              </p>
            ) : (
              <div className="space-y-2.5">
                {leaderboard.map((entry, idx) => (
                  <div
                    key={entry.id}
                    className="flex items-center justify-between rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-800"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-surface-elevated font-mono font-bold text-foreground">
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-foreground">
                          {entry.full_name}
                        </p>
                        <p className="text-[11px] text-muted">
                          {entry.debug_solved} fixed &bull;{" "}
                          {entry.debug_streak} streak
                        </p>
                      </div>
                    </div>
                    <Badge variant="blue" className="font-mono">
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
