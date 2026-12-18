import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

describe("Supabase RLS & Migration Security Verification", () => {
  const schemaSql = fs.readFileSync(
    path.join(process.cwd(), "supabase/migrations/0001_initial_schema.sql"),
    "utf-8"
  );
  const triggersSql = fs.readFileSync(
    path.join(process.cwd(), "supabase/migrations/0002_triggers_and_functions.sql"),
    "utf-8"
  );
  const rlsSql = fs.readFileSync(
    path.join(process.cwd(), "supabase/migrations/0003_rls_and_storage.sql"),
    "utf-8"
  );

  it("enables RLS on every required table", () => {
    const tables = [
      "profiles",
      "laptops",
      "borrow_requests",
      "borrowing_history",
      "handover_messages",
      "notifications",
      "moderation_logs",
      "restrictions",
      "appeals",
      "reports",
    ];
    for (const table of tables) {
      expect(rlsSql).toContain(
        `alter table public.${table} enable row level security;`
      );
    }
  });

  it("blocks admin role self-assignment in signup trigger", () => {
    expect(triggersSql).toContain(
      "if requested_role in ('student', 'donor', 'faculty_senior') then"
    );
    expect(triggersSql).toContain("safe_role := 'student';");
  });

  it("protects privileged profile columns against non-admin updates", () => {
    expect(triggersSql).toContain("protect_profile_sensitive_columns");
    expect(triggersSql).toContain("new.role := old.role;");
    expect(triggersSql).toContain("new.restriction_status := old.restriction_status;");
  });

  it("restricts write access for blocked/restricted users via is_user_writable", () => {
    expect(rlsSql).toContain("restriction_status in ('active', 'warned')");
    expect(rlsSql).toContain("laptops_insert_donor_faculty_active");
    expect(rlsSql).toContain("requests_insert_student_active");
  });

  it("configures private laptop-images bucket with MIME & 5MB limits", () => {
    expect(rlsSql).toContain("'laptop-images'");
    expect(rlsSql).toContain("public = false");
    expect(rlsSql).toContain("5242880");
    expect(rlsSql).toContain("array['image/jpeg', 'image/png', 'image/webp']");
  });

  it("enforces realtime on notifications and immutable history triggers", () => {
    expect(schemaSql).toContain("alter publication supabase_realtime add table public.notifications;");
    expect(triggersSql).toContain("log_borrowing_history");
    expect(triggersSql).toContain("handle_request_transition");
  });
});
