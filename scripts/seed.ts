import { createClient } from "@supabase/supabase-js";
import * as fs from "node:fs";
import * as path from "node:path";

/**
 * Standalone Supabase Seed Script for Device Bridge Platform.
 * Usage:
 *   1. Ensure .env.local contains NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.
 *   2. Run SQL migrations in supabase/migrations/*.sql first.
 *   3. Execute: npm run seed
 */

function loadEnvLocal() {
  const envPath = path.join(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, "utf-8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim();
    if (!process.env[key]) process.env[key] = val;
  }
}

async function main() {
  loadEnvLocal();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceKey) {
    console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local");
    process.exit(1);
  }

  const supabase = createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const usersToSeed = [
    {
      email: "admin@devicebridge.edu",
      password: "AdminChangeMe123!",
      full_name: "Device Bridge Coordinator",
      role: "admin",
      institution: "Device Bridge Governance",
      department: "CSE & AIDS",
    },
    {
      email: "student@devicebridge.edu",
      password: "StudentChangeMe123!",
      full_name: "Aarav Sharma",
      role: "student",
      institution: "Institute of Engineering & Technology",
      department: "CSE",
      student_id: "CSE-2025-042",
    },
    {
      email: "donor@devicebridge.edu",
      password: "DonorChangeMe123!",
      full_name: "TechForward Alumni CSR",
      role: "donor",
      institution: "TechForward Solutions",
      department: "IT CSR",
    },
    {
      email: "faculty@devicebridge.edu",
      password: "FacultyChangeMe123!",
      full_name: "Dr. Meera Krishnan",
      role: "faculty_senior",
      institution: "Institute of Engineering & Technology",
      department: "CSE & AIDS",
    },
  ];

  const createdIds: Record<string, string> = {};

  for (const u of usersToSeed) {
    const { data, error } = await supabase.auth.admin.createUser({
      email: u.email,
      password: u.password,
      email_confirm: true,
      user_metadata: {
        full_name: u.full_name,
        role: u.role === "admin" ? "student" : u.role,
        institution: u.institution,
        department: u.department,
        student_id: u.student_id ?? null,
      },
    });

    if (error && !error.message.includes("already been registered")) {
      console.error(`Failed creating ${u.email}:`, error.message);
      continue;
    }

    let userId = data.user?.id;
    if (!userId) {
      const { data: existingProfile } = await supabase
        .from("profiles")
        .select("id")
        .eq("email", u.email)
        .single();
      userId = existingProfile?.id;
    }

    if (userId) {
      createdIds[u.role] = userId;
      await supabase
        .from("profiles")
        .update({
          role: u.role,
          is_verified: true,
          institution: u.institution,
          department: u.department,
        })
        .eq("id", userId);
      console.log(`Seeded ${u.role}: ${u.email}`);
    }
  }

  if (createdIds.donor && createdIds.faculty_senior) {
    const { error: lapErr } = await supabase.from("laptops").insert([
      {
        owner_id: createdIds.donor,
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
        description: "Enterprise-grade 14-inch laptop ready for engineering labs and projects.",
        max_borrow_days: 120,
        location: "Main Engineering Campus — Block B",
        moderation_status: "approved",
      },
      {
        owner_id: createdIds.faculty_senior,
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
        description: "Refurbished campus unit donated permanently for deserving undergraduates.",
        max_borrow_days: 0,
        location: "CSE & AIDS Faculty Wing",
        moderation_status: "approved",
      },
    ]);
    if (lapErr) console.error("Sample laptop seed error:", lapErr.message);
    else console.log("Seeded initial laptops.");
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
