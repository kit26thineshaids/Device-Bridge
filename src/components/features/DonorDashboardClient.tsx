"use client";

import React, { useState } from "react";
import {
  Check,
  Edit3,
  Inbox,
  Laptop as LaptopIcon,
  LayoutDashboard,
  PackageCheck,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
  User,
  X,
} from "lucide-react";
import { Sidebar } from "@/components/ui/Sidebar";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input, Select, Textarea } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { EmptyState } from "@/components/ui/EmptyState";
import { useToast } from "@/components/ui/Toast";
import { RestrictionBanner } from "@/components/features/RestrictionBanner";
import { E2EEHandoverChat } from "@/components/features/E2EEHandoverChat";
import { CONDITION_LABELS, formatDate, getDaysRemaining } from "@/lib/utils";
import type {
  BorrowRequest,
  Laptop,
  LaptopCondition,
  ListingType,
  Profile,
} from "@/types/database";

const EMPTY_FORM = {
  title: "",
  brand: "",
  model: "",
  processor: "",
  ram_gb: "8",
  storage_gb: "256",
  storage_type: "SSD" as "SSD" | "HDD" | "NVMe",
  condition: "good" as LaptopCondition,
  listing_type: "lending" as ListingType,
  max_borrow_days: "90",
  location: "",
  description: "",
};

export function DonorDashboardClient({
  profile,
  initialLaptops,
  initialRequests,
}: {
  profile: Profile;
  initialLaptops: Laptop[];
  initialRequests: BorrowRequest[];
}) {
  const { toast } = useToast();
  const [laptops, setLaptops] = useState<Laptop[]>(initialLaptops);
  const [requests, setRequests] = useState<BorrowRequest[]>(initialRequests);
  const [tab, setTab] = useState<"listings" | "requests" | "borrowed">("listings");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [imageMime, setImageMime] = useState<
    "image/jpeg" | "image/png" | "image/webp" | null
  >(null);
  const [saving, setSaving] = useState(false);
  const [moderationWarning, setModerationWarning] = useState<string | null>(null);
  const [busyReqId, setBusyReqId] = useState<string | null>(null);

  const refreshAll = async () => {
    const [lapRes, reqRes] = await Promise.all([
      fetch("/api/laptops?mine=true", { cache: "no-store" }),
      fetch("/api/requests", { cache: "no-store" }),
    ]);
    if (lapRes.ok) {
      const data = (await lapRes.json()) as { laptops: Laptop[] };
      setLaptops(data.laptops ?? []);
    }
    if (reqRes.ok) {
      const data = (await reqRes.json()) as { requests: BorrowRequest[] };
      setRequests(data.requests ?? []);
    }
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      toast({ type: "error", title: "Only JPEG, PNG, or WebP images are allowed" });
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast({ type: "error", title: "Image must be 5MB or smaller" });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setImageBase64(String(reader.result ?? ""));
      setImageMime(file.type as "image/jpeg" | "image/png" | "image/webp");
    };
    reader.readAsDataURL(file);
  };

  const openCreateModal = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setImageBase64(null);
    setImageMime(null);
    setModerationWarning(null);
    setModalOpen(true);
  };

  const openEditModal = (l: Laptop) => {
    setEditingId(l.id);
    setForm({
      title: l.title,
      brand: l.brand,
      model: l.model,
      processor: l.processor,
      ram_gb: String(l.ram_gb),
      storage_gb: String(l.storage_gb),
      storage_type: l.storage_type,
      condition: l.condition,
      listing_type: l.listing_type,
      max_borrow_days: String(l.max_borrow_days),
      location: l.location ?? "",
      description: l.description,
    });
    setImageBase64(null);
    setImageMime(null);
    setModerationWarning(null);
    setModalOpen(true);
  };

  const handleSaveListing = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setModerationWarning(null);

    try {
      const payload = {
        ...form,
        ram_gb: Number(form.ram_gb),
        storage_gb: Number(form.storage_gb),
        max_borrow_days:
          form.listing_type === "donation" ? 0 : Number(form.max_borrow_days),
        image_base64: imageBase64,
        image_mime: imageMime,
      };

      const res = await fetch(
        editingId ? `/api/laptops/${editingId}` : "/api/laptops",
        {
          method: editingId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );

      const data = (await res.json()) as {
        error?: string;
        moderated?: boolean;
        severity?: string;
      };

      if (!res.ok) {
        if (data.moderated) {
          setModerationWarning(data.error ?? "Flagged by AI moderation.");
        }
        toast({
          type: "error",
          title: data.moderated ? "Listing Blocked by AI Moderation" : "Save failed",
          description: data.error,
        });
        return;
      }

      toast({
        type: "success",
        title: editingId
          ? "Listing updated"
          : "Submitted for admin approval!",
        description: editingId
          ? undefined
          : "Your laptop will appear in the Marketplace once an administrator approves it.",
      });
      setModalOpen(false);
      await refreshAll();
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteListing = async (id: string) => {
    const res = await fetch(`/api/laptops/${id}`, { method: "DELETE" });
    if (res.ok) {
      toast({ type: "info", title: "Listing removed" });
      await refreshAll();
    } else {
      toast({ type: "error", title: "Could not delete listing" });
    }
  };

  const handleRequestAction = async (
    requestId: string,
    action: "approve" | "reject" | "handover" | "owner_confirm_return",
    note?: string
  ) => {
    setBusyReqId(requestId);
    try {
      const res = await fetch(`/api/requests/${requestId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, decision_note: note }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast({ type: "error", title: data.error ?? "Action failed" });
        return;
      }
      toast({ type: "success", title: `Request updated (${action.replace(/_/g, " ")})` });
      await refreshAll();
    } finally {
      setBusyReqId(null);
    }
  };

  const incomingRequests = requests.filter((r) =>
    ["pending", "approved"].includes(r.status)
  );
  const activeBorrowed = requests.filter((r) =>
    ["handed_over", "return_pending", "overdue", "returned"].includes(r.status)
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <RestrictionBanner profile={profile} />

      <div className="flex flex-col gap-6 lg:flex-row">
        <Sidebar
          title="Contributor Console"
          subtitle={profile.role === "faculty_senior" ? "Faculty / Senior" : "Donor / IT"}
          items={[
            {
              label: "Dashboard Overview",
              href: "/dashboard/donor",
              icon: <LayoutDashboard className="h-4 w-4" />,
              badge: incomingRequests.filter((r) => r.status === "pending").length,
            },
            {
              label: "Public Marketplace",
              href: "/marketplace",
              icon: <LaptopIcon className="h-4 w-4" />,
            },
            {
              label: "Profile & E2EE Key",
              href: "/profile",
              icon: <User className="h-4 w-4" />,
            },
          ]}
          footer={
            profile.role === "donor" ? (
              <Button className="w-full" variant="purple" onClick={openCreateModal} leftIcon={<Plus className="h-4 w-4" />}>
                Add Laptop
              </Button>
            ) : null
          }
        />

        <div className="min-w-0 flex-1 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl font-extrabold text-foreground">
                {profile.role === "donor" ? "Donor Dashboard" : "Faculty Dashboard"}
              </h1>
              <p className="text-sm text-muted">
                {profile.role === "donor"
                  ? "Submit laptops for admin approval, review student requests, and coordinate E2EE handovers."
                  : "Only Donor accounts can list or give laptops. You can track existing requests and handovers here."}
              </p>
            </div>
            {profile.role === "donor" && (
              <Button variant="purple" onClick={openCreateModal} leftIcon={<Plus className="h-4 w-4" />}>
                List New Laptop
              </Button>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <Card className="p-4">
              <p className="text-xs text-muted">Total Listings</p>
              <p className="mt-1 text-2xl font-bold text-foreground">{laptops.length}</p>
            </Card>
            <Card className="p-4">
              <p className="text-xs text-muted">Pending Approvals</p>
              <p className="mt-1 text-2xl font-bold text-brand-600">
                {requests.filter((r) => r.status === "pending").length}
              </p>
            </Card>
            <Card className="p-4">
              <p className="text-xs text-muted">Currently Out / Donated</p>
              <p className="mt-1 text-2xl font-bold text-accent-600">
                {
                  laptops.filter((l) => ["borrowed", "donated"].includes(l.status))
                    .length
                }
              </p>
            </Card>
          </div>

          <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
            <Button
              size="sm"
              variant={tab === "listings" ? "primary" : "ghost"}
              onClick={() => setTab("listings")}
              leftIcon={<LaptopIcon className="h-4 w-4" />}
            >
              My Listings ({laptops.length})
            </Button>
            <Button
              size="sm"
              variant={tab === "requests" ? "primary" : "ghost"}
              onClick={() => setTab("requests")}
              leftIcon={<Inbox className="h-4 w-4" />}
            >
              Incoming Requests ({incomingRequests.length})
            </Button>
            <Button
              size="sm"
              variant={tab === "borrowed" ? "primary" : "ghost"}
              onClick={() => setTab("borrowed")}
              leftIcon={<PackageCheck className="h-4 w-4" />}
            >
              Handovers &amp; Returns ({activeBorrowed.length})
            </Button>
          </div>

          {tab === "listings" && (
            <div className="grid gap-4 md:grid-cols-2">
              {laptops.length === 0 ? (
                <div className="md:col-span-2">
                  <EmptyState
                    title="No laptops listed yet"
                    description="List an unused laptop for lending or donation to support a student in need."
                    action={
                      <Button variant="purple" onClick={openCreateModal}>
                        Add First Laptop
                      </Button>
                    }
                  />
                </div>
              ) : (
                laptops.map((l) => (
                  <Card key={l.id} className="flex flex-col justify-between gap-4">
                    <div className="flex gap-4">
                      <div className="h-20 w-24 shrink-0 overflow-hidden rounded-xl bg-slate-100 dark:bg-slate-900">
                        {l.image_url ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={l.image_url}
                            alt={l.model}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full items-center justify-center text-muted">
                            <LaptopIcon className="h-7 w-7" />
                          </div>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap gap-1.5">
                          <Badge variant={l.listing_type === "donation" ? "purple" : "blue"}>
                            {l.listing_type}
                          </Badge>
                          <Badge variant={l.status === "available" ? "green" : "amber"}>
                            {l.status}
                          </Badge>
                        </div>
                        <h3 className="mt-1.5 truncate font-bold text-foreground">
                          {l.brand} {l.model}
                        </h3>
                        <p className="truncate text-xs text-muted">
                          {l.processor} &bull; {l.ram_gb}GB RAM &bull; {l.storage_gb}GB{" "}
                          {l.storage_type}
                        </p>
                        <p className="mt-1 text-xs text-muted">
                          {CONDITION_LABELS[l.condition]} &bull; {l.location}
                        </p>
                      </div>
                    </div>
                    <div className="flex justify-end gap-2 border-t border-slate-200 pt-3 dark:border-slate-800">
                      <Button
                        size="sm"
                        variant="outline"
                        leftIcon={<Edit3 className="h-3.5 w-3.5" />}
                        onClick={() => openEditModal(l)}
                      >
                        Edit
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                        leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                        onClick={() => handleDeleteListing(l.id)}
                      >
                        Delete
                      </Button>
                    </div>
                  </Card>
                ))
              )}
            </div>
          )}

          {tab === "requests" && (
            <div className="space-y-4">
              {incomingRequests.length === 0 ? (
                <EmptyState
                  title="No pending incoming requests"
                  description="Student requests for your listed laptops will appear here for approval."
                />
              ) : (
                incomingRequests.map((req) => (
                  <Card key={req.id} className="space-y-4">
                    <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-bold text-foreground">
                            {req.student?.full_name ?? "Student"}
                          </h3>
                          <Badge variant={req.status === "approved" ? "green" : "amber"}>
                            {req.status}
                          </Badge>
                          {req.student?.is_verified && (
                            <Badge variant="blue">Verified Student</Badge>
                          )}
                        </div>
                        <p className="mt-1 text-xs text-muted">
                          Laptop: <strong>{req.laptop?.brand} {req.laptop?.model}</strong> &bull;
                          Course: {req.course_or_need}
                          {req.requested_days > 0 ? ` • ${req.requested_days} days` : ""}
                        </p>
                        <p className="mt-2 text-sm text-foreground">{req.purpose}</p>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {req.status === "pending" && (
                          <>
                            <Button
                              size="sm"
                              isLoading={busyReqId === req.id}
                              leftIcon={<Check className="h-3.5 w-3.5" />}
                              onClick={() =>
                                handleRequestAction(req.id, "approve", "Approved for campus handover.")
                              }
                            >
                              Approve
                            </Button>
                            <Button
                              size="sm"
                              variant="danger"
                              isLoading={busyReqId === req.id}
                              leftIcon={<X className="h-3.5 w-3.5" />}
                              onClick={() =>
                                handleRequestAction(req.id, "reject", "Selected another applicant.")
                              }
                            >
                              Reject
                            </Button>
                          </>
                        )}
                        {req.status === "approved" && (
                          <Button
                            size="sm"
                            variant="purple"
                            isLoading={busyReqId === req.id}
                            leftIcon={<PackageCheck className="h-3.5 w-3.5" />}
                            onClick={() =>
                              handleRequestAction(req.id, "handover", "Device handed over to student.")
                            }
                          >
                            Mark Handed Over
                          </Button>
                        )}
                      </div>
                    </div>

                    {req.status === "approved" && req.student && (
                      <E2EEHandoverChat
                        requestId={req.id}
                        currentUserId={profile.id}
                        peerUserId={req.student_id}
                        peerName={req.student.full_name}
                        peerPublicKeyString={req.student.e2ee_public_key}
                        mySavedPublicKey={profile.e2ee_public_key}
                      />
                    )}
                  </Card>
                ))
              )}
            </div>
          )}

          {tab === "borrowed" && (
            <div className="space-y-4">
              {activeBorrowed.length === 0 ? (
                <EmptyState
                  title="No handed-over devices yet"
                  description="Approved laptops marked as handed over will appear here for tracking and return confirmation."
                />
              ) : (
                activeBorrowed.map((req) => {
                  const daysLeft = getDaysRemaining(req.due_at);
                  return (
                    <Card key={req.id} className="space-y-4">
                      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="font-bold text-foreground">
                              {req.laptop?.brand} {req.laptop?.model}
                            </h3>
                            <Badge
                              variant={
                                req.status === "returned"
                                  ? "green"
                                  : req.status === "overdue"
                                    ? "red"
                                    : "blue"
                              }
                            >
                              {req.status.replace(/_/g, " ")}
                            </Badge>
                          </div>
                          <p className="mt-1 text-xs text-muted">
                            Recipient: <strong>{req.student?.full_name}</strong> &bull; Handed over:{" "}
                            {formatDate(req.handover_at)}
                            {req.due_at ? ` • Due: ${formatDate(req.due_at)}` : " • Permanent Donation"}
                          </p>
                          {daysLeft !== null && req.status !== "returned" && (
                            <p className="mt-1 text-xs font-semibold text-brand-600">
                              {daysLeft < 0
                                ? `Overdue by ${Math.abs(daysLeft)} day(s)`
                                : `${daysLeft} day(s) left`}
                            </p>
                          )}
                        </div>

                        {["handed_over", "return_pending", "overdue"].includes(req.status) &&
                          req.laptop?.listing_type !== "donation" && (
                            <Button
                              size="sm"
                              variant="purple"
                              isLoading={busyReqId === req.id}
                              leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
                              onClick={() =>
                                handleRequestAction(
                                  req.id,
                                  "owner_confirm_return",
                                  "Laptop inspected and returned in good condition."
                                )
                              }
                            >
                              Confirm Return Receipt
                            </Button>
                          )}
                      </div>

                      {["handed_over", "return_pending", "overdue"].includes(req.status) &&
                        req.student && (
                          <E2EEHandoverChat
                            requestId={req.id}
                            currentUserId={profile.id}
                            peerUserId={req.student_id}
                            peerName={req.student.full_name}
                            peerPublicKeyString={req.student.e2ee_public_key}
                            mySavedPublicKey={profile.e2ee_public_key}
                          />
                        )}
                    </Card>
                  );
                })
              )}
            </div>
          )}
        </div>
      </div>

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? "Edit Laptop Listing" : "List a Laptop for Students"}
        description="Every listing and image passes server-side AI moderation before publication."
        size="lg"
      >
        <form onSubmit={handleSaveListing} className="space-y-4">
          {moderationWarning && (
            <div className="rounded-xl border border-rose-300 bg-rose-50 p-3 text-xs text-rose-800 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-200">
              <strong>AI Moderation Blocked Submission:</strong> {moderationWarning}
            </div>
          )}

          <Input
            label="Listing Title"
            required
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="e.g. ThinkPad T14 Gen 2 — Developer Ready"
          />

          <div className="grid gap-3 sm:grid-cols-3">
            <Input
              label="Brand"
              required
              value={form.brand}
              onChange={(e) => setForm({ ...form, brand: e.target.value })}
              placeholder="Lenovo"
            />
            <Input
              label="Model"
              required
              value={form.model}
              onChange={(e) => setForm({ ...form, model: e.target.value })}
              placeholder="ThinkPad T14"
            />
            <Input
              label="Processor"
              required
              value={form.processor}
              onChange={(e) => setForm({ ...form, processor: e.target.value })}
              placeholder="Intel Core i7-1165G7"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-4">
            <Input
              label="RAM (GB)"
              type="number"
              min={2}
              max={512}
              required
              value={form.ram_gb}
              onChange={(e) => setForm({ ...form, ram_gb: e.target.value })}
            />
            <Input
              label="Storage (GB)"
              type="number"
              min={32}
              max={16384}
              required
              value={form.storage_gb}
              onChange={(e) => setForm({ ...form, storage_gb: e.target.value })}
            />
            <Select
              label="Storage Type"
              value={form.storage_type}
              onChange={(e) =>
                setForm({
                  ...form,
                  storage_type: e.target.value as "SSD" | "HDD" | "NVMe",
                })
              }
              options={[
                { value: "NVMe", label: "NVMe" },
                { value: "SSD", label: "SSD" },
                { value: "HDD", label: "HDD" },
              ]}
            />
            <Select
              label="Condition"
              value={form.condition}
              onChange={(e) =>
                setForm({ ...form, condition: e.target.value as LaptopCondition })
              }
              options={[
                { value: "like_new", label: "Like New" },
                { value: "good", label: "Good" },
                { value: "fair", label: "Fair" },
                { value: "needs_minor_repair", label: "Minor Repair" },
              ]}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <Select
              label="Listing Type"
              value={form.listing_type}
              onChange={(e) =>
                setForm({ ...form, listing_type: e.target.value as ListingType })
              }
              options={[
                { value: "lending", label: "Temporary Lending" },
                { value: "donation", label: "Permanent Donation" },
              ]}
            />
            {form.listing_type === "lending" && (
              <Input
                label="Max Borrow Days"
                type="number"
                min={7}
                max={365}
                value={form.max_borrow_days}
                onChange={(e) => setForm({ ...form, max_borrow_days: e.target.value })}
              />
            )}
            <Input
              label="Campus / Pickup Location"
              required
              value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
              placeholder="Campus Innovation Desk"
            />
          </div>

          <Textarea
            label="Hardware Notes & Battery Condition"
            required
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder="Describe battery health, OS installed, charger included..."
          />

          <div className="rounded-xl border border-dashed border-slate-300 p-4 dark:border-slate-700">
            <label className="flex cursor-pointer items-center justify-between gap-3 text-xs">
              <span className="flex items-center gap-2 font-medium text-foreground">
                <Upload className="h-4 w-4 text-brand-600" />
                {imageBase64 ? "Image attached (ready for AI scan)" : "Upload Laptop Image (JPEG/PNG/WebP, max 5MB)"}
              </span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleImageChange}
                className="hidden"
              />
              <span className="rounded-lg bg-surface-elevated px-3 py-1.5 font-semibold text-brand-600">
                Choose File
              </span>
            </label>
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="purple" isLoading={saving}>
              {editingId ? "Save Changes" : "Screen & Publish"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
