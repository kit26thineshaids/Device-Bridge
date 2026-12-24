"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  BrainCircuit,
  CheckCircle2,
  Clock,
  Code2,
  Copy,
  Flame,
  Lightbulb,
  Play,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Terminal,
  Trophy,
  XCircle,
} from "lucide-react";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { BrowserRunOutput } from "@/components/features/BrowserRunOutput";
import {
  appendSampleTestRunner,
  compareRunnerOutput,
  isBrowserRunnableLanguage,
  runCodeInBrowser,
  type BrowserRunResult,
} from "@/lib/runner/browser-runner";
import {
  SOLVE_LANGUAGE_EXT,
  SOLVE_LANGUAGE_LABELS,
  SOLVE_LEVEL_LABELS,
  getSolveRank,
  type ConcreteSolveLanguage,
  type ConcreteSolveLevel,
  type SolveEvaluation,
  type SolveLanguage,
  type SolveLevel,
  type SolveTestCase,
} from "@/lib/solve/problems";

interface ClientSolveProblem {
  id: string;
  language: ConcreteSolveLanguage;
  level: ConcreteSolveLevel;
  title: string;
  description: string;
  concepts: string[];
  estimatedMinutes: number;
  targetComplexity: string;
  constraints: string[];
  testCases: SolveTestCase[];
  starterCode: string;
  hint: string;
  aiClassificationNote: string;
  basePoints: number;
}

interface SolveLeaderboardEntry {
  id: string;
  full_name: string;
  role: string;
  solve_points: number;
  solve_completed: number;
  solve_streak: number;
  total_points: number;
}

interface SolveSubmitResult {
  saved: boolean;
  evaluation: SolveEvaluation;
  referenceSolution: string;
  pointsEarned: number;
  noHintBonus: number;
  streakBonus: number;
  message?: string;
  profileStats?: {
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
}

const LANGUAGES: SolveLanguage[] = [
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

const LEVELS: SolveLevel[] = [
  "all",
  "beginner",
  "intermediate",
  "advanced",
  "expert",
];

const LEVEL_BADGE: Record<
  ConcreteSolveLevel,
  "green" | "blue" | "amber" | "red"
> = {
  beginner: "green",
  intermediate: "blue",
  advanced: "amber",
  expert: "red",
};

export function SolveBridgeClient({
  isSignedIn,
  initialSolvePoints,
  initialSolveCompleted,
  initialSolveStreak,
  initialQuizPoints,
  initialDebugPoints,
}: {
  isSignedIn: boolean;
  initialSolvePoints: number;
  initialSolveCompleted: number;
  initialSolveStreak: number;
  initialQuizPoints: number;
  initialDebugPoints: number;
}) {
  const { toast } = useToast();
  const [language, setLanguage] = useState<SolveLanguage>("all");
  const [level, setLevel] = useState<SolveLevel>("all");
  const [problem, setProblem] = useState<ClientSolveProblem | null>(null);
  const [problemToken, setProblemToken] = useState("");
  const [generatorMode, setGeneratorMode] = useState<string>("procedural-ai");
  const [code, setCode] = useState("");
  const [showHint, setShowHint] = useState(false);
  const [showSolution, setShowSolution] = useState(false);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<SolveSubmitResult | null>(null);
  const [leaderboard, setLeaderboard] = useState<SolveLeaderboardEntry[]>([]);
  const [runResult, setRunResult] = useState<BrowserRunResult | null>(null);
  const [runningCode, setRunningCode] = useState(false);
  const [runnerStatus, setRunnerStatus] = useState<string | null>(null);

  const [myPoints, setMyPoints] = useState(initialSolvePoints);
  const [myCompleted, setMyCompleted] = useState(initialSolveCompleted);
  const [myStreak, setMyStreak] = useState(initialSolveStreak);
  const [myTotalPoints, setMyTotalPoints] = useState(
    initialQuizPoints + initialDebugPoints + initialSolvePoints
  );

  const loadProblem = async (
    targetLang: SolveLanguage = language,
    targetLevel: SolveLevel = level
  ) => {
    setLoading(true);
    setResult(null);
    setShowHint(false);
    setShowSolution(false);
    setRunResult(null);
    setRunnerStatus(null);
    try {
      const res = await fetch(
        `/api/solve?language=${encodeURIComponent(targetLang)}&level=${encodeURIComponent(targetLevel)}`,
        { cache: "no-store" }
      );
      const data = (await res.json()) as {
        generator?: string;
        problem?: ClientSolveProblem;
        problemToken?: string;
        leaderboard?: SolveLeaderboardEntry[];
      };
      if (data.problem && data.problemToken) {
        setProblem(data.problem);
        setProblemToken(data.problemToken);
        setCode(data.problem.starterCode);
        setGeneratorMode(data.generator ?? "procedural-ai");
      }
      if (data.leaderboard) {
        setLeaderboard(data.leaderboard);
      }
    } catch {
      toast({ type: "error", title: "Could not generate a coding problem." });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadProblem("all", "all");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSubmit = async () => {
    if (!problem || !problemToken) return;
    if (!code.trim()) {
      toast({ type: "error", title: "Write your code before submitting." });
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/solve/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          problemToken,
          code,
          usedAiHint: showHint,
        }),
      });
      const data = (await res.json()) as SolveSubmitResult & { error?: string };
      if (!res.ok) {
        toast({ type: "error", title: data.error ?? "Failed to evaluate submission." });
        return;
      }
      setResult(data);
      if (data.profileStats) {
        setMyPoints(data.profileStats.solvePoints);
        setMyCompleted(data.profileStats.solveCompleted);
        setMyStreak(data.profileStats.solveStreak);
        setMyTotalPoints(data.profileStats.totalPoints);
      }
      toast({
        type: data.evaluation.passed ? "success" : "info",
        title: data.evaluation.passed
          ? `Accepted! Score ${data.evaluation.score}/100 (+${data.pointsEarned} pts)`
          : `Score ${data.evaluation.score}/100 — Review AI Feedback`,
        description: data.saved
          ? "Saved to your Profile & Leaderboard."
          : "Sign in to save points to your Profile.",
      });
      const lbRes = await fetch(
        `/api/solve?language=${encodeURIComponent(language)}&level=${encodeURIComponent(level)}`,
        { cache: "no-store" }
      );
      if (lbRes.ok) {
        const lbJson = (await lbRes.json()) as {
          leaderboard?: SolveLeaderboardEntry[];
        };
        if (lbJson.leaderboard) setLeaderboard(lbJson.leaderboard);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Tab") {
      e.preventDefault();
      const target = e.currentTarget;
      const start = target.selectionStart;
      const end = target.selectionEnd;
      const next = code.slice(0, start) + "  " + code.slice(end);
      setCode(next);
      requestAnimationFrame(() => {
        target.selectionStart = target.selectionEnd = start + 2;
      });
    }
  };

  const handleRunInBrowser = async () => {
    if (!problem || !isBrowserRunnableLanguage(problem.language)) return;
    if (!code.trim()) {
      toast({ type: "error", title: "Write code before running." });
      return;
    }
    const runnable = appendSampleTestRunner(
      code,
      problem.language,
      problem.testCases[0]?.input
    );
    setRunningCode(true);
    setRunnerStatus(null);
    setRunResult(null);
    try {
      const output = await runCodeInBrowser(
        problem.language,
        runnable,
        (msg) => setRunnerStatus(msg)
      );
      setRunResult(output);
    } finally {
      setRunningCode(false);
      setRunnerStatus(null);
    }
  };

  const lineCount = Math.max(1, code.split("\n").length);
  const rank = getSolveRank(myPoints);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Hero Banner */}
      <div className="computer-grid relative mb-8 overflow-hidden rounded-3xl border border-brand-200/80 bg-gradient-to-br from-brand-50/80 via-surface to-accent-50/60 p-6 sm:p-8 dark:border-brand-800/70 dark:from-brand-950/60 dark:via-surface dark:to-accent-950/40">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="max-w-2xl">
            <Badge
              variant="purple"
              className="mb-3 font-mono text-[11px] uppercase tracking-wider"
            >
              <BrainCircuit className="h-3.5 w-3.5" /> Unlimited AI-Classified Coding Arena
            </Badge>
            <h1 className="text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
              Solve <span className="gradient-text">Bridge</span>
            </h1>
            <p className="mt-2 text-sm text-muted sm:text-base">
              Code <strong>unlimited</strong> programs across <strong>9 languages</strong>{" "}
              (Python, JavaScript, TypeScript, Java, C, C++, Go, Rust &amp; SQL) classified
              by AI level — Beginner, Intermediate, Advanced, and Expert.
            </p>
            <p className="mt-2 font-mono text-xs text-brand-600 dark:text-brand-400">
              Beginner +20 &bull; Intermediate +35 &bull; Advanced +55 &bull; Expert +80
              &bull; +10 no hint &bull; +20 every 3-streak
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Card className="p-3.5 text-center">
              <Code2 className="mx-auto h-5 w-5 text-accent-500" />
              <p className="mt-1 text-xl font-extrabold text-foreground">
                {myPoints}
              </p>
              <p className="text-[11px] text-muted">Solve Pts</p>
            </Card>
            <Card className="p-3.5 text-center">
              <CheckCircle2 className="mx-auto h-5 w-5 text-emerald-500" />
              <p className="mt-1 text-xl font-extrabold text-foreground">
                {myCompleted}
              </p>
              <p className="text-[11px] text-muted">Accepted</p>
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
      <div className="mb-6 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {LANGUAGES.map((lang) => (
            <Button
              key={lang}
              size="sm"
              variant={language === lang ? "primary" : "outline"}
              onClick={() => {
                setLanguage(lang);
                void loadProblem(lang, level);
              }}
            >
              {SOLVE_LANGUAGE_LABELS[lang]}
            </Button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={level}
            onChange={(e) => {
              const nextLvl = e.target.value as SolveLevel;
              setLevel(nextLvl);
              void loadProblem(language, nextLvl);
            }}
            aria-label="Select AI difficulty level"
            className="rounded-xl border border-slate-300 bg-surface px-3 py-1.5 text-xs font-medium text-foreground dark:border-slate-700"
          >
            {LEVELS.map((l) => (
              <option key={l} value={l}>
                {SOLVE_LEVEL_LABELS[l]}
              </option>
            ))}
          </select>
          <Button
            size="sm"
            variant="secondary"
            isLoading={loading}
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            onClick={() => void loadProblem(language, level)}
          >
            New Program
          </Button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Main Problem + Code IDE */}
        <div className="space-y-5 lg:col-span-8">
          {!isSignedIn && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
              <span>
                Sign in to save your Solve Bridge points to your Profile &amp;
                Leaderboard!
              </span>
              <Link href="/auth/student" className="font-bold underline">
                Sign In →
              </Link>
            </div>
          )}

          {problem ? (
            <>
              <Card className="space-y-4 p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="mb-2 flex flex-wrap items-center gap-2">
                      <Badge variant="blue" className="font-mono uppercase">
                        {SOLVE_LANGUAGE_LABELS[problem.language]}
                      </Badge>
                      <Badge
                        variant={LEVEL_BADGE[problem.level]}
                        className="capitalize"
                      >
                        <Sparkles className="h-3 w-3" /> AI Level: {problem.level}
                      </Badge>
                      <Badge variant="outline" className="font-mono text-[11px]">
                        <Clock className="h-3 w-3" /> ~{problem.estimatedMinutes} min
                      </Badge>
                      <Badge variant="purple" className="font-mono text-[11px]">
                        +{problem.basePoints} pts
                      </Badge>
                    </div>
                    <h2 className="text-xl font-bold text-foreground">
                      {problem.title}
                    </h2>
                  </div>

                  <Badge variant="outline" className="font-mono text-[10px] uppercase">
                    {generatorMode === "gemini-ai" ? "Gemini AI Problem" : "AI Engine"}
                  </Badge>
                </div>

                <p className="text-sm text-foreground">{problem.description}</p>

                <div className="rounded-xl border border-brand-200/70 bg-brand-50/50 px-4 py-2.5 text-xs text-brand-900 dark:border-brand-800/70 dark:bg-brand-950/40 dark:text-brand-200">
                  <strong>{problem.aiClassificationNote}</strong>
                  <span className="ml-2 font-mono text-[11px] opacity-80">
                    Target: {problem.targetComplexity}
                  </span>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {problem.concepts.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-lg bg-surface-elevated px-2.5 py-1 font-mono text-[11px] text-muted"
                    >
                      #{tag}
                    </span>
                  ))}
                </div>

                {/* Test Cases */}
                <div className="grid gap-3 sm:grid-cols-2">
                  {problem.testCases.map((tc, i) => (
                    <div
                      key={i}
                      className="rounded-xl border border-slate-200 bg-surface-elevated/60 p-3 font-mono text-xs dark:border-slate-800"
                    >
                      <p className="text-[10px] font-bold uppercase text-muted">
                        Example {i + 1}
                      </p>
                      <p className="mt-1 text-foreground">
                        <span className="text-brand-600 dark:text-brand-400">In:</span>{" "}
                        {tc.input}
                      </p>
                      <p className="text-foreground">
                        <span className="text-emerald-600 dark:text-emerald-400">Out:</span>{" "}
                        {tc.output}
                      </p>
                      {tc.explanation && (
                        <p className="mt-1 font-sans text-[11px] text-muted">
                          {tc.explanation}
                        </p>
                      )}
                    </div>
                  ))}
                </div>

                {problem.constraints.length > 0 && (
                  <div className="text-xs text-muted">
                    <strong className="text-foreground">Constraints:</strong>{" "}
                    {problem.constraints.join(" • ")}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={showHint}
                    leftIcon={<Lightbulb className="h-3.5 w-3.5 text-amber-500" />}
                    onClick={() => setShowHint(true)}
                  >
                    {showHint ? "AI Hint Shown" : "Show AI Hint (-10 bonus)"}
                  </Button>
                </div>

                {showHint && (
                  <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                    <strong>AI Hint:</strong> {problem.hint}
                  </div>
                )}
              </Card>

              {/* Code Editor */}
              <div className="overflow-hidden rounded-2xl border border-slate-800 bg-[#0b1120] shadow-lg">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-[#0f172a] px-4 py-2.5 text-xs font-mono text-slate-300">
                  <span className="flex items-center gap-2">
                    <Terminal className="h-3.5 w-3.5 text-sky-400" />
                    solution.{SOLVE_LANGUAGE_EXT[problem.language]}
                    <span className="text-slate-500">({lineCount} lines)</span>
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setCode(problem.starterCode)}
                      className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] text-slate-400 hover:bg-slate-800 hover:text-white"
                    >
                      <RotateCcw className="h-3 w-3" /> Reset
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard.writeText(code);
                        toast({ type: "info", title: "Code copied!" });
                      }}
                      className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] text-slate-400 hover:bg-slate-800 hover:text-white"
                    >
                      <Copy className="h-3 w-3" /> Copy
                    </button>
                  </div>
                </div>

                <textarea
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  onKeyDown={handleKeyDown}
                  spellCheck={false}
                  rows={12}
                  aria-label="Code editor"
                  className="w-full resize-y bg-[#0b1120] p-4 font-mono text-xs leading-relaxed text-sky-100 focus:outline-none sm:text-sm"
                  placeholder="Write your solution here..."
                />

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 bg-[#0f172a] px-4 py-3">
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-slate-300 hover:bg-slate-800 hover:text-white"
                    onClick={() => void loadProblem(language, level)}
                  >
                    Skip Problem →
                  </Button>
                  <div className="flex flex-wrap items-center gap-2">
                    {isBrowserRunnableLanguage(problem.language) && (
                      <Button
                        size="sm"
                        variant="secondary"
                        isLoading={runningCode}
                        leftIcon={<Terminal className="h-4 w-4" />}
                        onClick={() => void handleRunInBrowser()}
                      >
                        Run in Browser ({problem.language === "python" ? "WASM" : "JS"})
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="purple"
                      isLoading={submitting}
                      leftIcon={<Play className="h-4 w-4" />}
                      onClick={handleSubmit}
                    >
                      Submit &amp; AI Grade
                    </Button>
                  </div>
                </div>
              </div>

              {isBrowserRunnableLanguage(problem.language) ? (
                <BrowserRunOutput
                  result={runResult}
                  running={runningCode}
                  statusMessage={runnerStatus}
                  expectedOutput={problem.testCases[0]?.output}
                  outputMatched={
                    runResult && !runResult.error && problem.testCases[0]?.output
                      ? compareRunnerOutput(runResult.stdout, problem.testCases[0].output)
                      : runResult
                        ? false
                        : undefined
                  }
                />
              ) : (
                <p className="text-[11px] text-muted">
                  Live in-browser execution supports <strong>Python (Pyodide WASM)</strong> &amp;{" "}
                  <strong>JavaScript (Web Worker)</strong>. {SOLVE_LANGUAGE_LABELS[problem.language]} code
                  is graded by our AI Reviewer.
                </p>
              )}

              {/* AI Evaluation Result */}
              {result && (
                <Card className="space-y-4 border-brand-300 p-6 dark:border-brand-800">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      {result.evaluation.passed ? (
                        <CheckCircle2 className="h-9 w-9 text-emerald-500" />
                      ) : (
                        <XCircle className="h-9 w-9 text-rose-500" />
                      )}
                      <div>
                        <h3 className="text-lg font-extrabold text-foreground">
                          {result.evaluation.passed
                            ? "Solution Accepted!"
                            : "Needs Refinement — See AI Review"}
                        </h3>
                        <p className="text-xs text-muted">
                          AI Score: <strong>{result.evaluation.score}/100</strong>{" "}
                          &bull; Analyzer:{" "}
                          <span className="font-mono">
                            {result.evaluation.analyzer === "gemini-ai"
                              ? "Gemini AI"
                              : "Static AI Reviewer"}
                          </span>
                        </p>
                      </div>
                    </div>

                    <Badge
                      variant={result.evaluation.passed ? "green" : "red"}
                      className="font-mono text-sm"
                    >
                      +{result.pointsEarned} pts
                    </Badge>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-3 text-xs">
                    <div className="rounded-xl bg-surface-elevated p-3">
                      <p className="text-muted">AI Classified Level</p>
                      <p className="mt-0.5 font-bold capitalize text-foreground">
                        {result.evaluation.classifiedLevel}
                      </p>
                    </div>
                    <div className="rounded-xl bg-surface-elevated p-3">
                      <p className="text-muted">Time Complexity</p>
                      <p className="mt-0.5 font-mono font-bold text-foreground">
                        {result.evaluation.timeComplexity}
                      </p>
                    </div>
                    <div className="rounded-xl bg-surface-elevated p-3">
                      <p className="text-muted">Space Complexity</p>
                      <p className="mt-0.5 font-mono font-bold text-foreground">
                        {result.evaluation.spaceComplexity}
                      </p>
                    </div>
                  </div>

                  {result.saved && (
                    <p className="text-xs text-emerald-600 dark:text-emerald-400">
                      Saved! Rank: <strong>{rank.title}</strong> ({myPoints}{" "}
                      Solve pts &bull; {myTotalPoints} combined total pts)
                    </p>
                  )}

                  {result.evaluation.strengths.length > 0 && (
                    <div className="text-xs">
                      <p className="font-bold text-emerald-600 dark:text-emerald-400">
                        Strengths
                      </p>
                      <ul className="mt-1 list-disc space-y-1 pl-4 text-foreground">
                        {result.evaluation.strengths.map((s, i) => (
                          <li key={i}>{s}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {result.evaluation.feedback.length > 0 && (
                    <div className="text-xs">
                      <p className="font-bold text-foreground">AI Feedback</p>
                      <ul className="mt-1 list-disc space-y-1 pl-4 text-muted">
                        {result.evaluation.feedback.map((f, i) => (
                          <li key={i}>{f}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setShowSolution((prev) => !prev)}
                    >
                      {showSolution ? "Hide Reference Solution" : "View Reference Solution"}
                    </Button>
                    <Button
                      size="sm"
                      variant="primary"
                      leftIcon={<Play className="h-3.5 w-3.5" />}
                      onClick={() => void loadProblem(language, level)}
                    >
                      Next Unlimited Problem
                    </Button>
                    <Link href="/profile">
                      <Button size="sm" variant="secondary">
                        View My Profile Points
                      </Button>
                    </Link>
                  </div>

                  {showSolution && (
                    <pre className="overflow-x-auto rounded-xl bg-[#0b1120] p-4 font-mono text-xs text-emerald-300">
                      {result.referenceSolution}
                    </pre>
                  )}
                </Card>
              )}
            </>
          ) : (
            <Card className="p-10 text-center text-sm text-muted">
              AI is generating your coding challenge...
            </Card>
          )}
        </div>

        {/* Leaderboard Sidebar */}
        <div className="lg:col-span-4">
          <Card className="p-5">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-sm font-bold text-foreground">
                <Trophy className="h-4 w-4 text-amber-500" />
                Top Solve Bridge Coders
              </h3>
              <Badge variant="outline" className="font-mono text-[10px]">
                LIVE
              </Badge>
            </div>
            {leaderboard.length === 0 ? (
              <p className="text-xs text-muted">
                No accepted solutions yet — solve the first challenge to claim #1!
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
                          {entry.solve_completed} solved &bull; {entry.solve_streak} streak
                        </p>
                      </div>
                    </div>
                    <Badge variant="purple" className="font-mono">
                      {entry.solve_points} pts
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
