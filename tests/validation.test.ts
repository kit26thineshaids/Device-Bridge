import { describe, expect, it } from "vitest";
import {
  borrowRequestSchema,
  laptopSchema,
  registerSchema,
} from "@/lib/validation/schemas";

describe("Zod Security & Input Validation", () => {
  it("prevents admin self-assignment at registration", () => {
    const res = registerSchema.safeParse({
      fullName: "Malicious User",
      email: "hacker@example.com",
      password: "Password123",
      role: "admin",
      institution: "Test University",
    });
    expect(res.success).toBe(false);
  });

  it("accepts valid student/donor/faculty registrations (requiring ID cards for student & faculty)", () => {
    for (const role of ["student", "donor", "faculty_senior"] as const) {
      const res = registerSchema.safeParse({
        fullName: "Priya Nair",
        email: `${role}@college.edu`,
        password: "Password123",
        role,
        institution: "Engineering College",
        department: "Engineering",
        ...(role === "faculty_senior"
          ? {
              staffIdCardBase64: "data:image/png;base64,iVBORw0KGgo=",
              staffIdCardMime: "image/png" as const,
            }
          : {}),
        ...(role === "student"
          ? {
              studentIdCardBase64: "data:image/png;base64,iVBORw0KGgo=",
              studentIdCardMime: "image/png" as const,
            }
          : {}),
      });
      expect(res.success).toBe(true);
    }

    const studentMissingCard = registerSchema.safeParse({
      fullName: "Priya Nair",
      email: "student@college.edu",
      password: "Password123",
      role: "student",
      institution: "Engineering College",
    });
    expect(studentMissingCard.success).toBe(false);

    const facultyMissingCard = registerSchema.safeParse({
      fullName: "Priya Nair",
      email: "faculty@college.edu",
      password: "Password123",
      role: "faculty_senior",
      institution: "Engineering College",
    });
    expect(facultyMissingCard.success).toBe(false);
  });

  it("validates laptop specs within sane bounds", () => {
    const badRam = laptopSchema.safeParse({
      title: "Test Laptop",
      brand: "Dell",
      model: "XPS",
      processor: "Core i7",
      ram_gb: 2048,
      storage_gb: 512,
      storage_type: "NVMe",
      condition: "good",
      listing_type: "lending",
      description: "Great laptop for engineering labs.",
      max_borrow_days: 60,
      location: "Campus Block A",
    });
    expect(badRam.success).toBe(false);
  });

  it("requires clear purpose on borrow requests", () => {
    const short = borrowRequestSchema.safeParse({
      laptop_id: "1234",
      purpose: "need it",
      course_or_need: "CSE",
      requested_days: 30,
    });
    expect(short.success).toBe(false);
  });
});
