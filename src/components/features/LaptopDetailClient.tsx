"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CalendarClock,
  Cpu,
  Flag,
  HardDrive,
  Laptop as LaptopIcon,
  MapPin,
  ShieldCheck,
} from "lucide-react";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input, Select, Textarea } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { CONDITION_LABELS, ROLE_LABELS, formatDate } from "@/lib/utils";
import type { Laptop, Profile } from "@/types/database";

export function LaptopDetailClient({
  laptop,
  profile,
}: {
  laptop: Laptop;
  profile: Profile | null;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [courseOrNeed, setCourseOrNeed] = useState("");
  const [purpose, setPurpose] = useState("");
  const [requestedDays, setRequestedDays] = useState(
    String(Math.min(60, laptop.max_borrow_days || 60))
  );
  const [submitting, setSubmitting] = useState(false);

  const [reportOpen, setReportOpen] = useState(false);
  const [reportCategory, setReportCategory] = useState("Suspicious listing");
  const [reportDesc, setReportDesc] = useState("");
  const [reporting, setReporting] = useState(false);

  const handleRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          laptop_id: laptop.id,
          course_or_need: courseOrNeed,
          purpose,
          requested_days: laptop.listing_type === "donation" ? 0 : Number(requestedDays),
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast({ type: "error", title: data.error ?? "Request failed" });
        return;
      }
      toast({
        type: "success",
        title: "Request sent!",
        description: "Redirecting to your Student Dashboard...",
      });
      router.push("/dashboard/student");
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  };

  const handleReport = async (e: React.FormEvent) => {
    e.preventDefault();
    setReporting(true);
    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          laptop_id: laptop.id,
          target_user_id: laptop.owner_id,
          category: reportCategory,
          description: reportDesc,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast({ type: "error", title: data.error ?? "Could not submit report" });
        return;
      }
      toast({ type: "success", title: "Report submitted to administrators" });
      setReportOpen(false);
      setReportDesc("");
    } finally {
      setReporting(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <Link
        href="/marketplace"
        className="mb-6 inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" /> Back to Marketplace
      </Link>

      <div className="grid gap-8 lg:grid-cols-12">
        <div className="lg:col-span-7 space-y-6">
          <Card padding="none" className="overflow-hidden">
            <div className="h-72 w-full bg-slate-100 sm:h-80 dark:bg-slate-900">
              {laptop.image_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={laptop.image_url}
                  alt={`${laptop.brand} ${laptop.model}`}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full items-center justify-center text-muted">
                  <LaptopIcon className="h-16 w-16" />
                </div>
              )}
            </div>
            <div className="p-6">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={laptop.listing_type === "donation" ? "purple" : "blue"}>
                  {laptop.listing_type === "donation" ? "Permanent Donation" : "Semester Lending"}
                </Badge>
                <Badge variant={laptop.status === "available" ? "green" : "amber"}>
                  {laptop.status.replace("_", " ")}
                </Badge>
                <Badge variant="outline">
                  Condition: {CONDITION_LABELS[laptop.condition] ?? laptop.condition}
                </Badge>
              </div>

              <h1 className="mt-3 text-2xl font-extrabold text-foreground sm:text-3xl">
                {laptop.title}
              </h1>
              <p className="mt-1 text-sm font-medium text-brand-600 dark:text-brand-400">
                {laptop.brand} {laptop.model}
              </p>

              <p className="mt-4 text-sm leading-relaxed text-muted">{laptop.description}</p>

              <div className="mt-6 grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl bg-surface-elevated p-3.5 text-xs">
                  <span className="flex items-center gap-1.5 font-semibold text-foreground">
                    <Cpu className="h-4 w-4 text-brand-600" /> Processor
                  </span>
                  <p className="mt-1 text-muted">{laptop.processor}</p>
                </div>
                <div className="rounded-xl bg-surface-elevated p-3.5 text-xs">
                  <span className="flex items-center gap-1.5 font-semibold text-foreground">
                    <HardDrive className="h-4 w-4 text-accent-600" /> Memory &amp; Storage
                  </span>
                  <p className="mt-1 text-muted">
                    {laptop.ram_gb}GB RAM &bull; {laptop.storage_gb}GB {laptop.storage_type}
                  </p>
                </div>
                <div className="rounded-xl bg-surface-elevated p-3.5 text-xs">
                  <span className="flex items-center gap-1.5 font-semibold text-foreground">
                    <MapPin className="h-4 w-4 text-indigo-600" /> Pickup Location
                  </span>
                  <p className="mt-1 text-muted">{laptop.location ?? "Campus"}</p>
                </div>
                <div className="rounded-xl bg-surface-elevated p-3.5 text-xs">
                  <span className="flex items-center gap-1.5 font-semibold text-foreground">
                    <CalendarClock className="h-4 w-4 text-emerald-600" /> Lending Window
                  </span>
                  <p className="mt-1 text-muted">
                    {laptop.listing_type === "donation"
                      ? "Permanent transfer (no return)"
                      : `Up to ${laptop.max_borrow_days} days`}
                  </p>
                </div>
              </div>
            </div>
          </Card>
        </div>

        <div className="lg:col-span-5 space-y-6">
          <Card>
            <p className="text-xs font-semibold uppercase tracking-wider text-muted">
              Listed By
            </p>
            <div className="mt-2 flex items-center justify-between gap-2">
              <div>
                <p className="font-bold text-foreground">
                  {laptop.owner?.full_name ?? "Verified Contributor"}
                </p>
                <p className="text-xs text-muted">
                  {laptop.owner?.role ? ROLE_LABELS[laptop.owner.role] : "Donor"} &bull;{" "}
                  {laptop.owner?.institution ?? "Partner"}
                </p>
              </div>
              {laptop.owner?.is_verified && (
                <Badge variant="green">
                  <ShieldCheck className="h-3 w-3" /> Verified
                </Badge>
              )}
            </div>
            <p className="mt-3 text-xs text-muted">Posted {formatDate(laptop.created_at)}</p>
          </Card>

          <Card>
            <h2 className="text-lg font-bold text-foreground">
              {laptop.listing_type === "donation" ? "Claim This Donation" : "Request to Borrow"}
            </h2>
            {laptop.status !== "available" ? (
              <p className="mt-2 text-sm text-amber-600">
                This laptop is currently <strong>{laptop.status}</strong> and not accepting new requests.
              </p>
            ) : !profile ? (
              <div className="mt-3 space-y-3">
                <p className="text-sm text-muted">
                  Sign in with a Student account to request this device for free.
                </p>
                <Link href="/auth/student" className="block">
                  <Button className="w-full">Sign In as Student</Button>
                </Link>
              </div>
            ) : profile.role !== "student" ? (
              <p className="mt-2 text-sm text-muted">
                Signed in as <strong>{ROLE_LABELS[profile.role]}</strong>. Only student accounts can submit borrow or claim requests.
              </p>
            ) : (
              <form onSubmit={handleRequest} className="mt-4 space-y-4">
                <Input
                  label="Course / Academic Program"
                  required
                  value={courseOrNeed}
                  onChange={(e) => setCourseOrNeed(e.target.value)}
                  placeholder="e.g. Undergraduate — Data Structures"
                />
                {laptop.listing_type === "lending" && (
                  <Input
                    label={`Borrow Duration (days, max ${laptop.max_borrow_days})`}
                    type="number"
                    min={7}
                    max={laptop.max_borrow_days || 365}
                    required
                    value={requestedDays}
                    onChange={(e) => setRequestedDays(e.target.value)}
                  />
                )}
                <Textarea
                  label="Statement of Need"
                  required
                  value={purpose}
                  onChange={(e) => setPurpose(e.target.value)}
                  placeholder="Briefly describe how this laptop helps your coursework..."
                />
                <Button type="submit" className="w-full" size="lg" isLoading={submitting}>
                  Submit Free Request
                </Button>
              </form>
            )}

            {profile && (
              <button
                type="button"
                onClick={() => setReportOpen(true)}
                className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-muted hover:text-rose-600"
              >
                <Flag className="h-3.5 w-3.5" /> Report suspicious listing
              </button>
            )}
          </Card>
        </div>
      </div>

      <Modal
        isOpen={reportOpen}
        onClose={() => setReportOpen(false)}
        title="Report Listing"
        description="Reports are screened by AI moderation and routed to administrators."
      >
        <form onSubmit={handleReport} className="space-y-4">
          <Select
            label="Issue Category"
            value={reportCategory}
            onChange={(e) => setReportCategory(e.target.value)}
            options={[
              { value: "Suspicious listing", label: "Suspicious or stolen-looking device" },
              { value: "Fee requested", label: "Donor asked for fee/deposit" },
              { value: "Inappropriate content", label: "Inappropriate text or photo" },
              { value: "Other", label: "Other safety concern" },
            ]}
          />
          <Textarea
            label="Details"
            required
            value={reportDesc}
            onChange={(e) => setReportDesc(e.target.value)}
            placeholder="Describe what looks wrong..."
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setReportOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="danger" isLoading={reporting}>
              Submit Report
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
