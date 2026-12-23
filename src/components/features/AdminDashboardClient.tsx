"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  BarChart3,
  BellRing,
  CheckCircle2,
  Flag,
  Laptop as LaptopIcon,
  ShieldAlert,
  ShieldCheck,
  Users,
  XCircle,
} from "lucide-react";
import { Card, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/Table";
import { useToast } from "@/components/ui/Toast";
import { formatDate, formatDateTime } from "@/lib/utils";
import type {
  AppealRecord,
  BorrowingHistory,
  BorrowRequest,
  Laptop,
  ModerationLog,
  Profile,
  ReportRecord,
  RestrictionRecord,
} from "@/types/database";

interface AdminData {
  profiles: Profile[];
  laptops: Laptop[];
  requests: BorrowRequest[];
  borrowingHistory?: BorrowingHistory[];
  moderationLogs: ModerationLog[];
  restrictions: RestrictionRecord[];
  appeals: AppealRecord[];
  reports: ReportRecord[];
}

function BarBreakdown({
  title,
  items,
}: {
  title: string;
  items: Array<{ label: string; count: number; colorClass: string }>;
}) {
  const max = Math.max(1, ...items.map((i) => i.count));
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-sm">
          <BarChart3 className="h-4 w-4 text-brand-600" />
          {title}
        </CardTitle>
      </CardHeader>
      <div className="space-y-3">
        {items.map((item) => (
          <div key={item.label} className="space-y-1">
            <div className="flex justify-between text-xs">
              <span className="capitalize text-foreground">{item.label}</span>
              <span className="font-semibold text-muted">{item.count}</span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
              <div
                className={`h-full rounded-full ${item.colorClass}`}
                style={{ width: `${Math.round((item.count / max) * 100)}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}

export function AdminDashboardClient({
  initialData,
}: {
  initialData: AdminData;
}) {
  const { toast } = useToast();
  const [data, setData] = useState<AdminData>(initialData);
  const [tab, setTab] = useState<
    "analytics" | "users" | "activity" | "inventory" | "moderation" | "appeals" | "reports"
  >("analytics");
  const [selectedStudentId, setSelectedStudentId] = useState<string>("all");
  const [busy, setBusy] = useState(false);

  const reload = async () => {
    const res = await fetch("/api/admin/overview", { cache: "no-store" });
    if (res.ok) {
      const fresh = (await res.json()) as AdminData;
      setData(fresh);
    }
  };

  const runAction = async (payload: Record<string, unknown>, successMsg: string) => {
    setBusy(true);
    try {
      const res = await fetch("/api/admin/actions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = (await res.json()) as { error?: string };
        toast({ type: "error", title: err.error ?? "Admin action failed" });
        return;
      }
      toast({ type: "success", title: successMsg });
      await reload();
    } finally {
      setBusy(false);
    }
  };

  const triggerReturnReminders = async () => {
    setBusy(true);
    try {
      const res = await fetch("/api/cron/return-reminders", { method: "POST" });
      const json = (await res.json()) as { remindersSent?: number };
      toast({
        type: "info",
        title: `Return reminders processed (${json.remindersSent ?? 0} sent)`,
      });
      await reload();
    } finally {
      setBusy(false);
    }
  };

  const flaggedLogs = data.moderationLogs.filter((m) => m.flagged);
  const pendingAppeals = data.appeals.filter((a) => a.status === "pending");
  const overdueRequests = data.requests.filter((r) => r.status === "overdue");

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <Badge variant="red">Administrator Governance Console</Badge>
          <h1 className="mt-2 text-3xl font-extrabold text-foreground">
            Admin Control Center
          </h1>
          <p className="text-sm text-muted">
            Verify accounts, review AI moderation flags, resolve appeals, and audit returns.
          </p>
        </div>
        <Button
          variant="secondary"
          isLoading={busy}
          onClick={triggerReturnReminders}
          leftIcon={<BellRing className="h-4 w-4" />}
        >
          Run Return Reminders Check
        </Button>
      </div>

      {/* KPI Row */}
      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Card className="p-4">
          <p className="text-xs text-muted">Total Users</p>
          <p className="mt-1 text-2xl font-bold text-foreground">{data.profiles.length}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-muted">Total Laptops</p>
          <p className="mt-1 text-2xl font-bold text-brand-600">{data.laptops.length}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-muted">Borrow Requests</p>
          <p className="mt-1 text-2xl font-bold text-accent-600">{data.requests.length}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-muted">Successful Returns</p>
          <p className="mt-1 text-2xl font-bold text-emerald-600">
            {data.requests.filter((r) => r.status === "returned").length}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-muted">Flagged / Appeals</p>
          <p className="mt-1 text-2xl font-bold text-rose-600">
            {flaggedLogs.filter((l) => !l.admin_reviewed).length + pendingAppeals.length}
          </p>
        </Card>
      </div>

      {/* Tabs */}
      <div className="mb-6 flex flex-wrap gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
        {[
          { id: "analytics", label: "Analytics", icon: <BarChart3 className="h-4 w-4" /> },
          { id: "users", label: `Users (${data.profiles.length})`, icon: <Users className="h-4 w-4" /> },
          {
            id: "activity",
            label: `Student Activity (${data.profiles.filter((p) => p.role === "student").length})`,
            icon: <ShieldCheck className="h-4 w-4" />,
          },
          {
            id: "inventory",
            label: `Listings & Requests (${data.laptops.length})`,
            icon: <LaptopIcon className="h-4 w-4" />,
          },
          {
            id: "moderation",
            label: `AI Moderation (${flaggedLogs.length})`,
            icon: <ShieldAlert className="h-4 w-4" />,
          },
          {
            id: "appeals",
            label: `Appeals & Restrictions (${data.appeals.length})`,
            icon: <AlertTriangle className="h-4 w-4" />,
          },
          {
            id: "reports",
            label: `Reports (${data.reports.length})`,
            icon: <Flag className="h-4 w-4" />,
          },
        ].map((t) => (
          <Button
            key={t.id}
            size="sm"
            variant={tab === t.id ? "primary" : "ghost"}
            leftIcon={t.icon}
            onClick={() => setTab(t.id as typeof tab)}
          >
            {t.label}
          </Button>
        ))}
      </div>

      {tab === "analytics" && (
        <div className="grid gap-6 md:grid-cols-2">
          <BarBreakdown
            title="Users by Role"
            items={["student", "donor", "faculty_senior", "admin"].map((role, i) => ({
              label: role.replace("_", " "),
              count: data.profiles.filter((p) => p.role === role).length,
              colorClass: ["bg-brand-600", "bg-accent-600", "bg-indigo-500", "bg-rose-600"][i],
            }))}
          />
          <BarBreakdown
            title="Requests by Status"
            items={["pending", "approved", "handed_over", "returned", "overdue", "rejected"].map(
              (st, i) => ({
                label: st.replace("_", " "),
                count: data.requests.filter((r) => r.status === st).length,
                colorClass: [
                  "bg-amber-500",
                  "bg-brand-500",
                  "bg-indigo-500",
                  "bg-emerald-500",
                  "bg-rose-600",
                  "bg-slate-400",
                ][i],
              })
            )}
          />
          <BarBreakdown
            title="Laptops by Condition"
            items={["like_new", "good", "fair", "needs_minor_repair"].map((cond, i) => ({
              label: cond.replace(/_/g, " "),
              count: data.laptops.filter((l) => l.condition === cond).length,
              colorClass: ["bg-emerald-500", "bg-brand-500", "bg-amber-500", "bg-rose-500"][i],
            }))}
          />
          <BarBreakdown
            title="Moderation Violations by Severity"
            items={["low", "medium", "high", "critical"].map((sev, i) => ({
              label: sev,
              count: flaggedLogs.filter((m) => m.severity === sev).length,
              colorClass: ["bg-amber-400", "bg-orange-500", "bg-rose-600", "bg-purple-700"][i],
            }))}
          />
        </div>
      )}

      {tab === "users" && (
        <div className="space-y-4">
          {data.profiles.some((u) => u.role === "student" && !u.is_verified) && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
              <span className="font-semibold">
                {data.profiles.filter((u) => u.role === "student" && !u.is_verified).length}{" "}
                student account(s) waiting for your approval before they can sign in.
              </span>
              <span className="text-xs">Click &ldquo;Approve Student&rdquo; below to grant access.</span>
            </div>
          )}
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>User</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Approval</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.profiles.map((u) => {
                const isPendingStudent = u.role === "student" && !u.is_verified;
                return (
                  <TableRow key={u.id}>
                    <TableCell>
                      <p className="font-semibold text-foreground">{u.full_name}</p>
                      <p className="text-xs text-muted">{u.email}</p>
                      {u.role === "student" && u.student_id && (
                        <p className="mt-0.5 font-mono text-[11px] text-muted">
                          Student ID: {u.student_id}
                        </p>
                      )}
                      {u.student_id_card_url && (
                        <a
                          href={u.student_id_card_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-1 inline-block text-xs font-semibold text-brand-600 hover:underline dark:text-brand-400"
                        >
                          View Student ID Card ↗
                        </a>
                      )}
                      {u.role === "faculty_senior" && u.student_id && (
                        <p className="mt-0.5 font-mono text-[11px] text-muted">
                          Staff ID: {u.student_id}
                        </p>
                      )}
                      {u.staff_id_card_url && (
                        <a
                          href={u.staff_id_card_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-1 inline-block text-xs font-semibold text-brand-600 hover:underline dark:text-brand-400"
                        >
                          View Staff ID Card ↗
                        </a>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge variant="blue">{u.role}</Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant={u.is_verified ? "green" : "amber"}>
                        {u.is_verified
                          ? "Approved"
                          : isPendingStudent
                            ? "Pending Approval"
                            : "Unverified"}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant={u.restriction_status === "active" ? "green" : "red"}>
                        {u.restriction_status.replace(/_/g, " ")}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          size="sm"
                          variant={isPendingStudent ? "primary" : "outline"}
                          disabled={busy}
                          onClick={() =>
                            runAction(
                              {
                                type: "verify_user",
                                userId: u.id,
                                isVerified: !u.is_verified,
                              },
                              u.is_verified
                                ? "Approval removed"
                                : isPendingStudent
                                  ? "Student approved!"
                                  : "User verified"
                            )
                          }
                        >
                          {u.is_verified
                            ? "Revoke"
                            : isPendingStudent
                              ? "Approve Student"
                              : "Verify"}
                        </Button>
                    {u.role !== "admin" && (
                      <Button
                        size="sm"
                        variant={u.restriction_status === "active" ? "danger" : "secondary"}
                        disabled={busy}
                        onClick={() =>
                          runAction(
                            {
                              type: "restrict_user",
                              userId: u.id,
                              restrictionStatus:
                                u.restriction_status === "active"
                                  ? "permanently_blocked"
                                  : "active",
                              reason:
                                u.restriction_status === "active"
                                  ? "Blocked by administrator."
                                  : undefined,
                            },
                            u.restriction_status === "active"
                              ? "User blocked"
                              : "User unblocked"
                          )
                        }
                      >
                        {u.restriction_status === "active" ? "Block" : "Unblock"}
                      </Button>
                    )}
                  </div>
                </TableCell>
              </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      {tab === "inventory" && (
        <div className="space-y-6">
          {data.laptops.some((l) => l.status === "pending_review") && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
              <span className="font-semibold">
                {data.laptops.filter((l) => l.status === "pending_review").length}{" "}
                donor laptop listing(s) waiting for admin approval before appearing in the Marketplace.
              </span>
              <span className="text-xs">Click &ldquo;Approve Listing&rdquo; below to publish.</span>
            </div>
          )}
          {overdueRequests.length > 0 && (
            <Card className="border-rose-300 bg-rose-50/70 p-4 dark:border-rose-900 dark:bg-rose-950/30">
              <p className="text-sm font-bold text-rose-700 dark:text-rose-300">
                {overdueRequests.length} Overdue Laptop(s) Require Follow-Up
              </p>
            </Card>
          )}
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Laptop</TableHead>
                <TableHead>Specs</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Admin Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.laptops.map((l) => {
                const isPending = l.status === "pending_review";
                return (
                  <TableRow key={l.id}>
                    <TableCell>
                      <p className="font-semibold text-foreground">{l.title}</p>
                      <p className="text-xs text-muted">
                        {l.brand} {l.model}
                      </p>
                    </TableCell>
                    <TableCell className="text-xs text-muted">
                      {l.processor} &bull; {l.ram_gb}GB &bull; {l.storage_gb}GB
                    </TableCell>
                    <TableCell>
                      <Badge variant="purple">{l.listing_type}</Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant={l.status === "available" ? "green" : isPending ? "amber" : "default"}>
                        {isPending ? "Pending Approval" : l.status}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          variant={isPending ? "primary" : "outline"}
                          onClick={() =>
                            runAction(
                              {
                                type: "laptop_status",
                                laptopId: l.id,
                                status: "available",
                                moderationStatus: "approved",
                              },
                              "Listing approved & published"
                            )
                          }
                        >
                          {isPending ? "Approve Listing" : "Approve"}
                        </Button>
                        <Button
                          size="sm"
                          variant="danger"
                          onClick={() =>
                            runAction(
                              {
                                type: "laptop_status",
                                laptopId: l.id,
                                status: "rejected",
                                moderationStatus: "flagged",
                              },
                              "Listing rejected"
                            )
                          }
                        >
                          Reject
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      {tab === "moderation" && (
        <div className="space-y-4">
          {data.moderationLogs.length === 0 ? (
            <Card>
              <p className="text-sm text-muted">No moderation events logged yet.</p>
            </Card>
          ) : (
            data.moderationLogs.map((log) => (
              <Card key={log.id} className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={log.flagged ? "red" : "green"}>
                      {log.flagged ? `FLAGGED: ${log.category}` : "SAFE"}
                    </Badge>
                    <Badge variant="purple">
                      Severity: {log.severity} ({Math.round(Number(log.confidence) * 100)}% conf.)
                    </Badge>
                    <Badge variant="outline">{log.content_type}</Badge>
                  </div>
                  <span className="text-xs text-muted">{formatDateTime(log.created_at)}</span>
                </div>

                <p className="rounded-xl bg-surface-elevated p-3 font-mono text-xs text-foreground">
                  {log.content_preview}
                </p>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs text-muted">
                    Decision: <strong>{log.admin_decision}</strong>
                  </span>
                  {log.flagged && (
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="danger"
                        leftIcon={<XCircle className="h-3.5 w-3.5" />}
                        onClick={() =>
                          runAction(
                            {
                              type: "moderation_decision",
                              logId: log.id,
                              decision: "confirmed",
                            },
                            "Violation confirmed"
                          )
                        }
                      >
                        Confirm Violation
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        leftIcon={<CheckCircle2 className="h-3.5 w-3.5" />}
                        onClick={() =>
                          runAction(
                            {
                              type: "moderation_decision",
                              logId: log.id,
                              decision: "overturned",
                            },
                            "False positive overturned & user restored"
                          )
                        }
                      >
                        Overturn (False Positive)
                      </Button>
                    </div>
                  )}
                </div>
              </Card>
            ))
          )}
        </div>
      )}

      {tab === "appeals" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-foreground">Appeals Queue</h2>
            {data.appeals.length === 0 ? (
              <Card>
                <p className="text-sm text-muted">No appeals submitted.</p>
              </Card>
            ) : (
              data.appeals.map((a) => (
                <Card key={a.id} className="space-y-3">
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
                    <span className="text-xs text-muted">{formatDate(a.created_at)}</span>
                  </div>
                  <p className="text-sm text-foreground">{a.reason}</p>
                  {a.evidence && (
                    <p className="text-xs text-muted">Evidence: {a.evidence}</p>
                  )}
                  {a.status === "pending" && (
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        leftIcon={<ShieldCheck className="h-3.5 w-3.5" />}
                        onClick={() =>
                          runAction(
                            {
                              type: "appeal_decision",
                              appealId: a.id,
                              status: "approved",
                              adminNote: "Verified context; false positive cleared.",
                            },
                            "Appeal approved & account restored"
                          )
                        }
                      >
                        Approve &amp; Restore
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={() =>
                          runAction(
                            {
                              type: "appeal_decision",
                              appealId: a.id,
                              status: "rejected",
                              adminNote: "Policy violation upheld after manual review.",
                            },
                            "Appeal rejected"
                          )
                        }
                      >
                        Uphold Restriction
                      </Button>
                    </div>
                  )}
                </Card>
              ))
            )}
          </div>

          <div className="space-y-4">
            <h2 className="text-lg font-bold text-foreground">Restriction History</h2>
            {data.restrictions.length === 0 ? (
              <Card>
                <p className="text-sm text-muted">No restrictions recorded.</p>
              </Card>
            ) : (
              data.restrictions.map((r) => (
                <Card key={r.id} className="space-y-1.5 p-4 text-xs">
                  <div className="flex items-center justify-between">
                    <Badge variant={r.is_active ? "red" : "default"}>
                      {r.status_applied.replace(/_/g, " ")} ({r.severity})
                    </Badge>
                    <span className="text-muted">{formatDateTime(r.created_at)}</span>
                  </div>
                  <p className="text-foreground">{r.reason}</p>
                </Card>
              ))
            )}
          </div>
        </div>
      )}

      {tab === "activity" && (() => {
        const students = data.profiles.filter((p) => p.role === "student");
        const studentIds = new Set(students.map((s) => s.id));
        const filteredLogs = data.moderationLogs.filter(
          (m) =>
            m.user_id &&
            studentIds.has(m.user_id) &&
            (selectedStudentId === "all" || m.user_id === selectedStudentId)
        );
        const filteredHistory = (data.borrowingHistory ?? []).filter(
          (h) => selectedStudentId === "all" || h.student_id === selectedStudentId
        );
        const filteredRequests = data.requests.filter(
          (r) => selectedStudentId === "all" || r.student_id === selectedStudentId
        );
        const profileName = (id: string | null) => {
          const found = data.profiles.find((p) => p.id === id);
          return found ? `${found.full_name} (${found.email})` : "Unknown user";
        };
        const laptopName = (id: string) => {
          const found = data.laptops.find((l) => l.id === id);
          return found ? `${found.brand} ${found.model}` : "Laptop";
        };
        const adultFlagsCount = filteredLogs.filter(
          (l) => l.flagged && l.category === "adult_explicit"
        ).length;

        return (
          <div className="space-y-6">
            <Card className="border-brand-200 bg-brand-50/60 p-4 dark:border-brand-900 dark:bg-brand-950/30">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-bold text-foreground">
                    18+ AI Safety Bot &amp; Student Activity Monitor
                  </p>
                  <p className="mt-0.5 text-xs text-muted">
                    Any 18+ or adult content detected in platform chats, AI queries, requests, listings, images, reports, or appeals is logged and immediately blocks the student from using donated laptops. External apps/browser tabs outside this website cannot be read by a web app.
                  </p>
                </div>
                <select
                  value={selectedStudentId}
                  onChange={(e) => setSelectedStudentId(e.target.value)}
                  className="rounded-xl border border-slate-300 bg-surface px-3 py-2 text-xs font-medium text-foreground dark:border-slate-700"
                >
                  <option value="all">All Students ({students.length})</option>
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.full_name} — {s.email}
                    </option>
                  ))}
                </select>
              </div>
              {adultFlagsCount > 0 && (
                <div className="mt-3 rounded-lg bg-rose-100 px-3 py-2 text-xs font-semibold text-rose-800 dark:bg-rose-950/60 dark:text-rose-200">
                  Alert: {adultFlagsCount} 18+ violation(s) detected and auto-blocked!
                </div>
              )}
            </Card>

            <div>
              <h3 className="mb-3 text-sm font-bold text-foreground">
                AI Safety Bot Log ({filteredLogs.length})
              </h3>
              {filteredLogs.length === 0 ? (
                <Card className="p-5 text-center text-sm text-muted">
                  No AI-monitored student submissions recorded yet.
                </Card>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Student</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Activity Preview</TableHead>
                      <TableHead>Safety Status</TableHead>
                      <TableHead>Time</TableHead>
                      <TableHead>Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredLogs.map((log) => {
                      const target = data.profiles.find((p) => p.id === log.user_id);
                      const is18Plus = log.flagged && log.category === "adult_explicit";
                      return (
                        <TableRow key={log.id}>
                          <TableCell className="text-xs font-medium text-foreground">
                            {profileName(log.user_id)}
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline">{log.content_type}</Badge>
                          </TableCell>
                          <TableCell className="max-w-xs truncate text-xs text-muted">
                            {log.content_preview}
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant={
                                is18Plus ? "red" : log.flagged ? "amber" : "green"
                              }
                            >
                              {is18Plus
                                ? "18+ BLOCKED"
                                : log.flagged
                                  ? `${log.category} (${log.severity})`
                                  : "Safe"}
                            </Badge>
                          </TableCell>
                          <TableCell className="whitespace-nowrap text-xs text-muted">
                            {formatDateTime(log.created_at)}
                          </TableCell>
                          <TableCell>
                            {target && (
                              <Button
                                size="sm"
                                variant={
                                  target.restriction_status === "permanently_blocked"
                                    ? "secondary"
                                    : "danger"
                                }
                                disabled={busy}
                                onClick={() =>
                                  runAction(
                                    {
                                      type: "restrict_user",
                                      userId: target.id,
                                      restrictionStatus:
                                        target.restriction_status === "permanently_blocked"
                                          ? "active"
                                          : "permanently_blocked",
                                      reason:
                                        target.restriction_status === "permanently_blocked"
                                          ? undefined
                                          : "Blocked by admin after activity review.",
                                    },
                                    target.restriction_status === "permanently_blocked"
                                      ? "Student unblocked"
                                      : "Student blocked"
                                  )
                                }
                              >
                                {target.restriction_status === "permanently_blocked"
                                  ? "Unblock"
                                  : "Block"}
                              </Button>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              )}
            </div>

            <div>
              <h3 className="mb-3 text-sm font-bold text-foreground">
                Student Laptop Requests &amp; Activity Timeline ({filteredHistory.length || filteredRequests.length})
              </h3>
              {filteredHistory.length > 0 ? (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Student</TableHead>
                      <TableHead>Laptop</TableHead>
                      <TableHead>Event</TableHead>
                      <TableHead>Notes</TableHead>
                      <TableHead>Time</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredHistory.map((h) => (
                      <TableRow key={h.id}>
                        <TableCell className="text-xs font-medium text-foreground">
                          {profileName(h.student_id)}
                        </TableCell>
                        <TableCell className="text-xs text-muted">
                          {laptopName(h.laptop_id)}
                        </TableCell>
                        <TableCell>
                          <Badge variant={h.event_type === "overdue" ? "red" : "blue"}>
                            {h.event_type.replace(/_/g, " ")}
                          </Badge>
                        </TableCell>
                        <TableCell className="max-w-xs truncate text-xs text-muted">
                          {h.notes ?? "—"}
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-xs text-muted">
                          {formatDateTime(h.created_at)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : filteredRequests.length > 0 ? (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Student</TableHead>
                      <TableHead>Laptop</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Course / Purpose</TableHead>
                      <TableHead>Date</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredRequests.map((r) => (
                      <TableRow key={r.id}>
                        <TableCell className="text-xs font-medium text-foreground">
                          {profileName(r.student_id)}
                        </TableCell>
                        <TableCell className="text-xs text-muted">
                          {laptopName(r.laptop_id)}
                        </TableCell>
                        <TableCell>
                          <Badge variant={r.status === "overdue" ? "red" : "blue"}>
                            {r.status.replace(/_/g, " ")}
                          </Badge>
                        </TableCell>
                        <TableCell className="max-w-xs truncate text-xs text-muted">
                          {r.course_or_need} — {r.purpose}
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-xs text-muted">
                          {formatDate(r.created_at)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (
                <Card className="p-5 text-center text-sm text-muted">
                  No borrow requests or laptop activity recorded yet for this selection.
                </Card>
              )}
            </div>
          </div>
        );
      })()}

      {tab === "reports" && (
        <div className="space-y-4">
          {data.reports.length === 0 ? (
            <Card>
              <p className="text-sm text-muted">No user reports filed.</p>
            </Card>
          ) : (
            data.reports.map((rep) => (
              <Card key={rep.id} className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <Badge variant={rep.status === "resolved" ? "green" : "amber"}>
                    {rep.status} &bull; {rep.category}
                  </Badge>
                  <p className="mt-2 text-sm text-foreground">{rep.description}</p>
                  <p className="mt-1 text-xs text-muted">{formatDateTime(rep.created_at)}</p>
                </div>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    onClick={() =>
                      runAction(
                        {
                          type: "report_status",
                          reportId: rep.id,
                          status: "resolved",
                          adminNote: "Reviewed and resolved.",
                        },
                        "Report marked resolved"
                      )
                    }
                  >
                    Mark Resolved
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      runAction(
                        {
                          type: "report_status",
                          reportId: rep.id,
                          status: "dismissed",
                          adminNote: "No violation found.",
                        },
                        "Report dismissed"
                      )
                    }
                  >
                    Dismiss
                  </Button>
                </div>
              </Card>
            ))
          )}
        </div>
      )}
    </div>
  );
}
