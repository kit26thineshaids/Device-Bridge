export type UserRole = "student" | "donor" | "faculty_senior" | "admin";

export type LaptopCondition =
  | "like_new"
  | "good"
  | "fair"
  | "needs_minor_repair";

export type ListingType = "lending" | "donation";

export type ListingStatus =
  | "pending_review"
  | "available"
  | "reserved"
  | "borrowed"
  | "donated"
  | "rejected"
  | "removed";

export type RequestStatus =
  | "pending"
  | "approved"
  | "rejected"
  | "handed_over"
  | "return_pending"
  | "returned"
  | "cancelled"
  | "overdue";

export type ViolationSeverity = "low" | "medium" | "high" | "critical";

export type RestrictionStatus =
  | "active"
  | "warned"
  | "temporarily_restricted"
  | "suspended"
  | "permanently_blocked";

export type AppealStatus = "pending" | "approved" | "rejected";

export type ReportStatus = "open" | "investigating" | "resolved" | "dismissed";

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  department: string | null;
  institution: string | null;
  student_id: string | null;
  student_id_card_path?: string | null;
  student_id_card_url?: string | null;
  staff_id_card_path?: string | null;
  staff_id_card_url?: string | null;
  phone: string | null;
  bio: string | null;
  is_verified: boolean;
  restriction_status: RestrictionStatus;
  restriction_reason: string | null;
  restricted_until: string | null;
  warning_count: number;
  quiz_points?: number;
  quiz_wins?: number;
  quiz_attempted?: number;
  quiz_streak?: number;
  debug_points?: number;
  debug_solved?: number;
  debug_attempted?: number;
  debug_streak?: number;
  solve_points?: number;
  solve_completed?: number;
  solve_attempted?: number;
  solve_streak?: number;
  e2ee_public_key: string | null;
  created_at: string;
  updated_at: string;
}

export interface Laptop {
  id: string;
  owner_id: string;
  title: string;
  brand: string;
  model: string;
  processor: string;
  ram_gb: number;
  storage_gb: number;
  storage_type: "SSD" | "HDD" | "NVMe";
  condition: LaptopCondition;
  listing_type: ListingType;
  status: ListingStatus;
  description: string;
  image_path: string | null;
  image_url?: string | null;
  max_borrow_days: number;
  location: string | null;
  moderation_status: "pending" | "approved" | "flagged";
  created_at: string;
  updated_at: string;
  owner?: Pick<
    Profile,
    "id" | "full_name" | "role" | "is_verified" | "institution" | "department" | "e2ee_public_key"
  >;
}

export interface BorrowRequest {
  id: string;
  laptop_id: string;
  student_id: string;
  owner_id: string;
  purpose: string;
  course_or_need: string;
  requested_days: number;
  status: RequestStatus;
  decision_note: string | null;
  handover_at: string | null;
  due_at: string | null;
  returned_at: string | null;
  student_confirmed_return: boolean;
  owner_confirmed_return: boolean;
  encrypted_handover_note: string | null;
  created_at: string;
  updated_at: string;
  laptop?: Laptop;
  student?: Pick<
    Profile,
    "id" | "full_name" | "email" | "department" | "institution" | "student_id" | "is_verified" | "e2ee_public_key"
  >;
  owner?: Pick<
    Profile,
    "id" | "full_name" | "email" | "role" | "institution" | "is_verified" | "e2ee_public_key"
  >;
}

export interface BorrowingHistory {
  id: string;
  request_id: string;
  laptop_id: string;
  student_id: string;
  owner_id: string;
  event_type: string;
  notes: string | null;
  created_at: string;
}

export interface HandoverMessage {
  id: string;
  request_id: string;
  sender_id: string;
  recipient_id: string;
  ciphertext: string;
  iv: string;
  sender_public_key: string;
  is_e2ee: boolean;
  created_at: string;
}

export interface NotificationItem {
  id: string;
  user_id: string;
  title: string;
  message: string;
  type:
    | "request_new"
    | "request_approved"
    | "request_rejected"
    | "handover"
    | "return_reminder"
    | "return_confirmed"
    | "warning"
    | "restriction"
    | "appeal_decision"
    | "admin_alert";
  is_read: boolean;
  link: string | null;
  created_at: string;
}

export interface ModerationLog {
  id: string;
  user_id: string | null;
  content_type: "listing" | "image" | "request" | "report" | "appeal" | "chat";
  content_ref: string | null;
  content_preview: string;
  flagged: boolean;
  category: string;
  confidence: number;
  severity: ViolationSeverity;
  model_output: Record<string, unknown>;
  admin_reviewed: boolean;
  admin_decision: "pending" | "confirmed" | "overturned";
  created_at: string;
  user?: Pick<Profile, "id" | "full_name" | "email" | "role" | "restriction_status">;
}

export interface RestrictionRecord {
  id: string;
  user_id: string;
  issued_by: string | null;
  severity: ViolationSeverity;
  status_applied: RestrictionStatus;
  reason: string;
  expires_at: string | null;
  is_active: boolean;
  created_at: string;
  user?: Pick<Profile, "id" | "full_name" | "email" | "role">;
}

export interface AppealRecord {
  id: string;
  user_id: string;
  restriction_id: string | null;
  reason: string;
  evidence: string | null;
  status: AppealStatus;
  admin_note: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
  user?: Pick<Profile, "id" | "full_name" | "email" | "restriction_status">;
}

export interface ReportRecord {
  id: string;
  reporter_id: string;
  target_user_id: string | null;
  laptop_id: string | null;
  category: string;
  description: string;
  status: ReportStatus;
  admin_note: string | null;
  created_at: string;
}

export interface PlatformStats {
  studentsSupported: number;
  laptopsAvailable: number;
  laptopsDonated: number;
  successfulReturns: number;
}
