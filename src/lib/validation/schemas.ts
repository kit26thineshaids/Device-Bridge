import { z } from "zod";

export const publicSignupRoles = ["student", "donor", "faculty_senior"] as const;
export const allRoles = ["student", "donor", "faculty_senior", "admin"] as const;
export const laptopConditions = [
  "like_new",
  "good",
  "fair",
  "needs_minor_repair",
] as const;
export const listingTypes = ["lending", "donation"] as const;
export const storageTypes = ["SSD", "HDD", "NVMe"] as const;

export const staffIdMimeTypes = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
] as const;

export const registerSchema = z
  .object({
    fullName: z.string().trim().min(2, "Full name must be at least 2 characters").max(100),
    email: z.string().trim().email("Enter a valid email address").max(160),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .max(128)
      .regex(/[A-Z]/, "Include at least one uppercase letter")
      .regex(/[0-9]/, "Include at least one number"),
    role: z.enum(publicSignupRoles, {
      errorMap: () => ({ message: "Self-registration is limited to Student, Donor, or Faculty/Senior" }),
    }),
    institution: z.string().trim().min(2, "Institution or organization is required").max(120),
    department: z.string().trim().max(100).optional().or(z.literal("")),
    studentId: z.string().trim().max(50).optional().or(z.literal("")),
    staffIdCardBase64: z.string().max(8_000_000).optional().nullable(),
    staffIdCardMime: z.enum(staffIdMimeTypes).optional().nullable(),
    studentIdCardBase64: z.string().max(8_000_000).optional().nullable(),
    studentIdCardMime: z.enum(staffIdMimeTypes).optional().nullable(),
  })
  .superRefine((data, ctx) => {
    if (data.role === "faculty_senior" && (!data.staffIdCardBase64 || !data.staffIdCardMime)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["staffIdCardBase64"],
        message: "Staff ID card upload (JPG, PNG, WebP, or PDF) is required for Faculty/Senior accounts.",
      });
    }
    if (data.role === "student" && (!data.studentIdCardBase64 || !data.studentIdCardMime)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["studentIdCardBase64"],
        message: "Student ID card upload (JPG, PNG, WebP, or PDF) is required for Student accounts.",
      });
    }
  });

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

export const profileUpdateSchema = z.object({
  full_name: z.string().trim().min(2).max(100),
  department: z.string().trim().max(100).optional().nullable(),
  institution: z.string().trim().max(120).optional().nullable(),
  student_id: z.string().trim().max(50).optional().nullable(),
  phone: z.string().trim().max(30).optional().nullable(),
  bio: z.string().trim().max(500).optional().nullable(),
  e2ee_public_key: z.string().trim().max(1000).optional().nullable(),
});

export const laptopSchema = z.object({
  title: z.string().trim().min(3, "Title must be at least 3 characters").max(140),
  brand: z.string().trim().min(2, "Brand is required").max(60),
  model: z.string().trim().min(1, "Model is required").max(80),
  processor: z.string().trim().min(2, "Processor is required").max(80),
  ram_gb: z.coerce.number().int().min(2).max(512),
  storage_gb: z.coerce.number().int().min(32).max(16384),
  storage_type: z.enum(storageTypes),
  condition: z.enum(laptopConditions),
  listing_type: z.enum(listingTypes),
  description: z.string().trim().min(10, "Provide at least 10 characters of description").max(1500),
  max_borrow_days: z.coerce.number().int().min(0).max(365),
  location: z.string().trim().min(2, "Campus / pickup city is required").max(120),
  image_path: z.string().trim().max(500).optional().nullable(),
  image_base64: z.string().max(8_000_000).optional().nullable(),
  image_mime: z.enum(["image/jpeg", "image/png", "image/webp"]).optional().nullable(),
});

export const borrowRequestSchema = z.object({
  laptop_id: z.string().min(1, "Laptop ID is required"),
  purpose: z.string().trim().min(10, "Explain why you need this laptop (min 10 chars)").max(800),
  course_or_need: z.string().trim().min(2, "Course or academic need is required").max(140),
  requested_days: z.coerce.number().int().min(0).max(365),
});

export const requestTransitionSchema = z.object({
  action: z.enum([
    "approve",
    "reject",
    "handover",
    "student_confirm_return",
    "owner_confirm_return",
    "cancel",
  ]),
  decision_note: z.string().trim().max(400).optional(),
});

export const appealSchema = z.object({
  restriction_id: z.string().optional().nullable(),
  reason: z.string().trim().min(15, "Please explain your appeal clearly (min 15 chars)").max(1500),
  evidence: z.string().trim().max(1000).optional().nullable(),
});

export const reportSchema = z.object({
  target_user_id: z.string().optional().nullable(),
  laptop_id: z.string().optional().nullable(),
  category: z.string().trim().min(2).max(80),
  description: z.string().trim().min(10, "Describe the issue (min 10 chars)").max(1200),
});

export const chatMessageSchema = z.object({
  message: z.string().trim().min(1).max(800),
});

export const recommendationRequestSchema = z.object({
  course: z.string().trim().min(2, "Enter your course or major").max(120),
  workload: z.string().trim().min(2, "Describe your primary tasks").max(300),
  preferType: z.enum(["any", "lending", "donation"]).default("any"),
});

export const moderationScreenSchema = z.object({
  contentType: z.enum(["listing", "image", "request", "report", "appeal", "chat"]),
  contentRef: z.string().max(120).optional(),
  text: z.string().max(4000).default(""),
  imageBase64: z.string().max(8_000_000).optional().nullable(),
  imageMime: z.enum(["image/jpeg", "image/png", "image/webp"]).optional().nullable(),
});

export const handoverMessageSchema = z.object({
  request_id: z.string().min(1),
  recipient_id: z.string().min(1),
  ciphertext: z.string().min(1).max(8000),
  iv: z.string().min(1).max(200),
  sender_public_key: z.string().min(1).max(1000),
  is_e2ee: z.boolean().default(true),
});
