"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, FileWarning, Send, ShieldAlert } from "lucide-react";
import { Card, CardHeader, CardTitle, CardDescription } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Textarea } from "@/components/ui/Input";
import { Badge } from "@/components/ui/Badge";
import { useToast } from "@/components/ui/Toast";
import { formatDateTime } from "@/lib/utils";
import type { AppealRecord, Profile, RestrictionRecord } from "@/types/database";

export function RestrictionsAppealClient({
  profile,
}: {
  profile: Profile | null;
}) {
  const { toast } = useToast();
  const [reason, setReason] = useState("");
  const [evidence, setEvidence] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [appeals, setAppeals] = useState<AppealRecord[]>([]);
  const [restrictions, setRestrictions] = useState<RestrictionRecord[]>([]);

  useEffect(() => {
    if (!profile) return;
    fetch("/api/appeals", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { appeals?: AppealRecord[]; restrictions?: RestrictionRecord[] } | null) => {
        if (data) {
          setAppeals(data.appeals ?? []);
          setRestrictions(data.restrictions ?? []);
        }
      })
      .catch(() => {});
  }, [profile]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const latestRestriction = restrictions.find((r) => r.is_active)?.id ?? null;
      const res = await fetch("/api/appeals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          restriction_id: latestRestriction,
          reason,
          evidence: evidence || null,
        }),
      });
      const data = (await res.json()) as { appeal?: AppealRecord; error?: string };
      if (!res.ok || !data.appeal) {
        toast({ type: "error", title: data.error ?? "Appeal submission failed" });
        return;
      }
      setAppeals((prev) => [data.appeal!, ...prev]);
      setReason("");
      setEvidence("");
      toast({
        type: "success",
        title: "Appeal submitted",
        description: "An administrator will review your case shortly.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-8">
      {profile && (
        <Card className="border-brand-200 bg-brand-50/50 dark:border-brand-900 dark:bg-brand-950/30">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                Your Account Standing
              </p>
              <div className="mt-1 flex items-center gap-2">
                <h2 className="text-lg font-bold text-foreground">{profile.full_name}</h2>
                <Badge
                  variant={
                    profile.restriction_status === "active"
                      ? "green"
                      : profile.restriction_status === "warned"
                        ? "amber"
                        : "red"
                  }
                >
                  {profile.restriction_status.replace(/_/g, " ")}
                </Badge>
              </div>
              {profile.restriction_reason && (
                <p className="mt-1 text-sm text-muted">
                  Reason: {profile.restriction_reason}
                </p>
              )}
            </div>
            <span className="text-xs text-muted">
              Warnings on record: <strong>{profile.warning_count}</strong>
            </span>
          </div>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileWarning className="h-5 w-5 text-brand-600" />
            Submit a Restriction Appeal
          </CardTitle>
          <CardDescription>
            If an automated AI moderation check flagged your listing, request, or image as a false
            positive, explain the context below for human administrator review.
          </CardDescription>
        </CardHeader>

        {!profile ? (
          <div className="rounded-xl border border-slate-200 bg-surface-elevated p-5 text-sm dark:border-slate-800">
            <p className="text-muted">Sign in to your account to view restriction history or file an appeal.</p>
            <div className="mt-3 flex gap-2">
              <Link href="/auth/student">
                <Button size="sm">Student Sign In</Button>
              </Link>
              <Link href="/auth/donor">
                <Button size="sm" variant="purple">
                  Donor Sign In
                </Button>
              </Link>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <Textarea
              label="Why should this restriction or warning be overturned?"
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Explain the device, photo, or academic request context clearly (minimum 15 characters)..."
            />
            <Textarea
              label="Supporting Context / Serial or Campus Verification Note (Optional)"
              value={evidence}
              onChange={(e) => setEvidence(e.target.value)}
              placeholder="e.g., Department lab receipt or faculty sponsor name..."
            />
            <Button
              type="submit"
              isLoading={submitting}
              leftIcon={<Send className="h-4 w-4" />}
            >
              Submit Appeal for Admin Review
            </Button>
          </form>
        )}
      </Card>

      {profile && (restrictions.length > 0 || appeals.length > 0) && (
        <div className="grid gap-6 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <ShieldAlert className="h-4 w-4 text-rose-600" />
                Restriction History
              </CardTitle>
            </CardHeader>
            {restrictions.length === 0 ? (
              <p className="text-sm text-muted">No restrictions on record.</p>
            ) : (
              <div className="space-y-3">
                {restrictions.map((r) => (
                  <div
                    key={r.id}
                    className="rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-800"
                  >
                    <div className="flex items-center justify-between">
                      <Badge variant={r.is_active ? "red" : "default"}>
                        {r.status_applied.replace(/_/g, " ")} ({r.severity})
                      </Badge>
                      <span className="text-muted">{formatDateTime(r.created_at)}</span>
                    </div>
                    <p className="mt-2 text-foreground">{r.reason}</p>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <CheckCircle2 className="h-4 w-4 text-brand-600" />
                Your Submitted Appeals
              </CardTitle>
            </CardHeader>
            {appeals.length === 0 ? (
              <p className="text-sm text-muted">You have not submitted any appeals.</p>
            ) : (
              <div className="space-y-3">
                {appeals.map((a) => (
                  <div
                    key={a.id}
                    className="rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-800"
                  >
                    <div className="flex items-center justify-between">
                      <Badge
                        variant={
                          a.status === "approved"
                            ? "green"
                            : a.status === "rejected"
                              ? "red"
                              : "amber"
                        }
                      >
                        {a.status}
                      </Badge>
                      <span className="text-muted">{formatDateTime(a.created_at)}</span>
                    </div>
                    <p className="mt-2 text-foreground">{a.reason}</p>
                    {a.admin_note && (
                      <p className="mt-1.5 rounded-lg bg-surface-elevated p-2 text-muted">
                        Admin Note: {a.admin_note}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 text-xs text-amber-950 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
        <p className="flex items-center gap-1.5 font-semibold">
          <AlertTriangle className="h-4 w-4" /> False Positive Guarantee
        </p>
        <p className="mt-1">
          Every AI moderation flag is logged for human admin verification. Overturned appeals immediately restore full platform privileges.
        </p>
      </div>
    </div>
  );
}
