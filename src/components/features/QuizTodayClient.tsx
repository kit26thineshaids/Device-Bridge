"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Award,
  CheckCircle2,
  Flame,
  Play,
  RefreshCw,
  Sparkles,
  Trophy,
  XCircle,
} from "lucide-react";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { getQuizRank, type QuizCategory } from "@/lib/quiz/questions";

interface ClientQuestion {
  id: string;
  category: Exclude<QuizCategory, "all">;
  question: string;
  options: [string, string, string, string];
  explanation: string;
}

interface LeaderboardEntry {
  id: string;
  full_name: string;
  role: string;
  quiz_points: number;
  quiz_wins: number;
  quiz_streak: number;
}

interface QuizResult {
  saved: boolean;
  correct: number;
  total: number;
  correctAnswers: number[];
  won: boolean;
  pointsEarned: number;
  message?: string;
  profileStats?: {
    pointsEarned: number;
    won: boolean;
    quizPoints: number;
    quizWins: number;
    quizAttempted: number;
    quizStreak: number;
  };
}

const CATEGORIES: Array<{ id: QuizCategory; label: string }> = [
  { id: "all", label: "All Topics" },
  { id: "hardware", label: "Hardware" },
  { id: "coding", label: "Coding" },
  { id: "networking", label: "Networking" },
  { id: "security", label: "Security" },
  { id: "ai", label: "AI & Data" },
  { id: "sustainability", label: "Green Tech / SDGs" },
];

export function QuizTodayClient({
  isSignedIn,
  initialPoints,
  initialWins,
  initialStreak,
}: {
  isSignedIn: boolean;
  initialPoints: number;
  initialWins: number;
  initialStreak: number;
}) {
  const { toast } = useToast();
  const [category, setCategory] = useState<QuizCategory>("all");
  const [count, setCount] = useState<number>(10);
  const [questions, setQuestions] = useState<ClientQuestion[]>([]);
  const [answerToken, setAnswerToken] = useState<string>("");
  const [selected, setSelected] = useState<number[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<QuizResult | null>(null);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [myPoints, setMyPoints] = useState(initialPoints);
  const [myWins, setMyWins] = useState(initialWins);
  const [myStreak, setMyStreak] = useState(initialStreak);

  const loadQuiz = async (targetCat: QuizCategory = category, targetCount: number = count) => {
    setLoading(true);
    setResult(null);
    setCurrentIdx(0);
    try {
      const res = await fetch(
        `/api/quiz?category=${encodeURIComponent(targetCat)}&count=${targetCount}`,
        { cache: "no-store" }
      );
      const data = (await res.json()) as {
        questions?: ClientQuestion[];
        answerToken?: string;
        leaderboard?: LeaderboardEntry[];
      };
      if (data.questions && data.answerToken) {
        setQuestions(data.questions);
        setAnswerToken(data.answerToken);
        setSelected(new Array(data.questions.length).fill(-1));
      }
      if (data.leaderboard) {
        setLeaderboard(data.leaderboard);
      }
    } catch {
      toast({ type: "error", title: "Could not load quiz questions." });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadQuiz("all", 10);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSelect = (optionIdx: number) => {
    if (result) return;
    setSelected((prev) => {
      const next = [...prev];
      next[currentIdx] = optionIdx;
      return next;
    });
  };

  const handleSubmit = async () => {
    setSubmitting(true);
    try {
      const res = await fetch("/api/quiz/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          answerToken,
          selectedIndices: selected,
        }),
      });
      const data = (await res.json()) as QuizResult & { error?: string };
      if (!res.ok) {
        toast({ type: "error", title: data.error ?? "Failed to submit quiz." });
        return;
      }
      setResult(data);
      if (data.profileStats) {
        setMyPoints(data.profileStats.quizPoints);
        setMyWins(data.profileStats.quizWins);
        setMyStreak(data.profileStats.quizStreak);
      }
      toast({
        type: data.won ? "success" : "info",
        title: data.won
          ? `Quiz Won! +${data.pointsEarned} pts`
          : `Score: ${data.correct}/${data.total} (+${data.pointsEarned} pts)`,
        description: data.saved
          ? "Points saved to your Profile!"
          : "Sign in to save points to your Profile.",
      });
      // Refresh leaderboard quietly
      const lbRes = await fetch(`/api/quiz?category=${category}&count=5`, { cache: "no-store" });
      if (lbRes.ok) {
        const lbJson = (await lbRes.json()) as { leaderboard?: LeaderboardEntry[] };
        if (lbJson.leaderboard) setLeaderboard(lbJson.leaderboard);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const currentQuestion = questions[currentIdx];
  const answeredCount = selected.filter((s) => s !== -1).length;
  const rank = getQuizRank(myPoints);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="computer-grid relative mb-8 overflow-hidden rounded-3xl border border-brand-200/80 bg-gradient-to-br from-brand-50/80 via-surface to-accent-50/60 p-6 sm:p-8 dark:border-brand-800/70 dark:from-brand-950/60 dark:via-surface dark:to-accent-950/40">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="max-w-2xl">
            <Badge variant="purple" className="mb-3 font-mono text-[11px] uppercase tracking-wider">
              <Sparkles className="h-3.5 w-3.5" /> 100,000+ Unique Tech Questions
            </Badge>
            <h1 className="text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
              Quiz <span className="gradient-text">Today</span>
            </h1>
            <p className="mt-2 text-sm text-muted sm:text-base">
              Sharpen your computer hardware, coding, networking, cybersecurity, AI, and green
              computing skills. Score <strong>60%+</strong> to win the quiz and earn profile points!
            </p>
            <p className="mt-2 font-mono text-xs text-brand-600 dark:text-brand-400">
              +10 pts/correct &bull; +25 win bonus &bull; +15 perfect bonus
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <Card className="p-3.5 text-center">
              <Trophy className="mx-auto h-5 w-5 text-amber-500" />
              <p className="mt-1 text-xl font-extrabold text-foreground">{myPoints}</p>
              <p className="text-[11px] text-muted">Points</p>
            </Card>
            <Card className="p-3.5 text-center">
              <Award className="mx-auto h-5 w-5 text-brand-500" />
              <p className="mt-1 text-xl font-extrabold text-foreground">{myWins}</p>
              <p className="text-[11px] text-muted">Wins</p>
            </Card>
            <Card className="p-3.5 text-center">
              <Flame className="mx-auto h-5 w-5 text-orange-500" />
              <p className="mt-1 text-xl font-extrabold text-foreground">{myStreak}</p>
              <p className="text-[11px] text-muted">Streak</p>
            </Card>
          </div>
        </div>
      </div>

      {/* Category & Length Controls */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map((c) => (
            <Button
              key={c.id}
              size="sm"
              variant={category === c.id ? "primary" : "outline"}
              onClick={() => {
                setCategory(c.id);
                void loadQuiz(c.id, count);
              }}
            >
              {c.label}
            </Button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <select
            value={count}
            onChange={(e) => {
              const nextCount = Number(e.target.value);
              setCount(nextCount);
              void loadQuiz(category, nextCount);
            }}
            className="rounded-xl border border-slate-300 bg-surface px-3 py-1.5 text-xs font-medium text-foreground dark:border-slate-700"
          >
            <option value={5}>5 Questions</option>
            <option value={10}>10 Questions</option>
            <option value={15}>15 Questions</option>
          </select>
          <Button
            size="sm"
            variant="secondary"
            isLoading={loading}
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            onClick={() => void loadQuiz(category, count)}
          >
            New Quiz
          </Button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Quiz Arena */}
        <div className="lg:col-span-8">
          {!isSignedIn && (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
              <span>Sign in to save your earned quiz points to your Profile &amp; Leaderboard!</span>
              <Link href="/auth/student" className="font-bold underline">
                Sign In →
              </Link>
            </div>
          )}

          {result ? (
            <Card className="space-y-6 p-6">
              <div className="rounded-2xl border border-brand-200 bg-brand-50/70 p-6 text-center dark:border-brand-800 dark:bg-brand-950/50">
                <Trophy
                  className={`mx-auto h-12 w-12 ${
                    result.won ? "text-amber-500" : "text-muted"
                  }`}
                />
                <h2 className="mt-2 text-2xl font-extrabold text-foreground">
                  {result.won ? "Quiz Won!" : "Good Try — Keep Practicing!"}
                </h2>
                <p className="mt-1 text-sm text-muted">
                  You scored <strong>{result.correct}</strong> out of{" "}
                  <strong>{result.total}</strong> ({Math.round((result.correct / result.total) * 100)}%)
                </p>
                <div className="mt-4 inline-flex items-center gap-2 rounded-full bg-brand-600 px-4 py-1.5 text-sm font-bold text-white">
                  +{result.pointsEarned} Profile Points
                </div>
                {result.saved && (
                  <p className="mt-2 text-xs text-emerald-600 dark:text-emerald-400">
                    Saved! Current Rank: <strong>{rank.title}</strong> ({myPoints} pts)
                  </p>
                )}
              </div>

              <div className="space-y-3">
                <h3 className="text-sm font-bold text-foreground">Answer Review</h3>
                {questions.map((q, idx) => {
                  const picked = selected[idx];
                  const right = result.correctAnswers[idx];
                  const isCorrect = picked === right;
                  return (
                    <div
                      key={q.id}
                      className="rounded-xl border border-slate-200 p-4 text-xs dark:border-slate-800"
                    >
                      <div className="flex items-start gap-2">
                        {isCorrect ? (
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                        ) : (
                          <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
                        )}
                        <div>
                          <p className="font-semibold text-foreground">
                            {idx + 1}. {q.question}
                          </p>
                          <p className="mt-1 text-muted">
                            Correct answer:{" "}
                            <strong className="text-emerald-600 dark:text-emerald-400">
                              {q.options[right]}
                            </strong>
                            {!isCorrect && picked >= 0 && (
                              <> &bull; You picked: <span className="text-rose-500">{q.options[picked]}</span></>
                            )}
                          </p>
                          <p className="mt-1 text-muted">{q.explanation}</p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap gap-3">
                <Button
                  variant="primary"
                  leftIcon={<Play className="h-4 w-4" />}
                  onClick={() => void loadQuiz(category, count)}
                >
                  Play Next Random Quiz
                </Button>
                <Link href="/profile">
                  <Button variant="outline">View My Profile Points</Button>
                </Link>
              </div>
            </Card>
          ) : currentQuestion ? (
            <Card className="p-6">
              <div className="mb-4 flex items-center justify-between text-xs text-muted">
                <Badge variant="blue">{currentQuestion.category}</Badge>
                <span className="font-mono">
                  Question {currentIdx + 1} / {questions.length} &bull; Answered {answeredCount}/{questions.length}
                </span>
              </div>

              <div className="mb-6 h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                <div
                  className="h-full rounded-full bg-brand-600 transition-all"
                  style={{ width: `${((currentIdx + 1) / questions.length) * 100}%` }}
                />
              </div>

              <h2 className="text-lg font-bold text-foreground sm:text-xl">
                {currentQuestion.question}
              </h2>

              <div className="mt-6 grid gap-3">
                {currentQuestion.options.map((opt, i) => {
                  const isPicked = selected[currentIdx] === i;
                  return (
                    <button
                      key={`${currentQuestion.id}-${i}`}
                      type="button"
                      onClick={() => handleSelect(i)}
                      className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-left text-sm font-medium transition-colors ${
                        isPicked
                          ? "border-brand-500 bg-brand-50 text-brand-800 dark:bg-brand-950/70 dark:text-brand-200"
                          : "border-slate-200 bg-surface text-foreground hover:border-brand-400 hover:bg-surface-elevated dark:border-slate-800"
                      }`}
                    >
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-surface-elevated font-mono text-xs font-bold">
                        {String.fromCharCode(65 + i)}
                      </span>
                      <span>{opt}</span>
                    </button>
                  );
                })}
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={currentIdx === 0}
                  onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                >
                  Previous
                </Button>

                <div className="flex gap-2">
                  {currentIdx < questions.length - 1 ? (
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() =>
                        setCurrentIdx((i) => Math.min(questions.length - 1, i + 1))
                      }
                    >
                      Next Question →
                    </Button>
                  ) : (
                    <Button
                      variant="purple"
                      size="sm"
                      isLoading={submitting}
                      onClick={handleSubmit}
                    >
                      Submit Quiz &amp; Claim Points
                    </Button>
                  )}
                </div>
              </div>
            </Card>
          ) : (
            <Card className="p-10 text-center text-sm text-muted">
              Loading fresh questions...
            </Card>
          )}
        </div>

        {/* Leaderboard Sidebar */}
        <div className="lg:col-span-4">
          <Card className="p-5">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-sm font-bold text-foreground">
                <Trophy className="h-4 w-4 text-amber-500" />
                Top Quiz Leaderboard
              </h3>
              <Badge variant="outline" className="font-mono text-[10px]">
                LIVE
              </Badge>
            </div>
            {leaderboard.length === 0 ? (
              <p className="text-xs text-muted">
                No scores yet — win the first quiz to claim #1 on the leaderboard!
              </p>
            ) : (
              <div className="space-y-2.5">
                {leaderboard.map((entry, idx) => (
                  <div
                    key={entry.id}
                    className="flex items-center justify-between rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-800"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-surface-elevated font-mono font-bold text-foreground">
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-foreground">
                          {entry.full_name}
                        </p>
                        <p className="text-[11px] text-muted">
                          {entry.quiz_wins} wins &bull; {entry.quiz_streak} streak
                        </p>
                      </div>
                    </div>
                    <Badge variant="purple" className="font-mono">
                      {entry.quiz_points} pts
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
