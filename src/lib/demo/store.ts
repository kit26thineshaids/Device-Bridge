import "server-only";

import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import crypto from "node:crypto";
import type {
  AppealRecord,
  BorrowingHistory,
  BorrowRequest,
  HandoverMessage,
  Laptop,
  ModerationLog,
  NotificationItem,
  PlatformStats,
  Profile,
  ReportRecord,
  RestrictionRecord,
} from "@/types/database";

export interface DemoUserAuth {
  id: string;
  email: string;
  passwordHash: string;
  emailVerified: boolean;
}

export interface DemoDatabase {
  users: DemoUserAuth[];
  profiles: Profile[];
  laptops: Laptop[];
  borrow_requests: BorrowRequest[];
  borrowing_history: BorrowingHistory[];
  handover_messages: HandoverMessage[];
  notifications: NotificationItem[];
  moderation_logs: ModerationLog[];
  restrictions: RestrictionRecord[];
  appeals: AppealRecord[];
  reports: ReportRecord[];
  uploaded_images: Record<string, string>; // path -> data URL
}

const DEMO_DB_PATH = path.join(os.tmpdir(), "device-bridge-demo-db-v1.json");

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const computed = crypto.scryptSync(password, salt, 64).toString("hex");
  return crypto.timingSafeEqual(Buffer.from(hash, "hex"), Buffer.from(computed, "hex"));
}

function createInitialDemoDb(): DemoDatabase {
  const now = Date.now();
  const iso = (offsetHours: number) =>
    new Date(now + offsetHours * 3600 * 1000).toISOString();

  const studentId = "11111111-1111-4111-8111-111111111111";
  const student2Id = "11111111-1111-4111-8111-111111111112";
  const donorId = "22222222-2222-4222-8222-222222222222";
  const facultyId = "33333333-3333-4333-8333-333333333333";
  const adminId = "44444444-4444-4444-8444-444444444444";

  const laptop1 = "aaaa1111-1111-4111-8111-111111111111";
  const laptop2 = "aaaa2222-2222-4222-8222-222222222222";
  const laptop3 = "aaaa3333-3333-4333-8333-333333333333";
  const laptop4 = "aaaa4444-4444-4444-8444-444444444444";
  const laptop5 = "aaaa5555-5555-4555-8555-555555555555";

  const req1 = "bbbb1111-1111-4111-8111-111111111111";
  const req2 = "bbbb2222-2222-4222-8222-222222222222";

  return {
    users: [
      {
        id: studentId,
        email: "student@devicebridge.edu",
        passwordHash: hashPassword("DemoPass123!"),
        emailVerified: true,
      },
      {
        id: student2Id,
        email: "ananya.tech@devicebridge.edu",
        passwordHash: hashPassword("DemoPass123!"),
        emailVerified: true,
      },
      {
        id: donorId,
        email: "donor@devicebridge.edu",
        passwordHash: hashPassword("DemoPass123!"),
        emailVerified: true,
      },
      {
        id: facultyId,
        email: "faculty@devicebridge.edu",
        passwordHash: hashPassword("DemoPass123!"),
        emailVerified: true,
      },
      {
        id: adminId,
        email: "admin@devicebridge.edu",
        passwordHash: hashPassword("AdminPass123!"),
        emailVerified: true,
      },
    ],
    profiles: [
      {
        id: studentId,
        email: "student@devicebridge.edu",
        full_name: "Aarav Sharma",
        role: "student",
        department: "Computing",
        institution: "Institute of Engineering & Technology",
        student_id: "STU-2025-042",
        phone: null,
        bio: "Second-year undergraduate working on full-stack web apps and algorithms.",
        is_verified: true,
        restriction_status: "active",
        restriction_reason: null,
        restricted_until: null,
        warning_count: 0,
        e2ee_public_key: null,
        created_at: iso(-720),
        updated_at: iso(-24),
      },
      {
        id: student2Id,
        email: "ananya.tech@devicebridge.edu",
        full_name: "Ananya Nair",
        role: "student",
        department: "Data Science",
        institution: "Institute of Engineering & Technology",
        student_id: "STU-2025-019",
        phone: null,
        bio: "AI & Data Science student needing portable compute for PyTorch labs.",
        is_verified: true,
        restriction_status: "active",
        restriction_reason: null,
        restricted_until: null,
        warning_count: 0,
        e2ee_public_key: null,
        created_at: iso(-600),
        updated_at: iso(-12),
      },
      {
        id: donorId,
        email: "donor@devicebridge.edu",
        full_name: "TechForward Alumni & IT Partners",
        role: "donor",
        department: "IT CSR",
        institution: "TechForward Solutions",
        student_id: null,
        phone: null,
        bio: "Refurbishing enterprise laptops for deserving engineering students.",
        is_verified: true,
        restriction_status: "active",
        restriction_reason: null,
        restricted_until: null,
        warning_count: 0,
        e2ee_public_key: null,
        created_at: iso(-800),
        updated_at: iso(-48),
      },
      {
        id: facultyId,
        email: "faculty@devicebridge.edu",
        full_name: "Dr. Meera Krishnan",
        role: "faculty_senior",
        department: "Academic Affairs",
        institution: "Institute of Engineering & Technology",
        student_id: null,
        phone: null,
        bio: "Faculty mentor coordinating senior-to-junior laptop lending cycles.",
        is_verified: true,
        restriction_status: "active",
        restriction_reason: null,
        restricted_until: null,
        warning_count: 0,
        e2ee_public_key: null,
        created_at: iso(-900),
        updated_at: iso(-36),
      },
      {
        id: adminId,
        email: "admin@devicebridge.edu",
        full_name: "Device Bridge Coordinator",
        role: "admin",
        department: "Platform Governance",
        institution: "Device Bridge Governance",
        student_id: null,
        phone: null,
        bio: "Platform administrator overseeing Trust & Safety and verification.",
        is_verified: true,
        restriction_status: "active",
        restriction_reason: null,
        restricted_until: null,
        warning_count: 0,
        e2ee_public_key: null,
        created_at: iso(-1000),
        updated_at: iso(-10),
      },
    ],
    laptops: [
      {
        id: laptop1,
        owner_id: donorId,
        title: "ThinkPad T14 Gen 2 — Developer Ready",
        brand: "Lenovo",
        model: "ThinkPad T14 Gen 2",
        processor: "Intel Core i7-1165G7",
        ram_gb: 16,
        storage_gb: 512,
        storage_type: "NVMe",
        condition: "like_new",
        listing_type: "lending",
        status: "available",
        description:
          "Enterprise-grade 14-inch laptop with fresh battery (92% health), Ubuntu/Windows dual-boot ready, ideal for compilers, Docker, and ML coursework.",
        image_path: null,
        image_url:
          "https://images.unsplash.com/photo-1588872657578-7efd1f1555ed?auto=format&fit=crop&w=900&q=80",
        max_borrow_days: 120,
        location: "Main Engineering Campus — Block B",
        moderation_status: "approved",
        created_at: iso(-240),
        updated_at: iso(-12),
      },
      {
        id: laptop2,
        owner_id: facultyId,
        title: "Dell Latitude 5420 for Semester Labs",
        brand: "Dell",
        model: "Latitude 5420",
        processor: "Intel Core i5-1145G7",
        ram_gb: 16,
        storage_gb: 256,
        storage_type: "SSD",
        condition: "good",
        listing_type: "lending",
        status: "available",
        description:
          "Clean faculty-maintained laptop available for a full semester to students enrolled in Data Structures, DBMS, or Web Engineering.",
        image_path: null,
        image_url:
          "https://images.unsplash.com/photo-1593642632823-8f785ba67e45?auto=format&fit=crop&w=900&q=80",
        max_borrow_days: 150,
        location: "Main Academic Wing",
        moderation_status: "approved",
        created_at: iso(-200),
        updated_at: iso(-10),
      },
      {
        id: laptop3,
        owner_id: donorId,
        title: "HP EliteBook 840 G7 — Permanent Donation",
        brand: "HP",
        model: "EliteBook 840 G7",
        processor: "Intel Core i5-10310U",
        ram_gb: 8,
        storage_gb: 512,
        storage_type: "NVMe",
        condition: "good",
        listing_type: "donation",
        status: "available",
        description:
          "Donated under SDG 12 IT circularity program. Fully wiped, verified BIOS, includes original USB-C charger. Permanent transfer for eligible student.",
        image_path: null,
        image_url:
          "https://images.unsplash.com/photo-1496181133206-80ce9b88a853?auto=format&fit=crop&w=900&q=80",
        max_borrow_days: 0,
        location: "Central Library Tech Desk",
        moderation_status: "approved",
        created_at: iso(-180),
        updated_at: iso(-8),
      },
      {
        id: laptop4,
        owner_id: facultyId,
        title: "ASUS VivoBook 15 Ryzen 7 — AI/DS Workstation",
        brand: "ASUS",
        model: "VivoBook 15 M513",
        processor: "AMD Ryzen 7 5700U",
        ram_gb: 16,
        storage_gb: 512,
        storage_type: "NVMe",
        condition: "like_new",
        listing_type: "lending",
        status: "borrowed",
        description:
          "8-core Ryzen 7 unit lent to a student for deep learning labs and capstone prototyping.",
        image_path: null,
        image_url:
          "https://images.unsplash.com/photo-1525547719571-a2d4ac8945e2?auto=format&fit=crop&w=900&q=80",
        max_borrow_days: 90,
        location: "Innovation Research Lab",
        moderation_status: "approved",
        created_at: iso(-300),
        updated_at: iso(-48),
      },
      {
        id: laptop5,
        owner_id: donorId,
        title: "Dell Inspiron 14 — Refurbished Donation",
        brand: "Dell",
        model: "Inspiron 14 5410",
        processor: "Intel Core i5-11300H",
        ram_gb: 8,
        storage_gb: 256,
        storage_type: "SSD",
        condition: "fair",
        listing_type: "donation",
        status: "donated",
        description:
          "Successfully donated to a first-generation undergraduate during the winter cohort.",
        image_path: null,
        image_url:
          "https://images.unsplash.com/photo-1517336714731-489689fd1ca8?auto=format&fit=crop&w=900&q=80",
        max_borrow_days: 0,
        location: "Main Campus",
        moderation_status: "approved",
        created_at: iso(-500),
        updated_at: iso(-120),
      },
    ],
    borrow_requests: [
      {
        id: req1,
        laptop_id: laptop4,
        student_id: student2Id,
        owner_id: facultyId,
        purpose: "Running Jupyter notebooks and PyTorch experiments for capstone project.",
        course_or_need: "Undergraduate — Deep Learning Lab",
        requested_days: 90,
        status: "handed_over",
        decision_note: "Approved for semester capstone use.",
        handover_at: iso(-240),
        due_at: iso(48),
        returned_at: null,
        student_confirmed_return: false,
        owner_confirmed_return: false,
        encrypted_handover_note: null,
        created_at: iso(-260),
        updated_at: iso(-240),
      },
      {
        id: req2,
        laptop_id: laptop5,
        student_id: studentId,
        owner_id: donorId,
        purpose: "Needed a dependable machine for first-year C/Python programming labs.",
        course_or_need: "Undergraduate — Programming Fundamentals",
        requested_days: 60,
        status: "returned",
        decision_note: "Returned in great shape ahead of schedule.",
        handover_at: iso(-480),
        due_at: iso(-140),
        returned_at: iso(-160),
        student_confirmed_return: true,
        owner_confirmed_return: true,
        encrypted_handover_note: null,
        created_at: iso(-490),
        updated_at: iso(-160),
      },
    ],
    borrowing_history: [
      {
        id: "cccc1111-1111-4111-8111-111111111111",
        request_id: req1,
        laptop_id: laptop4,
        student_id: student2Id,
        owner_id: facultyId,
        event_type: "handed_over",
        notes: "Device handed over at Innovation Research Lab.",
        created_at: iso(-240),
      },
      {
        id: "cccc2222-2222-4222-8222-222222222222",
        request_id: req2,
        laptop_id: laptop5,
        student_id: studentId,
        owner_id: donorId,
        event_type: "returned",
        notes: "Both parties confirmed successful return.",
        created_at: iso(-160),
      },
    ],
    handover_messages: [],
    notifications: [
      {
        id: "dddd1111-1111-4111-8111-111111111111",
        user_id: studentId,
        title: "Welcome to Device Bridge",
        message:
          "Browse verified lending and donation laptops in the Marketplace, or ask the AI assistant for course-based recommendations.",
        type: "handover",
        is_read: false,
        link: "/marketplace",
        created_at: iso(-6),
      },
      {
        id: "dddd2222-2222-4222-8222-222222222222",
        user_id: student2Id,
        title: "Upcoming Laptop Return Reminder",
        message:
          "Your borrowed ASUS VivoBook 15 M513 is due in 2 days. Please coordinate return in your Student Dashboard.",
        type: "return_reminder",
        is_read: false,
        link: "/dashboard/student",
        created_at: iso(-2),
      },
    ],
    moderation_logs: [
      {
        id: "eeee1111-1111-4111-8111-111111111111",
        user_id: donorId,
        content_type: "listing",
        content_ref: laptop1,
        content_preview: "ThinkPad T14 Gen 2 — Developer Ready",
        flagged: false,
        category: "safe",
        confidence: 0.98,
        severity: "low",
        model_output: { mode: "demo", reason: "Clean educational laptop listing" },
        admin_reviewed: true,
        admin_decision: "confirmed",
        created_at: iso(-240),
      },
    ],
    restrictions: [],
    appeals: [],
    reports: [],
    uploaded_images: {},
  };
}

export function readDemoDb(): DemoDatabase {
  if (!fs.existsSync(DEMO_DB_PATH)) {
    const initial = createInitialDemoDb();
    fs.writeFileSync(DEMO_DB_PATH, JSON.stringify(initial, null, 2), "utf-8");
    return initial;
  }
  try {
    const raw = fs.readFileSync(DEMO_DB_PATH, "utf-8");
    return JSON.parse(raw) as DemoDatabase;
  } catch {
    const initial = createInitialDemoDb();
    fs.writeFileSync(DEMO_DB_PATH, JSON.stringify(initial, null, 2), "utf-8");
    return initial;
  }
}

export function writeDemoDb(db: DemoDatabase): void {
  fs.writeFileSync(DEMO_DB_PATH, JSON.stringify(db, null, 2), "utf-8");
}

export function getDemoPlatformStats(db: DemoDatabase): PlatformStats {
  const supported = new Set(
    db.borrow_requests
      .filter((r) =>
        ["approved", "handed_over", "return_pending", "returned"].includes(r.status)
      )
      .map((r) => r.student_id)
  );
  return {
    studentsSupported: supported.size,
    laptopsAvailable: db.laptops.filter(
      (l) => l.status === "available" && l.moderation_status === "approved"
    ).length,
    laptopsDonated: db.laptops.filter(
      (l) =>
        l.listing_type === "donation" &&
        ["available", "reserved", "donated"].includes(l.status)
    ).length,
    successfulReturns: db.borrow_requests.filter((r) => r.status === "returned").length,
  };
}
