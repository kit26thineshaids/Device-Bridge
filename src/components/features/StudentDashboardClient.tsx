"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Clock,
  History,
  Laptop as LaptopIcon,
  LayoutDashboard,
  RotateCcw,
  Sparkles,
  User,
} from "lucide-react";
import { Sidebar } from "@/components/ui/Sidebar";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input } from "@/components/ui/Input";
import { useToast } from "@/components/ui/Toast";
import { RestrictionBanner } from "@/components/features/RestrictionBanner";
import { E2EEHandoverChat } from "@/components/features/E2EEHandoverChat";
import { formatDate, getDaysRemaining } from "@/lib/utils";
import type { BorrowRequest, Laptop, Profile } from "@/types/database";

export function StudentDashboardClient({
  profile,
  initialRequests,
}: {
  profile: Profile;
  initialRequests: BorrowRequest[];
}) {
  const { toast } = useToast();
  const [requests, setRequests] = useState<BorrowRequest[]>(initialRequests);
  const [tab, setTab] = useState<"active" | "history" | "recommend">("active");
  const [busyId, setBusyId] = useState<string | null>(null);

  // Recommender state
  const [course, setCourse] = useState(profile.department ?? "CSE");
  const [workload, setWorkload] = useState("Programming, VS Code, Docker, ML labs");
  const [recs, setRecs] = useState<
    Array<{ laptopId: string; matchReason: string; score: number; laptop: Laptop }>
  >([]);
  const [loadingRecs, setLoadingRecs] = useState(false);

  const reloadRequests = async () => {
    const res = await fetch("/api/requests", { cache: "no-store" });
    if (res.ok) {
      const data = (await res.json()) as { requests: BorrowRequest[] };
      setRequests(data.requests ?? []);
    }
  };

  const handleAction = async (
    requestId: string,
    action: "student_confirm_return" | "cancel"
  ) => {
    setBusyId(requestId);
    try {
      const res = await fetch(`/api/requests/${requestId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast({ type: "error", title: data.error ?? "Action failed" });
        return;
      }
      toast({
        type: "success",
        title:
          action === "student_confirm_return"
            ? "Return initiated — awaiting donor receipt confirmation"
            : "Request cancelled",
      });
      await reloadRequests();
    } finally {
      setBusyId(null);
    }
  };

  const fetchRecommendations = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoadingRecs(true);
    try {
      const res = await fetch("/api/ai/recommend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ course, workload, preferType: "any" }),
      });
      const data = (await res.json()) as {
        recommendations?: Array<{
          laptopId: string;
          matchReason: string;
          score: number;
          laptop: Laptop;
        }>;
      };
      setRecs(data.recommendations ?? []);
    } finally {
      setLoadingRecs(false);
    }
  };

  const activeRequests = requests.filter((r) =>
    ["pending", "approved", "handed_over", "return_pending", "overdue"].includes(
      r.status
    )
  );
  const historyRequests = requests.filter((r) =>
    ["returned", "rejected", "cancelled"].includes(r.status)
  );

  const statusBadgeVariant = (status: string) => {
    if (status === "approved" || status === "returned") return "green" as const;
    if (status === "handed_over" || status === "return_pending") return "blue" as const;
    if (status === "overdue" || status === "rejected") return "red" as const;
    return "amber" as const;
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <RestrictionBanner profile={profile} />

      <div className="flex flex-col gap-6 lg:flex-row">
        <Sidebar
          title="Student Workspace"
          subtitle={profile.department ?? "Student"}
          items={[
            {
              label: "Overview & Active",
              href: "/dashboard/student",
              icon: <LayoutDashboard className="h-4 w-4" />,
              badge: activeRequests.length,
            },
            {
              label: "Browse Laptops",
              href: "/marketplace",
              icon: <LaptopIcon className="h-4 w-4" />,
            },
            {
              label: "Profile & E2EE Key",
              href: "/profile",
              icon: <User className="h-4 w-4" />,
            },
          ]}
        />

        <div className="min-w-0 flex-1 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl font-extrabold text-foreground">
                Welcome, {profile.full_name}
              </h1>
              <p className="text-sm text-muted">
                Track requests, return countdowns, E2EE handover chats, and AI laptop matches.
              </p>
            </div>
            <Link href="/marketplace">
              <Button>Find a Laptop</Button>
            </Link>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <Card className="p-4">
              <p className="text-xs text-muted">Active / Pending</p>
              <p className="mt-1 text-2xl font-bold text-foreground">
                {activeRequests.length}
              </p>
            </Card>
            <Card className="p-4">
              <p className="text-xs text-muted">Completed Returns</p>
              <p className="mt-1 text-2xl font-bold text-emerald-600">
                {requests.filter((r) => r.status === "returned").length}
              </p>
            </Card>
            <Card className="p-4">
              <p className="text-xs text-muted">Account Standing</p>
              <p className="mt-1 text-lg font-bold capitalize text-brand-600">
                {profile.restriction_status.replace(/_/g, " ")}
              </p>
            </Card>
          </div>

          <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
            <Button
              size="sm"
              variant={tab === "active" ? "primary" : "ghost"}
              onClick={() => setTab("active")}
              leftIcon={<Clock className="h-4 w-4" />}
            >
              Active Requests ({activeRequests.length})
            </Button>
            <Button
              size="sm"
              variant={tab === "history" ? "primary" : "ghost"}
              onClick={() => setTab("history")}
              leftIcon={<History className="h-4 w-4" />}
            >
              Borrowing History ({historyRequests.length})
            </Button>
            <Button
              size="sm"
              variant={tab === "recommend" ? "purple" : "ghost"}
              onClick={() => setTab("recommend")}
              leftIcon={<Sparkles className="h-4 w-4" />}
            >
              AI Recommendations
            </Button>
          </div>

          {tab === "active" && (
            <div className="space-y-4">
              {activeRequests.length === 0 ? (
                <EmptyState
                  title="No active requests"
                  description="Browse the marketplace to request a free lending or donated laptop."
                  action={
                    <Link href="/marketplace">
                      <Button>Explore Marketplace</Button>
                    </Link>
                  }
                />
              ) : (
                activeRequests.map((req) => {
                  const daysLeft = getDaysRemaining(req.due_at);
                  const showChat = [
                    "approved",
                    "handed_over",
                    "return_pending",
                    "overdue",
                  ].includes(req.status);

                  return (
                    <Card key={req.id} className="space-y-4">
                      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-base font-bold text-foreground">
                              {req.laptop?.brand} {req.laptop?.model}
                            </h3>
                            <Badge variant={statusBadgeVariant(req.status)}>
                              {req.status.replace(/_/g, " ")}
                            </Badge>
                            {req.laptop?.listing_type && (
                              <Badge variant="purple">{req.laptop.listing_type}</Badge>
                            )}
                          </div>
                          <p className="mt-1 text-xs text-muted">
                            Course: {req.course_or_need} &bull; Requested:{" "}
                            {formatDate(req.created_at)}
                          </p>
                          <p className="mt-2 text-sm text-foreground">{req.purpose}</p>
                        </div>

                        <div className="flex flex-col items-start gap-2 sm:items-end">
                          {req.due_at && (
                            <Badge
                              variant={
                                daysLeft !== null && daysLeft < 0
                                  ? "red"
                                  : daysLeft !== null && daysLeft <= 5
                                    ? "amber"
                                    : "blue"
                              }
                            >
                              {daysLeft !== null && daysLeft < 0
                                ? `Overdue by ${Math.abs(daysLeft)} day(s)`
                                : `${daysLeft} day(s) remaining (Due ${formatDate(req.due_at)})`}
                            </Badge>
                          )}

                          {["pending", "approved"].includes(req.status) && (
                            <Button
                              size="sm"
                              variant="outline"
                              isLoading={busyId === req.id}
                              onClick={() => handleAction(req.id, "cancel")}
                            >
                              Cancel Request
                            </Button>
                          )}

                          {["handed_over", "overdue"].includes(req.status) &&
                            req.laptop?.listing_type !== "donation" && (
                              <Button
                                size="sm"
                                variant="purple"
                                isLoading={busyId === req.id}
                                leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
                                onClick={() =>
                                  handleAction(req.id, "student_confirm_return")
                                }
                              >
                                Confirm Return
                              </Button>
                            )}

                          {req.status === "return_pending" && (
                            <Badge variant="blue">
                              <CheckCircle2 className="h-3 w-3" /> Return confirmed by you; awaiting owner
                            </Badge>
                          )}
                        </div>
                      </div>

                      {showChat && req.owner && (
                        <E2EEHandoverChat
                          requestId={req.id}
                          currentUserId={profile.id}
                          peerUserId={req.owner_id}
                          peerName={req.owner.full_name}
                          peerPublicKeyString={req.owner.e2ee_public_key}
                          mySavedPublicKey={profile.e2ee_public_key}
                        />
                      )}
                    </Card>
                  );
                })
              )}
            </div>
          )}

          {tab === "history" && (
            <div className="space-y-3">
              {historyRequests.length === 0 ? (
                <EmptyState
                  title="No past borrowing history"
                  description="Completed returns and past requests will appear here."
                />
              ) : (
                historyRequests.map((req) => (
                  <Card key={req.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                    <div>
                      <p className="font-semibold text-foreground">
                        {req.laptop?.brand} {req.laptop?.model}
                      </p>
                      <p className="text-xs text-muted">
                        {req.course_or_need} &bull; Updated {formatDate(req.updated_at)}
                      </p>
                      {req.decision_note && (
                        <p className="mt-1 text-xs text-muted">Note: {req.decision_note}</p>
                      )}
                    </div>
                    <Badge variant={statusBadgeVariant(req.status)}>{req.status}</Badge>
                  </Card>
                ))
              )}
            </div>
          )}

          {tab === "recommend" && (
            <Card className="space-y-4">
              <form onSubmit={fetchRecommendations} className="grid gap-3 sm:grid-cols-3">
                <Input
                  label="Course / Branch"
                  value={course}
                  onChange={(e) => setCourse(e.target.value)}
                  required
                />
                <Input
                  label="Software / Workload"
                  value={workload}
                  onChange={(e) => setWorkload(e.target.value)}
                  required
                />
                <div className="flex items-end">
                  <Button type="submit" variant="purple" className="w-full" isLoading={loadingRecs}>
                    Get AI Matches
                  </Button>
                </div>
              </form>

              {recs.length > 0 && (
                <div className="grid gap-4 md:grid-cols-3">
                  {recs.map((rec) => (
                    <Card key={rec.laptopId} className="p-4">
                      <Badge variant="purple">{rec.score}% Fit</Badge>
                      <h3 className="mt-2 font-bold text-foreground">
                        {rec.laptop.brand} {rec.laptop.model}
                      </h3>
                      <p className="mt-1 text-xs text-muted">{rec.matchReason}</p>
                      <Link href={`/marketplace/${rec.laptopId}`} className="mt-3 block">
                        <Button size="sm" variant="secondary" className="w-full">
                          View &amp; Request
                        </Button>
                      </Link>
                    </Card>
                  ))}
                </div>
              )}
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
