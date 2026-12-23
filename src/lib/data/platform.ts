import "server-only";

import crypto from "node:crypto";
import { isServerSupabaseConfigured } from "@/lib/env.server";
import { createSupabaseAdminClient, createSupabaseServerClient } from "@/lib/supabase/server";
import {
  readDemoDb,
  writeDemoDb,
} from "@/lib/demo/store";
import {
  mapSeverityToRestriction,
  moderateContentWithGemini,
} from "@/lib/ai/moderation";
import { sanitizeText } from "@/lib/utils";
import type {
  AppealRecord,
  BorrowRequest,
  HandoverMessage,
  Laptop,
  LaptopCondition,
  ListingStatus,
  ListingType,
  ModerationLog,
  NotificationItem,
  PlatformStats,
  Profile,
  ReportRecord,
  RestrictionRecord,
  RestrictionStatus,
  UserRole,
  ViolationSeverity,
} from "@/types/database";

const BLOCKED_STATUSES: RestrictionStatus[] = [
  "temporarily_restricted",
  "suspended",
  "permanently_blocked",
];

function isBlockedProfile(profile: Profile): boolean {
  return BLOCKED_STATUSES.includes(profile.restriction_status);
}

async function resolveSignedImageUrl(
  imagePath: string | null,
  existingUrl?: string | null
): Promise<string | null> {
  if (!imagePath) return existingUrl ?? null;
  if (!isServerSupabaseConfigured()) {
    const db = readDemoDb();
    return db.uploaded_images[imagePath] ?? existingUrl ?? null;
  }
  const supabase = createSupabaseAdminClient() ?? (await createSupabaseServerClient());
  if (!supabase) return existingUrl ?? null;
  const { data } = await supabase.storage
    .from("laptop-images")
    .createSignedUrl(imagePath, 60 * 60);
  return data?.signedUrl ?? existingUrl ?? null;
}

export async function getPlatformStats(): Promise<PlatformStats> {
  if (!isServerSupabaseConfigured()) {
    return { studentsSupported: 0, laptopsAvailable: 0, laptopsDonated: 0, successfulReturns: 0 };
  }
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { studentsSupported: 0, laptopsAvailable: 0, laptopsDonated: 0, successfulReturns: 0 };

  const { data, error } = await supabase.rpc("get_platform_stats");
  if (error || !data) {
    return { studentsSupported: 0, laptopsAvailable: 0, laptopsDonated: 0, successfulReturns: 0 };
  }
  return data as PlatformStats;
}

export interface LaptopFilters {
  query?: string;
  ram?: string;
  processor?: string;
  condition?: string;
  listingType?: string;
}

export async function listMarketplaceLaptops(
  filters: LaptopFilters = {}
): Promise<Laptop[]> {
  let items: Laptop[] = [];

  if (!isServerSupabaseConfigured()) {
    return [];
  } else {
    const supabase = await createSupabaseServerClient();
    if (!supabase) return [];
    const { data } = await supabase
      .from("laptops")
      .select(
        "*, owner:profiles!laptops_owner_id_fkey(id, full_name, role, is_verified, institution, department, e2ee_public_key)"
      )
      .eq("status", "available")
      .eq("moderation_status", "approved")
      .order("created_at", { ascending: false });

    const rows = (data as Laptop[] | null) ?? [];
    items = await Promise.all(
      rows.map(async (l) => ({
        ...l,
        image_url: await resolveSignedImageUrl(l.image_path, l.image_url),
      }))
    );
  }

  return items.filter((l) => {
    if (filters.query) {
      const q = filters.query.toLowerCase();
      const hay = `${l.title} ${l.brand} ${l.model} ${l.processor} ${l.description} ${l.location ?? ""}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    if (filters.ram && filters.ram !== "all") {
      const minRam = Number(filters.ram);
      if (!Number.isNaN(minRam) && l.ram_gb < minRam) return false;
    }
    if (filters.processor && filters.processor !== "all") {
      if (!l.processor.toLowerCase().includes(filters.processor.toLowerCase())) {
        return false;
      }
    }
    if (filters.condition && filters.condition !== "all") {
      if (l.condition !== filters.condition) return false;
    }
    if (filters.listingType && filters.listingType !== "all") {
      if (l.listing_type !== filters.listingType) return false;
    }
    return true;
  });
}

export async function getLaptopById(id: string): Promise<Laptop | null> {
  if (!isServerSupabaseConfigured()) {
    return null;
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;
  const { data } = await supabase
    .from("laptops")
    .select(
      "*, owner:profiles!laptops_owner_id_fkey(id, full_name, role, is_verified, institution, department, e2ee_public_key)"
    )
    .eq("id", id)
    .single();

  if (!data) return null;
  const laptop = data as Laptop;
  laptop.image_url = await resolveSignedImageUrl(laptop.image_path, laptop.image_url);
  return laptop;
}

export async function listOwnerLaptops(ownerId: string): Promise<Laptop[]> {
  if (!isServerSupabaseConfigured()) {
    return [];
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return [];
  const { data } = await supabase
    .from("laptops")
    .select("*")
    .eq("owner_id", ownerId)
    .order("created_at", { ascending: false });

  const rows = (data as Laptop[] | null) ?? [];
  return Promise.all(
    rows.map(async (l) => ({
      ...l,
      image_url: await resolveSignedImageUrl(l.image_path, l.image_url),
    }))
  );
}

export async function createNotification(params: {
  userId: string;
  title: string;
  message: string;
  type: NotificationItem["type"];
  link?: string | null;
}) {
  if (!isServerSupabaseConfigured()) {
    const db = readDemoDb();
    db.notifications.unshift({
      id: crypto.randomUUID(),
      user_id: params.userId,
      title: params.title,
      message: params.message,
      type: params.type,
      is_read: false,
      link: params.link ?? null,
      created_at: new Date().toISOString(),
    });
    writeDemoDb(db);
    return;
  }

  const admin = createSupabaseAdminClient();
  if (!admin) return;
  await admin.from("notifications").insert({
    user_id: params.userId,
    title: params.title,
    message: params.message,
    type: params.type,
    link: params.link ?? null,
  });
}

export async function notifyAdmins(title: string, message: string, link = "/admin") {
  if (!isServerSupabaseConfigured()) {
    const db = readDemoDb();
    const admins = db.profiles.filter((p) => p.role === "admin");
    for (const a of admins) {
      db.notifications.unshift({
        id: crypto.randomUUID(),
        user_id: a.id,
        title,
        message,
        type: "admin_alert",
        is_read: false,
        link,
        created_at: new Date().toISOString(),
      });
    }
    writeDemoDb(db);
    return;
  }

  const admin = createSupabaseAdminClient();
  if (!admin) return;
  const { data: admins } = await admin
    .from("profiles")
    .select("id")
    .eq("role", "admin");
  if (!admins?.length) return;
  await admin.from("notifications").insert(
    admins.map((a) => ({
      user_id: a.id,
      title,
      message,
      type: "admin_alert",
      link,
    }))
  );
}

/**
 * Shared server-side moderation enforcement:
 * Runs Gemini/demo classifier, writes moderation_logs, applies penalty ladder if flagged,
 * notifies user + admins, and returns whether publication should be blocked.
 */
export async function enforceModeration(params: {
  user: Profile;
  contentType: "listing" | "image" | "request" | "report" | "appeal" | "chat";
  contentRef?: string | null;
  text: string;
  imageBase64?: string | null;
  imageMime?: "image/jpeg" | "image/png" | "image/webp" | null;
}) {
  const decision = await moderateContentWithGemini({
    contentType: params.contentType,
    text: params.text,
    imageBase64: params.imageBase64,
    imageMime: params.imageMime,
  });

  const preview = sanitizeText(params.text).slice(0, 220) || `[${params.contentType} upload]`;

  if (!isServerSupabaseConfigured()) {
    const db = readDemoDb();
    const logId = crypto.randomUUID();
    db.moderation_logs.unshift({
      id: logId,
      user_id: params.user.id,
      content_type: params.contentType,
      content_ref: params.contentRef ?? null,
      content_preview: preview,
      flagged: decision.flagged,
      category: decision.category,
      confidence: decision.confidence,
      severity: decision.severity,
      model_output: decision.rawOutput,
      admin_reviewed: false,
      admin_decision: "pending",
      created_at: new Date().toISOString(),
    });

    if (decision.flagged) {
      const targetProfile = db.profiles.find((p) => p.id === params.user.id);
      const priorWarnings = targetProfile?.warning_count ?? 0;
      const penalty = mapSeverityToRestriction(decision.severity, priorWarnings);
      const expiresAt = penalty.expiresDays
        ? new Date(Date.now() + penalty.expiresDays * 86400000).toISOString()
        : null;

      db.restrictions.unshift({
        id: crypto.randomUUID(),
        user_id: params.user.id,
        issued_by: null,
        severity: decision.severity,
        status_applied: penalty.status,
        reason: decision.reason,
        expires_at: expiresAt,
        is_active: true,
        created_at: new Date().toISOString(),
      });

      if (targetProfile) {
        targetProfile.restriction_status = penalty.status;
        targetProfile.restriction_reason = decision.reason;
        targetProfile.restricted_until = expiresAt;
        if (decision.severity === "low") {
          targetProfile.warning_count += 1;
        }
        targetProfile.updated_at = new Date().toISOString();
      }

      db.notifications.unshift({
        id: crypto.randomUUID(),
        user_id: params.user.id,
        title:
          penalty.status === "warned"
            ? "Account Safety Warning"
            : "Account Restricted by Moderation",
        message: `${decision.reason} Status applied: ${penalty.status.replace("_", " ")}. You can review rules or appeal on /restrictions.`,
        type: penalty.status === "warned" ? "warning" : "restriction",
        is_read: false,
        link: "/restrictions",
        created_at: new Date().toISOString(),
      });

      const admins = db.profiles.filter((p) => p.role === "admin");
      for (const a of admins) {
        db.notifications.unshift({
          id: crypto.randomUUID(),
          user_id: a.id,
          title: `AI Moderation Flag (${decision.severity.toUpperCase()})`,
          message: `${params.user.full_name} flagged for ${decision.category} (${Math.round(decision.confidence * 100)}% confidence).`,
          type: "admin_alert",
          is_read: false,
          link: "/admin",
          created_at: new Date().toISOString(),
        });
      }
    }

    writeDemoDb(db);
    return decision;
  }

  const admin = createSupabaseAdminClient();
  const penalty = decision.flagged
    ? mapSeverityToRestriction(decision.severity, params.user.warning_count)
    : null;
  const expiresAt =
    penalty && penalty.expiresDays
      ? new Date(Date.now() + penalty.expiresDays * 86400000).toISOString()
      : null;

  if (admin) {
    await admin.from("moderation_logs").insert({
      user_id: params.user.id,
      content_type: params.contentType,
      content_ref: params.contentRef ?? null,
      content_preview: preview,
      flagged: decision.flagged,
      category: decision.category,
      confidence: decision.confidence,
      severity: decision.severity,
      model_output: decision.rawOutput,
    });

    if (decision.flagged && penalty) {
      await admin.from("restrictions").insert({
        user_id: params.user.id,
        issued_by: null,
        severity: decision.severity,
        status_applied: penalty.status,
        reason: decision.reason,
        expires_at: expiresAt,
        is_active: true,
      });

      await createNotification({
        userId: params.user.id,
        title:
          penalty.status === "warned"
            ? "Account Safety Warning"
            : "Account Blocked by AI Safety Bot",
        message: `${decision.reason} Status applied: ${penalty.status.replace(/_/g, " ")}.`,
        type: penalty.status === "warned" ? "warning" : "restriction",
        link: "/restrictions",
      });

      await notifyAdmins(
        `AI Safety Bot Flag (${decision.severity.toUpperCase()})`,
        `${params.user.full_name} flagged for ${decision.category} (${Math.round(decision.confidence * 100)}%).`
      );
    }
  } else {
    // Works directly under the authenticated user's session via SECURITY DEFINER RPC
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      await supabase.rpc("record_moderation_event", {
        p_content_type: params.contentType,
        p_content_ref: params.contentRef ?? null,
        p_content_preview: preview,
        p_flagged: decision.flagged,
        p_category: decision.category,
        p_confidence: decision.confidence,
        p_severity: decision.severity,
        p_model_output: decision.rawOutput,
        p_reason: decision.reason,
        p_restriction_status: penalty?.status ?? null,
        p_expires_at: expiresAt,
      });
    }
  }

  return decision;
}

export async function createLaptopListing(params: {
  user: Profile;
  payload: {
    title: string;
    brand: string;
    model: string;
    processor: string;
    ram_gb: number;
    storage_gb: number;
    storage_type: "SSD" | "HDD" | "NVMe";
    condition: LaptopCondition;
    listing_type: ListingType;
    description: string;
    max_borrow_days: number;
    location: string;
    image_base64?: string | null;
    image_mime?: "image/jpeg" | "image/png" | "image/webp" | null;
  };
}): Promise<{ laptop?: Laptop; blockedReason?: string; severity?: ViolationSeverity }> {
  if (params.user.role !== "donor") {
    return { blockedReason: "Only Donor accounts can list or give laptops." };
  }
  if (isBlockedProfile(params.user)) {
    return {
      blockedReason:
        "Your account is currently restricted from publishing listings. Review /restrictions to appeal.",
    };
  }

  const moderation = await enforceModeration({
    user: params.user,
    contentType: "listing",
    text: `${params.payload.title}\n${params.payload.brand} ${params.payload.model}\n${params.payload.description}\n${params.payload.location}`,
    imageBase64: params.payload.image_base64,
    imageMime: params.payload.image_mime,
  });

  if (moderation.flagged) {
    return {
      blockedReason: moderation.reason,
      severity: moderation.severity,
    };
  }

  const now = new Date().toISOString();
  const id = crypto.randomUUID();
  let imagePath: string | null = null;
  let demoDataUrl: string | null = null;

  if (params.payload.image_base64 && params.payload.image_mime) {
    const ext =
      params.payload.image_mime === "image/png"
        ? "png"
        : params.payload.image_mime === "image/webp"
          ? "webp"
          : "jpg";
    imagePath = `${params.user.id}/${id}.${ext}`;
    demoDataUrl = params.payload.image_base64.startsWith("data:")
      ? params.payload.image_base64
      : `data:${params.payload.image_mime};base64,${params.payload.image_base64}`;
  }

  if (!isServerSupabaseConfigured()) {
    const db = readDemoDb();
    if (imagePath && demoDataUrl) {
      db.uploaded_images[imagePath] = demoDataUrl;
    }
    const created: Laptop = {
      id,
      owner_id: params.user.id,
      title: sanitizeText(params.payload.title),
      brand: sanitizeText(params.payload.brand),
      model: sanitizeText(params.payload.model),
      processor: sanitizeText(params.payload.processor),
      ram_gb: params.payload.ram_gb,
      storage_gb: params.payload.storage_gb,
      storage_type: params.payload.storage_type,
      condition: params.payload.condition,
      listing_type: params.payload.listing_type,
      status: "pending_review",
      description: sanitizeText(params.payload.description),
      image_path: imagePath,
      image_url:
        demoDataUrl ??
        "https://images.unsplash.com/photo-1588872657578-7efd1f1555ed?auto=format&fit=crop&w=900&q=80",
      max_borrow_days:
        params.payload.listing_type === "donation" ? 0 : params.payload.max_borrow_days,
      location: sanitizeText(params.payload.location),
      moderation_status: "pending",
      created_at: now,
      updated_at: now,
    };
    db.laptops.unshift(created);
    writeDemoDb(db);
    return { laptop: created };
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return { blockedReason: "Supabase client unavailable." };

  if (imagePath && params.payload.image_base64 && params.payload.image_mime) {
    const base64Clean = params.payload.image_base64.includes(",")
      ? params.payload.image_base64.split(",")[1]
      : params.payload.image_base64;
    const buffer = Buffer.from(base64Clean, "base64");
    const { error: uploadErr } = await supabase.storage
      .from("laptop-images")
      .upload(imagePath, buffer, {
        contentType: params.payload.image_mime,
        upsert: true,
      });
    if (uploadErr) {
      return { blockedReason: `Image upload failed: ${uploadErr.message}` };
    }
  }

  const { data, error } = await supabase
    .from("laptops")
    .insert({
      id,
      owner_id: params.user.id,
      title: sanitizeText(params.payload.title),
      brand: sanitizeText(params.payload.brand),
      model: sanitizeText(params.payload.model),
      processor: sanitizeText(params.payload.processor),
      ram_gb: params.payload.ram_gb,
      storage_gb: params.payload.storage_gb,
      storage_type: params.payload.storage_type,
      condition: params.payload.condition,
      listing_type: params.payload.listing_type,
      status: "pending_review",
      description: sanitizeText(params.payload.description),
      image_path: imagePath,
      max_borrow_days:
        params.payload.listing_type === "donation" ? 0 : params.payload.max_borrow_days,
      location: sanitizeText(params.payload.location),
      moderation_status: "pending",
    })
    .select("*")
    .single();

  if (error || !data) {
    return { blockedReason: error?.message ?? "Failed to create listing." };
  }

  try {
    await notifyAdmins(
      "New Donor Laptop Pending Approval",
      `${params.user.full_name} submitted "${sanitizeText(params.payload.title)}" (${sanitizeText(params.payload.brand)} ${sanitizeText(params.payload.model)}) for admin review.`,
      "/admin"
    );
  } catch {
    // Non-fatal if service role notification client is unavailable
  }

  const created = data as Laptop;
  created.image_url = await resolveSignedImageUrl(created.image_path);
  return { laptop: created };
}

export async function listRequestsForUser(user: Profile): Promise<BorrowRequest[]> {
  if (!isServerSupabaseConfigured()) {
    const db = readDemoDb();
    const filtered =
      user.role === "admin"
        ? db.borrow_requests
        : user.role === "student"
          ? db.borrow_requests.filter((r) => r.student_id === user.id)
          : db.borrow_requests.filter((r) => r.owner_id === user.id);

    return filtered
      .map((r) => {
        const laptop = db.laptops.find((l) => l.id === r.laptop_id);
        const student = db.profiles.find((p) => p.id === r.student_id);
        const owner = db.profiles.find((p) => p.id === r.owner_id);
        return {
          ...r,
          laptop: laptop
            ? {
                ...laptop,
                image_url: laptop.image_path
                  ? db.uploaded_images[laptop.image_path] ?? laptop.image_url
                  : laptop.image_url,
              }
            : undefined,
          student: student
            ? {
                id: student.id,
                full_name: student.full_name,
                email: student.email,
                department: student.department,
                institution: student.institution,
                student_id: student.student_id,
                is_verified: student.is_verified,
                e2ee_public_key: student.e2ee_public_key,
              }
            : undefined,
          owner: owner
            ? {
                id: owner.id,
                full_name: owner.full_name,
                email: owner.email,
                role: owner.role,
                institution: owner.institution,
                is_verified: owner.is_verified,
                e2ee_public_key: owner.e2ee_public_key,
              }
            : undefined,
        };
      })
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return [];

  let query = supabase
    .from("borrow_requests")
    .select(
      "*, laptop:laptops(*), student:profiles!borrow_requests_student_id_fkey(id, full_name, email, department, institution, student_id, is_verified, e2ee_public_key), owner:profiles!borrow_requests_owner_id_fkey(id, full_name, email, role, institution, is_verified, e2ee_public_key)"
    )
    .order("created_at", { ascending: false });

  if (user.role === "student") {
    query = query.eq("student_id", user.id);
  } else if (user.role !== "admin") {
    query = query.eq("owner_id", user.id);
  }

  const { data } = await query;
  return (data as BorrowRequest[] | null) ?? [];
}

export async function createBorrowRequest(params: {
  student: Profile;
  laptopId: string;
  purpose: string;
  courseOrNeed: string;
  requestedDays: number;
}): Promise<{ request?: BorrowRequest; error?: string }> {
  if (params.student.role !== "student") {
    return { error: "Only student accounts can submit borrow or donation requests." };
  }
  if (isBlockedProfile(params.student)) {
    return { error: "Restricted accounts cannot submit new requests." };
  }

  const moderation = await enforceModeration({
    user: params.student,
    contentType: "request",
    contentRef: params.laptopId,
    text: `${params.courseOrNeed}\n${params.purpose}`,
  });

  if (moderation.flagged) {
    return { error: moderation.reason };
  }

  if (!isServerSupabaseConfigured()) {
    const db = readDemoDb();
    const laptop = db.laptops.find((l) => l.id === params.laptopId);
    if (!laptop || laptop.status !== "available") {
      return { error: "This laptop is no longer available." };
    }
    if (laptop.owner_id === params.student.id) {
      return { error: "You cannot request your own listing." };
    }
    const existingPending = db.borrow_requests.find(
      (r) =>
        r.laptop_id === laptop.id &&
        r.student_id === params.student.id &&
        ["pending", "approved", "handed_over"].includes(r.status)
    );
    if (existingPending) {
      return { error: "You already have an active request for this laptop." };
    }

    const now = new Date().toISOString();
    const req: BorrowRequest = {
      id: crypto.randomUUID(),
      laptop_id: laptop.id,
      student_id: params.student.id,
      owner_id: laptop.owner_id,
      purpose: sanitizeText(params.purpose),
      course_or_need: sanitizeText(params.courseOrNeed),
      requested_days: laptop.listing_type === "donation" ? 0 : params.requestedDays,
      status: "pending",
      decision_note: null,
      handover_at: null,
      due_at: null,
      returned_at: null,
      student_confirmed_return: false,
      owner_confirmed_return: false,
      encrypted_handover_note: null,
      created_at: now,
      updated_at: now,
    };

    db.borrow_requests.unshift(req);
    db.borrowing_history.unshift({
      id: crypto.randomUUID(),
      request_id: req.id,
      laptop_id: laptop.id,
      student_id: params.student.id,
      owner_id: laptop.owner_id,
      event_type: "requested",
      notes: req.purpose.slice(0, 140),
      created_at: now,
    });
    db.notifications.unshift({
      id: crypto.randomUUID(),
      user_id: laptop.owner_id,
      title: "New Laptop Request Received",
      message: `${params.student.full_name} requested your ${laptop.brand} ${laptop.model} (${params.courseOrNeed}).`,
      type: "request_new",
      is_read: false,
      link: "/dashboard/donor",
      created_at: now,
    });
    writeDemoDb(db);
    return { request: req };
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return { error: "Supabase unavailable." };

  const { data: laptop } = await supabase
    .from("laptops")
    .select("*")
    .eq("id", params.laptopId)
    .single();

  if (!laptop || laptop.status !== "available") {
    return { error: "This laptop is no longer available." };
  }

  const { data: req, error } = await supabase
    .from("borrow_requests")
    .insert({
      laptop_id: laptop.id,
      student_id: params.student.id,
      owner_id: laptop.owner_id,
      purpose: sanitizeText(params.purpose),
      course_or_need: sanitizeText(params.courseOrNeed),
      requested_days: laptop.listing_type === "donation" ? 0 : params.requestedDays,
    })
    .select("*")
    .single();

  if (error || !req) {
    return { error: error?.message ?? "Could not submit request." };
  }

  await createNotification({
    userId: laptop.owner_id,
    title: "New Laptop Request Received",
    message: `${params.student.full_name} requested your ${laptop.brand} ${laptop.model}.`,
    type: "request_new",
    link: "/dashboard/donor",
  });

  return { request: req as BorrowRequest };
}

export async function transitionBorrowRequest(params: {
  actor: Profile;
  requestId: string;
  action:
    | "approve"
    | "reject"
    | "handover"
    | "student_confirm_return"
    | "owner_confirm_return"
    | "cancel";
  decisionNote?: string;
}): Promise<{ request?: BorrowRequest; error?: string }> {
  if (isBlockedProfile(params.actor) && params.actor.role !== "admin") {
    return { error: "Restricted accounts cannot update request workflows." };
  }

  const note = params.decisionNote ? sanitizeText(params.decisionNote) : null;

  if (!isServerSupabaseConfigured()) {
    const db = readDemoDb();
    const req = db.borrow_requests.find((r) => r.id === params.requestId);
    if (!req) return { error: "Borrow request not found." };
    const laptop = db.laptops.find((l) => l.id === req.laptop_id);
    if (!laptop) return { error: "Laptop not found." };

    const isOwner = req.owner_id === params.actor.id || params.actor.role === "admin";
    const isStudent = req.student_id === params.actor.id || params.actor.role === "admin";
    const now = new Date().toISOString();

    if (params.action === "approve") {
      if (!isOwner || req.status !== "pending") return { error: "Cannot approve this request." };
      req.status = "approved";
      req.decision_note = note ?? "Approved for handover.";
      laptop.status = "reserved";
      db.notifications.unshift({
        id: crypto.randomUUID(),
        user_id: req.student_id,
        title: "Laptop Request Approved!",
        message: `Your request for ${laptop.brand} ${laptop.model} was approved. Use E2EE handover chat in your dashboard to arrange pickup.`,
        type: "request_approved",
        is_read: false,
        link: "/dashboard/student",
        created_at: now,
      });
    } else if (params.action === "reject") {
      if (!isOwner || req.status !== "pending") return { error: "Cannot reject this request." };
      req.status = "rejected";
      req.decision_note = note ?? "Request declined by owner.";
      if (laptop.status === "reserved") laptop.status = "available";
      db.notifications.unshift({
        id: crypto.randomUUID(),
        user_id: req.student_id,
        title: "Laptop Request Declined",
        message: `Your request for ${laptop.brand} ${laptop.model} was declined.${note ? ` Note: ${note}` : ""}`,
        type: "request_rejected",
        is_read: false,
        link: "/marketplace",
        created_at: now,
      });
    } else if (params.action === "handover") {
      if (!isOwner || req.status !== "approved") return { error: "Request must be approved before handover." };
      req.status = "handed_over";
      req.handover_at = now;
      if (laptop.listing_type === "donation") {
        laptop.status = "donated";
        req.due_at = null;
      } else {
        laptop.status = "borrowed";
        req.due_at = new Date(
          Date.now() + Math.max(1, req.requested_days) * 86400000
        ).toISOString();
      }
      db.notifications.unshift({
        id: crypto.randomUUID(),
        user_id: req.student_id,
        title: "Laptop Handover Confirmed",
        message: `${laptop.brand} ${laptop.model} has been marked as handed over.${req.due_at ? ` Return due: ${req.due_at.slice(0, 10)}.` : ""}`,
        type: "handover",
        is_read: false,
        link: "/dashboard/student",
        created_at: now,
      });
    } else if (params.action === "student_confirm_return") {
      if (!isStudent || !["handed_over", "overdue"].includes(req.status)) {
        return { error: "Only active borrowed laptops can be marked for return." };
      }
      req.student_confirmed_return = true;
      req.status = "return_pending";
      db.notifications.unshift({
        id: crypto.randomUUID(),
        user_id: req.owner_id,
        title: "Student Initiated Return",
        message: `Student confirmed returning ${laptop.brand} ${laptop.model}. Please inspect and confirm receipt.`,
        type: "return_confirmed",
        is_read: false,
        link: "/dashboard/donor",
        created_at: now,
      });
    } else if (params.action === "owner_confirm_return") {
      if (!isOwner || !["handed_over", "overdue", "return_pending"].includes(req.status)) {
        return { error: "Laptop is not awaiting return confirmation." };
      }
      req.owner_confirmed_return = true;
      req.returned_at = now;
      req.status = "returned";
      laptop.status = "available";
      db.notifications.unshift({
        id: crypto.randomUUID(),
        user_id: req.student_id,
        title: "Return Confirmed — Thank You!",
        message: `${laptop.brand} ${laptop.model} return is complete. Thank you for supporting Device Bridge!`,
        type: "return_confirmed",
        is_read: false,
        link: "/dashboard/student",
        created_at: now,
      });
    } else if (params.action === "cancel") {
      if (!isStudent || !["pending", "approved"].includes(req.status)) {
        return { error: "Cannot cancel this request." };
      }
      req.status = "cancelled";
      if (laptop.status === "reserved") laptop.status = "available";
    }

    req.updated_at = now;
    laptop.updated_at = now;
    db.borrowing_history.unshift({
      id: crypto.randomUUID(),
      request_id: req.id,
      laptop_id: laptop.id,
      student_id: req.student_id,
      owner_id: req.owner_id,
      event_type: req.status,
      notes: note,
      created_at: now,
    });
    writeDemoDb(db);
    return { request: req };
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return { error: "Supabase unavailable." };

  const { data: req } = await supabase
    .from("borrow_requests")
    .select("*, laptop:laptops(*)")
    .eq("id", params.requestId)
    .single();
  if (!req) return { error: "Borrow request not found." };

  const typed = req as BorrowRequest;
  const isOwner = typed.owner_id === params.actor.id || params.actor.role === "admin";
  const isStudent = typed.student_id === params.actor.id || params.actor.role === "admin";

  const updatePayload: Record<string, unknown> = {};
  if (note) updatePayload.decision_note = note;

  if (params.action === "approve") {
    if (!isOwner) return { error: "Unauthorized." };
    updatePayload.status = "approved";
  } else if (params.action === "reject") {
    if (!isOwner) return { error: "Unauthorized." };
    updatePayload.status = "rejected";
  } else if (params.action === "handover") {
    if (!isOwner) return { error: "Unauthorized." };
    updatePayload.status = "handed_over";
  } else if (params.action === "student_confirm_return") {
    if (!isStudent) return { error: "Unauthorized." };
    updatePayload.student_confirmed_return = true;
    updatePayload.status = "return_pending";
  } else if (params.action === "owner_confirm_return") {
    if (!isOwner) return { error: "Unauthorized." };
    updatePayload.owner_confirmed_return = true;
    updatePayload.status = "returned";
  } else if (params.action === "cancel") {
    if (!isStudent) return { error: "Unauthorized." };
    updatePayload.status = "cancelled";
  }

  const { data: updated, error } = await supabase
    .from("borrow_requests")
    .update(updatePayload)
    .eq("id", params.requestId)
    .select("*")
    .single();

  if (error || !updated) {
    return { error: error?.message ?? "Transition failed." };
  }

  const laptopName = typed.laptop
    ? `${typed.laptop.brand} ${typed.laptop.model}`
    : "laptop";

  if (params.action === "approve") {
    await createNotification({
      userId: typed.student_id,
      title: "Laptop Request Approved!",
      message: `Your request for ${laptopName} was approved.`,
      type: "request_approved",
      link: "/dashboard/student",
    });
  } else if (params.action === "reject") {
    await createNotification({
      userId: typed.student_id,
      title: "Laptop Request Declined",
      message: `Your request for ${laptopName} was declined.`,
      type: "request_rejected",
      link: "/marketplace",
    });
  } else if (params.action === "handover") {
    await createNotification({
      userId: typed.student_id,
      title: "Laptop Handover Confirmed",
      message: `${laptopName} has been handed over.`,
      type: "handover",
      link: "/dashboard/student",
    });
  } else if (params.action === "student_confirm_return") {
    await createNotification({
      userId: typed.owner_id,
      title: "Student Initiated Return",
      message: `Student marked ${laptopName} as returned. Please confirm receipt.`,
      type: "return_confirmed",
      link: "/dashboard/donor",
    });
  } else if (params.action === "owner_confirm_return") {
    await createNotification({
      userId: typed.student_id,
      title: "Return Confirmed",
      message: `${laptopName} return confirmed. Thank you!`,
      type: "return_confirmed",
      link: "/dashboard/student",
    });
  }

  return { request: updated as BorrowRequest };
}

export async function listUserNotifications(userId: string): Promise<NotificationItem[]> {
  if (!isServerSupabaseConfigured()) {
    const db = readDemoDb();
    return db.notifications
      .filter((n) => n.user_id === userId)
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  }
  const supabase = await createSupabaseServerClient();
  if (!supabase) return [];
  const { data } = await supabase
    .from("notifications")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(40);
  return (data as NotificationItem[] | null) ?? [];
}

export async function listHandoverMessages(
  requestId: string,
  userId: string
): Promise<HandoverMessage[]> {
  if (!isServerSupabaseConfigured()) {
    const db = readDemoDb();
    return db.handover_messages.filter(
      (m) =>
        m.request_id === requestId &&
        (m.sender_id === userId || m.recipient_id === userId)
    );
  }
  const supabase = await createSupabaseServerClient();
  if (!supabase) return [];
  const { data } = await supabase
    .from("handover_messages")
    .select("*")
    .eq("request_id", requestId)
    .order("created_at", { ascending: true });
  return (data as HandoverMessage[] | null) ?? [];
}

export async function getAdminOverviewData() {
  if (!isServerSupabaseConfigured()) {
    const db = readDemoDb();
    return {
      profiles: db.profiles,
      laptops: db.laptops.map((l) => ({
        ...l,
        image_url: l.image_path ? db.uploaded_images[l.image_path] ?? l.image_url : l.image_url,
      })),
      requests: db.borrow_requests,
      borrowingHistory: db.borrowing_history,
      moderationLogs: db.moderation_logs,
      restrictions: db.restrictions,
      appeals: db.appeals,
      reports: db.reports,
    };
  }

  const admin = createSupabaseAdminClient() ?? (await createSupabaseServerClient());
  if (!admin) {
    return {
      profiles: [] as Profile[],
      laptops: [] as Laptop[],
      requests: [] as BorrowRequest[],
      borrowingHistory: [] as Array<{
        id: string;
        request_id: string;
        laptop_id: string;
        student_id: string;
        owner_id: string;
        event_type: string;
        notes: string | null;
        created_at: string;
      }>,
      moderationLogs: [] as ModerationLog[],
      restrictions: [] as RestrictionRecord[],
      appeals: [] as AppealRecord[],
      reports: [] as ReportRecord[],
    };
  }

  const [profiles, laptops, requests, borrowingHistory, moderationLogs, restrictions, appeals, reports] =
    await Promise.all([
      admin.from("profiles").select("*").order("created_at", { ascending: false }),
      admin.from("laptops").select("*").order("created_at", { ascending: false }),
      admin.from("borrow_requests").select("*").order("created_at", { ascending: false }),
      admin.from("borrowing_history").select("*").order("created_at", { ascending: false }),
      admin.from("moderation_logs").select("*").order("created_at", { ascending: false }),
      admin.from("restrictions").select("*").order("created_at", { ascending: false }),
      admin.from("appeals").select("*").order("created_at", { ascending: false }),
      admin.from("reports").select("*").order("created_at", { ascending: false }),
    ]);

  const rawProfiles = (profiles.data as Profile[]) ?? [];
  const hydratedProfiles = await Promise.all(
    rawProfiles.map(async (p) => {
      let next = p;
      if (p.staff_id_card_path) {
        const { data: signed } = await admin.storage
          .from("staff-id-cards")
          .createSignedUrl(p.staff_id_card_path, 60 * 60);
        next = { ...next, staff_id_card_url: signed?.signedUrl ?? null };
      }
      if (p.student_id_card_path) {
        const { data: signed } = await admin.storage
          .from("student-id-cards")
          .createSignedUrl(p.student_id_card_path, 60 * 60);
        next = { ...next, student_id_card_url: signed?.signedUrl ?? null };
      }
      return next;
    })
  );

  return {
    profiles: hydratedProfiles,
    laptops: (laptops.data as Laptop[]) ?? [],
    requests: (requests.data as BorrowRequest[]) ?? [],
    borrowingHistory:
      (borrowingHistory.data as Array<{
        id: string;
        request_id: string;
        laptop_id: string;
        student_id: string;
        owner_id: string;
        event_type: string;
        notes: string | null;
        created_at: string;
      }>) ?? [],
    moderationLogs: (moderationLogs.data as ModerationLog[]) ?? [],
    restrictions: (restrictions.data as RestrictionRecord[]) ?? [],
    appeals: (appeals.data as AppealRecord[]) ?? [],
    reports: (reports.data as ReportRecord[]) ?? [],
  };
}

export async function adminDecideModeration(params: {
  adminUser: Profile;
  logId: string;
  decision: "confirmed" | "overturned";
}) {
  if (params.adminUser.role !== "admin") throw new Error("Forbidden");

  if (!isServerSupabaseConfigured()) {
    const db = readDemoDb();
    const log = db.moderation_logs.find((l) => l.id === params.logId);
    if (!log) return null;
    log.admin_reviewed = true;
    log.admin_decision = params.decision;

    if (log.user_id) {
      const user = db.profiles.find((p) => p.id === log.user_id);
      if (params.decision === "overturned" && user) {
        user.restriction_status = "active";
        user.restriction_reason = null;
        user.restricted_until = null;
        db.restrictions
          .filter((r) => r.user_id === user.id && r.is_active)
          .forEach((r) => {
            r.is_active = false;
          });
        db.notifications.unshift({
          id: crypto.randomUUID(),
          user_id: user.id,
          title: "Moderation Flag Overturned",
          message: "An admin reviewed your flagged submission as a false positive and restored your account.",
          type: "appeal_decision",
          is_read: false,
          link: "/profile",
          created_at: new Date().toISOString(),
        });
      } else if (params.decision === "confirmed" && user && log.severity === "high") {
        user.restriction_status = "permanently_blocked";
      }
    }
    writeDemoDb(db);
    return log;
  }

  const admin = createSupabaseAdminClient();
  if (!admin) return null;

  const { data: log } = await admin
    .from("moderation_logs")
    .update({ admin_reviewed: true, admin_decision: params.decision })
    .eq("id", params.logId)
    .select("*")
    .single();

  if (log?.user_id && params.decision === "overturned") {
    await admin
      .from("profiles")
      .update({
        restriction_status: "active",
        restriction_reason: null,
        restricted_until: null,
      })
      .eq("id", log.user_id);
    await admin
      .from("restrictions")
      .update({ is_active: false })
      .eq("user_id", log.user_id);
    await createNotification({
      userId: log.user_id,
      title: "Moderation Flag Overturned",
      message: "An administrator restored your account after reviewing a false positive.",
      type: "appeal_decision",
      link: "/profile",
    });
  } else if (log?.user_id && params.decision === "confirmed" && log.severity === "high") {
    await admin
      .from("profiles")
      .update({ restriction_status: "permanently_blocked" })
      .eq("id", log.user_id);
  }

  return log;
}

export async function adminReviewAppeal(params: {
  adminUser: Profile;
  appealId: string;
  status: "approved" | "rejected";
  adminNote: string;
}) {
  if (params.adminUser.role !== "admin") throw new Error("Forbidden");
  const now = new Date().toISOString();

  if (!isServerSupabaseConfigured()) {
    const db = readDemoDb();
    const appeal = db.appeals.find((a) => a.id === params.appealId);
    if (!appeal) return null;
    appeal.status = params.status;
    appeal.admin_note = sanitizeText(params.adminNote);
    appeal.reviewed_by = params.adminUser.id;
    appeal.reviewed_at = now;

    const user = db.profiles.find((p) => p.id === appeal.user_id);
    if (params.status === "approved" && user) {
      user.restriction_status = "active";
      user.restriction_reason = null;
      user.restricted_until = null;
      db.restrictions
        .filter((r) => r.user_id === user.id)
        .forEach((r) => {
          r.is_active = false;
        });
    }
    db.notifications.unshift({
      id: crypto.randomUUID(),
      user_id: appeal.user_id,
      title: `Appeal ${params.status === "approved" ? "Approved" : "Rejected"}`,
      message:
        params.status === "approved"
          ? `Your appeal was approved and your account access has been restored. Note: ${appeal.admin_note}`
          : `Your appeal was declined. Note: ${appeal.admin_note}`,
      type: "appeal_decision",
      is_read: false,
      link: "/restrictions",
      created_at: now,
    });
    writeDemoDb(db);
    return appeal;
  }

  const admin = createSupabaseAdminClient();
  if (!admin) return null;
  const { data: appeal } = await admin
    .from("appeals")
    .update({
      status: params.status,
      admin_note: sanitizeText(params.adminNote),
      reviewed_by: params.adminUser.id,
      reviewed_at: now,
    })
    .eq("id", params.appealId)
    .select("*")
    .single();

  if (appeal?.user_id && params.status === "approved") {
    await admin
      .from("profiles")
      .update({
        restriction_status: "active",
        restriction_reason: null,
        restricted_until: null,
      })
      .eq("id", appeal.user_id);
    await admin
      .from("restrictions")
      .update({ is_active: false })
      .eq("user_id", appeal.user_id);
  }
  if (appeal?.user_id) {
    await createNotification({
      userId: appeal.user_id,
      title: `Appeal ${params.status === "approved" ? "Approved" : "Rejected"}`,
      message: params.adminNote,
      type: "appeal_decision",
      link: "/restrictions",
    });
  }
  return appeal;
}

export async function adminUpdateUserStatus(params: {
  adminUser: Profile;
  targetUserId: string;
  isVerified?: boolean;
  restrictionStatus?: RestrictionStatus;
  reason?: string;
}) {
  if (params.adminUser.role !== "admin") throw new Error("Forbidden");

  if (!isServerSupabaseConfigured()) {
    const db = readDemoDb();
    const user = db.profiles.find((p) => p.id === params.targetUserId);
    if (!user) return null;
    if (params.isVerified !== undefined) user.is_verified = params.isVerified;
    if (params.restrictionStatus !== undefined) {
      user.restriction_status = params.restrictionStatus;
      user.restriction_reason = params.reason ?? null;
      db.notifications.unshift({
        id: crypto.randomUUID(),
        user_id: user.id,
        title: "Account Status Updated",
        message: `An administrator updated your account status to ${params.restrictionStatus.replace("_", " ")}.`,
        type: params.restrictionStatus === "active" ? "appeal_decision" : "restriction",
        is_read: false,
        link: "/restrictions",
        created_at: new Date().toISOString(),
      });
    }
    user.updated_at = new Date().toISOString();
    writeDemoDb(db);
    return user;
  }

  const admin = createSupabaseAdminClient() ?? (await createSupabaseServerClient());
  if (!admin) return null;
  const patch: Record<string, unknown> = {};
  if (params.isVerified !== undefined) patch.is_verified = params.isVerified;
  if (params.restrictionStatus !== undefined) {
    patch.restriction_status = params.restrictionStatus;
    patch.restriction_reason = params.reason ?? null;
  }
  const { data } = await admin
    .from("profiles")
    .update(patch)
    .eq("id", params.targetUserId)
    .select("*")
    .single();
  return data as Profile | null;
}

export async function adminUpdateLaptopStatus(params: {
  adminUser: Profile;
  laptopId: string;
  status: ListingStatus;
  moderationStatus?: "approved" | "flagged" | "pending";
}) {
  if (params.adminUser.role !== "admin") throw new Error("Forbidden");
  if (!isServerSupabaseConfigured()) {
    const db = readDemoDb();
    const laptop = db.laptops.find((l) => l.id === params.laptopId);
    if (!laptop) return null;
    laptop.status = params.status;
    if (params.moderationStatus) laptop.moderation_status = params.moderationStatus;
    laptop.updated_at = new Date().toISOString();
    writeDemoDb(db);
    return laptop;
  }
  const admin = createSupabaseAdminClient() ?? (await createSupabaseServerClient());
  if (!admin) return null;
  const patch: Record<string, unknown> = { status: params.status };
  if (params.moderationStatus) patch.moderation_status = params.moderationStatus;
  const { data } = await admin
    .from("laptops")
    .update(patch)
    .eq("id", params.laptopId)
    .select("*")
    .single();
  return data as Laptop | null;
}

export async function submitAppeal(params: {
  user: Profile;
  reason: string;
  evidence?: string | null;
  restrictionId?: string | null;
}) {
  const moderation = await enforceModeration({
    user: params.user,
    contentType: "appeal",
    text: `${params.reason}\n${params.evidence ?? ""}`,
  });
  if (moderation.flagged) {
    return { error: moderation.reason };
  }

  if (!isServerSupabaseConfigured()) {
    const db = readDemoDb();
    const appeal: AppealRecord = {
      id: crypto.randomUUID(),
      user_id: params.user.id,
      restriction_id: params.restrictionId ?? null,
      reason: sanitizeText(params.reason),
      evidence: params.evidence ? sanitizeText(params.evidence) : null,
      status: "pending",
      admin_note: null,
      reviewed_by: null,
      reviewed_at: null,
      created_at: new Date().toISOString(),
    };
    db.appeals.unshift(appeal);
    writeDemoDb(db);
    await notifyAdmins(
      "New Account Appeal Submitted",
      `${params.user.full_name} submitted a restriction appeal for review.`
    );
    return { appeal };
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return { error: "Supabase unavailable." };
  const { data, error } = await supabase
    .from("appeals")
    .insert({
      user_id: params.user.id,
      restriction_id: params.restrictionId ?? null,
      reason: sanitizeText(params.reason),
      evidence: params.evidence ? sanitizeText(params.evidence) : null,
    })
    .select("*")
    .single();
  if (error) return { error: error.message };
  await notifyAdmins(
    "New Account Appeal Submitted",
    `${params.user.full_name} submitted a restriction appeal for review.`
  );
  return { appeal: data as AppealRecord };
}

export async function submitReport(params: {
  user: Profile;
  category: string;
  description: string;
  laptopId?: string | null;
  targetUserId?: string | null;
}) {
  if (isBlockedProfile(params.user)) {
    return { error: "Restricted accounts cannot submit reports." };
  }

  const moderation = await enforceModeration({
    user: params.user,
    contentType: "report",
    text: `${params.category}\n${params.description}`,
  });
  if (moderation.flagged) {
    return { error: moderation.reason };
  }

  if (!isServerSupabaseConfigured()) {
    const db = readDemoDb();
    const report: ReportRecord = {
      id: crypto.randomUUID(),
      reporter_id: params.user.id,
      target_user_id: params.targetUserId ?? null,
      laptop_id: params.laptopId ?? null,
      category: sanitizeText(params.category),
      description: sanitizeText(params.description),
      status: "open",
      admin_note: null,
      created_at: new Date().toISOString(),
    };
    db.reports.unshift(report);
    writeDemoDb(db);
    await notifyAdmins("New Safety Report", `${params.user.full_name} reported: ${report.category}`);
    return { report };
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return { error: "Supabase unavailable." };
  const { data, error } = await supabase
    .from("reports")
    .insert({
      reporter_id: params.user.id,
      target_user_id: params.targetUserId ?? null,
      laptop_id: params.laptopId ?? null,
      category: sanitizeText(params.category),
      description: sanitizeText(params.description),
    })
    .select("*")
    .single();
  if (error) return { error: error.message };
  await notifyAdmins("New Safety Report", `${params.user.full_name} reported: ${params.category}`);
  return { report: data as ReportRecord };
}

export async function listUserRolesStats(): Promise<{
  roleCounts: Record<UserRole, number>;
}> {
  if (!isServerSupabaseConfigured()) {
    const db = readDemoDb();
    const roleCounts: Record<UserRole, number> = {
      student: 0,
      donor: 0,
      faculty_senior: 0,
      admin: 0,
    };
    for (const p of db.profiles) {
      roleCounts[p.role] = (roleCounts[p.role] ?? 0) + 1;
    }
    return { roleCounts };
  }
  const admin = createSupabaseAdminClient();
  const roleCounts: Record<UserRole, number> = {
    student: 0,
    donor: 0,
    faculty_senior: 0,
    admin: 0,
  };
  if (!admin) return { roleCounts };
  const { data } = await admin.from("profiles").select("role");
  for (const row of data ?? []) {
    const r = row.role as UserRole;
    roleCounts[r] = (roleCounts[r] ?? 0) + 1;
  }
  return { roleCounts };
}
