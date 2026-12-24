"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Award, BrainCircuit, Bug, CheckCircle2, Flame, KeyRound, Save, ShieldCheck, Trophy } from "lucide-react";
import { getQuizRank } from "@/lib/quiz/questions";
import { getDebugRank } from "@/lib/debug/challenges";
import { getSolveRank } from "@/lib/solve/problems";
import { Card, CardHeader, CardTitle, CardDescription } from "@/components/ui/Card";
import { Input, Textarea } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { useToast } from "@/components/ui/Toast";
import { RestrictionBanner } from "@/components/features/RestrictionBanner";
import {
  getOrCreateUserKeyPair,
  isWebCryptoAvailable,
} from "@/lib/crypto/e2ee";
import { ROLE_LABELS, formatDate } from "@/lib/utils";
import type { Profile } from "@/types/database";

export function ProfileEditor({ initialProfile }: { initialProfile: Profile }) {
  const { toast } = useToast();
  const [profile, setProfile] = useState<Profile>(initialProfile);
  const [fullName, setFullName] = useState(initialProfile.full_name);
  const [institution, setInstitution] = useState(initialProfile.institution ?? "");
  const [department, setDepartment] = useState(initialProfile.department ?? "");
  const [studentId, setStudentId] = useState(initialProfile.student_id ?? "");
  const [phone, setPhone] = useState(initialProfile.phone ?? "");
  const [bio, setBio] = useState(initialProfile.bio ?? "");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    async function syncE2eeKey() {
      if (!isWebCryptoAvailable() || profile.e2ee_public_key) return;
      const pair = await getOrCreateUserKeyPair(profile.id);
      const serialized = JSON.stringify(pair.publicKeyJwk);
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: profile.full_name,
          e2ee_public_key: serialized,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { profile: Profile };
        setProfile(data.profile);
      }
    }
    void syncE2eeKey();
  }, [profile.id, profile.e2ee_public_key, profile.full_name]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: fullName,
          institution: institution || null,
          department: department || null,
          student_id: studentId || null,
          phone: phone || null,
          bio: bio || null,
        }),
      });
      const data = (await res.json()) as { profile?: Profile; error?: string };
      if (!res.ok || !data.profile) {
        toast({ type: "error", title: data.error ?? "Update failed" });
        return;
      }
      setProfile(data.profile);
      toast({ type: "success", title: "Profile updated securely" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <RestrictionBanner profile={profile} />

      <div className="grid gap-6 md:grid-cols-3">
        <Card className="md:col-span-1">
          <div className="flex flex-col items-start gap-3">
            <Badge variant="purple">{ROLE_LABELS[profile.role] ?? profile.role}</Badge>
            <h1 className="text-xl font-bold text-foreground">{profile.full_name}</h1>
            <p className="text-xs text-muted">{profile.email}</p>

            <div className="mt-2 flex flex-wrap gap-2">
              {profile.is_verified ? (
                <Badge variant="green">
                  <CheckCircle2 className="h-3 w-3" /> Verified Account
                </Badge>
              ) : (
                <Badge variant="amber">Pending Admin Verification</Badge>
              )}
              <Badge variant={profile.restriction_status === "active" ? "blue" : "red"}>
                {profile.restriction_status.replace(/_/g, " ")}
              </Badge>
            </div>

            <div className="mt-4 w-full space-y-2 border-t border-slate-200 pt-4 text-xs dark:border-slate-800">
              <div className="flex items-center justify-between">
                <span className="text-muted">Member since</span>
                <span className="font-medium">{formatDate(profile.created_at)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted">Warnings</span>
                <span className="font-medium">{profile.warning_count}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted">E2EE Key</span>
                <span className="inline-flex items-center gap-1 font-medium text-emerald-600">
                  <KeyRound className="h-3 w-3" />
                  {profile.e2ee_public_key ? "Active (P-256)" : "Initializing"}
                </span>
              </div>
            </div>

            {(() => {
              const pts = profile.quiz_points ?? 0;
              const wins = profile.quiz_wins ?? 0;
              const attempted = profile.quiz_attempted ?? 0;
              const streak = profile.quiz_streak ?? 0;
              const rank = getQuizRank(pts);
              const pct = rank.nextThreshold
                ? Math.min(100, Math.round((pts / rank.nextThreshold) * 100))
                : 100;
              return (
                <div className="mt-4 w-full space-y-3 rounded-2xl border border-brand-200/80 bg-brand-50/50 p-4 text-left dark:border-brand-800/60 dark:bg-brand-950/40">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-foreground">
                      <Trophy className="h-4 w-4 text-amber-500" />
                      Quiz Points
                    </span>
                    <span className={`font-mono text-xs font-bold ${rank.color}`}>
                      {rank.title}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-lg bg-surface p-2">
                      <p className="text-sm font-extrabold text-foreground">{pts}</p>
                      <p className="text-[10px] text-muted">Points</p>
                    </div>
                    <div className="rounded-lg bg-surface p-2">
                      <p className="inline-flex items-center gap-0.5 text-sm font-extrabold text-brand-600 dark:text-brand-400">
                        <Award className="h-3 w-3" />
                        {wins}
                      </p>
                      <p className="text-[10px] text-muted">Won / {attempted}</p>
                    </div>
                    <div className="rounded-lg bg-surface p-2">
                      <p className="inline-flex items-center gap-0.5 text-sm font-extrabold text-orange-500">
                        <Flame className="h-3 w-3" />
                        {streak}
                      </p>
                      <p className="text-[10px] text-muted">Streak</p>
                    </div>
                  </div>
                  <div>
                    <div className="mb-1 flex justify-between text-[10px] text-muted">
                      <span>Rank Progress</span>
                      <span>{rank.nextThreshold ? `${pts} / ${rank.nextThreshold}` : "MAX"}</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                      <div
                        className="h-full rounded-full bg-brand-600 transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                  <Link href="/quiz-today" className="block">
                    <Button size="sm" variant="primary" className="w-full">
                      Play Quiz Today &amp; Earn Points →
                    </Button>
                  </Link>
                </div>
              );
            })()}

            {(() => {
              const dPts = profile.debug_points ?? 0;
              const dSolved = profile.debug_solved ?? 0;
              const dAttempted = profile.debug_attempted ?? 0;
              const dStreak = profile.debug_streak ?? 0;
              const dRank = getDebugRank(dPts);
              const dPct = dRank.nextThreshold
                ? Math.min(100, Math.round((dPts / dRank.nextThreshold) * 100))
                : 100;
              const totalCombined = (profile.quiz_points ?? 0) + dPts + (profile.solve_points ?? 0);
              return (
                <div className="mt-3 w-full space-y-3 rounded-2xl border border-sky-200/80 bg-sky-50/50 p-4 text-left dark:border-sky-800/60 dark:bg-sky-950/30">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-foreground">
                      <Bug className="h-4 w-4 text-sky-500" />
                      Debug Points
                    </span>
                    <span className={`font-mono text-xs font-bold ${dRank.color}`}>
                      {dRank.title}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-lg bg-surface p-2">
                      <p className="text-sm font-extrabold text-foreground">{dPts}</p>
                      <p className="text-[10px] text-muted">Points</p>
                    </div>
                    <div className="rounded-lg bg-surface p-2">
                      <p className="text-sm font-extrabold text-emerald-600 dark:text-emerald-400">
                        {dSolved}
                      </p>
                      <p className="text-[10px] text-muted">Fixed / {dAttempted}</p>
                    </div>
                    <div className="rounded-lg bg-surface p-2">
                      <p className="inline-flex items-center gap-0.5 text-sm font-extrabold text-orange-500">
                        <Flame className="h-3 w-3" />
                        {dStreak}
                      </p>
                      <p className="text-[10px] text-muted">Streak</p>
                    </div>
                  </div>
                  <div>
                    <div className="mb-1 flex justify-between text-[10px] text-muted">
                      <span>Debug Rank</span>
                      <span>{dRank.nextThreshold ? `${dPts} / ${dRank.nextThreshold}` : "MAX"}</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                      <div
                        className="h-full rounded-full bg-sky-500 transition-all"
                        style={{ width: `${dPct}%` }}
                      />
                    </div>
                  </div>
                  <p className="text-center font-mono text-[11px] font-semibold text-foreground">
                    Combined Total: <span className="text-brand-600 dark:text-brand-400">{totalCombined} pts</span>
                  </p>
                  <Link href="/debug-today" className="block">
                    <Button size="sm" variant="secondary" className="w-full">
                      Open Debug Today &amp; Earn Points →
                    </Button>
                  </Link>
                </div>
              );
            })()}

            {(() => {
              const sPts = profile.solve_points ?? 0;
              const sSolved = profile.solve_completed ?? 0;
              const sAttempted = profile.solve_attempted ?? 0;
              const sStreak = profile.solve_streak ?? 0;
              const sRank = getSolveRank(sPts);
              const sPct = sRank.nextThreshold
                ? Math.min(100, Math.round((sPts / sRank.nextThreshold) * 100))
                : 100;
              const grandTotal =
                (profile.quiz_points ?? 0) + (profile.debug_points ?? 0) + sPts;
              return (
                <div className="mt-3 w-full space-y-3 rounded-2xl border border-accent-200/80 bg-accent-50/50 p-4 text-left dark:border-accent-800/60 dark:bg-accent-950/30">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-foreground">
                      <BrainCircuit className="h-4 w-4 text-accent-500" />
                      Solve Bridge
                    </span>
                    <span className={`font-mono text-xs font-bold ${sRank.color}`}>
                      {sRank.title}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-lg bg-surface p-2">
                      <p className="text-sm font-extrabold text-foreground">{sPts}</p>
                      <p className="text-[10px] text-muted">Points</p>
                    </div>
                    <div className="rounded-lg bg-surface p-2">
                      <p className="text-sm font-extrabold text-accent-600 dark:text-accent-400">
                        {sSolved}
                      </p>
                      <p className="text-[10px] text-muted">Solved / {sAttempted}</p>
                    </div>
                    <div className="rounded-lg bg-surface p-2">
                      <p className="inline-flex items-center gap-0.5 text-sm font-extrabold text-orange-500">
                        <Flame className="h-3 w-3" />
                        {sStreak}
                      </p>
                      <p className="text-[10px] text-muted">Streak</p>
                    </div>
                  </div>
                  <div>
                    <div className="mb-1 flex justify-between text-[10px] text-muted">
                      <span>Coder Rank</span>
                      <span>{sRank.nextThreshold ? `${sPts} / ${sRank.nextThreshold}` : "MAX"}</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                      <div
                        className="h-full rounded-full bg-accent-600 transition-all"
                        style={{ width: `${sPct}%` }}
                      />
                    </div>
                  </div>
                  <p className="text-center font-mono text-[11px] font-semibold text-foreground">
                    Grand Total: <span className="text-accent-600 dark:text-accent-400">{grandTotal} pts</span>
                  </p>
                  <Link href="/solve-bridge" className="block">
                    <Button size="sm" variant="purple" className="w-full">
                      Open Solve Bridge &amp; Code →
                    </Button>
                  </Link>
                </div>
              );
            })()}
          </div>
        </Card>

        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-brand-600" />
              Edit Profile Information
            </CardTitle>
            <CardDescription>
              Role, verification status, and moderation flags are protected at the database trigger &amp; RLS layer.
            </CardDescription>
          </CardHeader>

          <form onSubmit={handleSave} className="space-y-4">
            <Input
              label="Full Name"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Institution / Organization"
                value={institution}
                onChange={(e) => setInstitution(e.target.value)}
              />
              <Input
                label="Department"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Student / Faculty ID"
                value={studentId}
                onChange={(e) => setStudentId(e.target.value)}
              />
              <Input
                label="Contact Phone (Optional)"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>
            <Textarea
              label="Short Bio"
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Share your academic focus or donation goals..."
            />

            <div className="flex justify-end">
              <Button type="submit" isLoading={saving} leftIcon={<Save className="h-4 w-4" />}>
                Save Profile
              </Button>
            </div>
          </form>
        </Card>
      </div>
    </div>
  );
}
