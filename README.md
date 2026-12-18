# Device Bridge Platform

**Bridging the Laptop Access Gap for Every Student**  
**Team:** DEVICE BRIDGE TEAM | **Department:** CSE and AIDS  
**UN SDG Alignment:** SDG 10 (Reduced Inequalities) & SDG 12 (Responsible Consumption and Production)

---

## Overview

Device Bridge Platform is a full-stack Next.js (App Router) + Supabase + Google Gemini web application that connects financially struggling college students who need laptops with seniors, faculty, alumni, and IT companies ready to lend or donate unused hardware—at zero cost to students.

### Key Capabilities
- **Role-Separated Portals (`/auth/student`, `/auth/donor`, `/auth/faculty`, `/auth/admin`):** Email/password auth, email verification callback, middleware + server + Postgres RLS route protection, and strict blocks preventing admin self-assignment.
- **Marketplace & Dashboards:** Search and filter by brand/specs, RAM, processor, condition, and Lending/Donation type; Student Dashboard with return countdowns, borrowing history, and return confirmation; Donor/Faculty Dashboard with image upload, request approval, handover tracking, and return receipt confirmation.
- **End-to-End Encrypted Handover Channel (`src/lib/crypto/e2ee.ts`):** Uses browser **Web Crypto API (`ECDH P-256` + `AES-GCM 256-bit`)** so private pickup locations, dates, and phone numbers between approved students and donors are encrypted client-side before reaching the server/database.
- **Server-Side Google Gemini AI Integration (`src/lib/ai/`):**
  - **Moderation Pipeline:** Intercepts every laptop listing, uploaded image, request, report, appeal, and chat input server-side before saving/publishing. Flagged submissions are blocked, logged to `moderation_logs`, trigger admin alerts, and apply the graduated penalty ladder (`warned` → `temporarily_restricted` → `suspended` → `permanently_blocked`).
  - **Student Chatbot:** Grounded in platform FAQs and live available laptops.
  - **AI Laptop Recommender:** Matches student course/workload needs to available laptops.
- **Realtime Notifications & Return Reminders:** Live unread notifications via Supabase Realtime (`postgres_changes`), plus `/api/cron/return-reminders` & `process_return_reminders()` SQL function.
- **Admin Governance Console (`/admin`):** KPI totals, analytics breakdowns, user verification & blocking, listing approval, AI moderation review (confirm or overturn false positives), appeals queue, and report handling.

---

## Step-by-Step Setup Guide

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env.local`:
```bash
cp .env.example .env.local
```

> **Note on Demo Mode:** If `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, or `GEMINI_API_KEY` are omitted (or `NEXT_PUBLIC_FORCE_DEMO_MODE=true`), the platform runs cleanly in **DEMO MODE** with a clear top banner, persistent local demo store, mock moderation classifier, and grounded mock chatbot/recommender.

### 3. Set Up Supabase (Database, RLS, Triggers, Private Storage)
1. Create a new Supabase project at [supabase.com](https://supabase.com).
2. Open the **SQL Editor** in your Supabase Dashboard and execute the migrations in order:
   - `supabase/migrations/0001_initial_schema.sql`
   - `supabase/migrations/0002_triggers_and_functions.sql`
   - `supabase/migrations/0003_rls_and_storage.sql`
   - `supabase/migrations/0004_admin_and_reminders.sql`
3. Verify the private bucket `laptop-images` was created under **Storage** (`public = false`, 5 MB limit, JPEG/PNG/WebP only).
4. Add your Supabase URL, Anon Key, and **server-only** Service Role Key to `.env.local`.
5. Under **Authentication → URL Configuration**, add `http://localhost:3000/auth/callback` to Redirect URLs.

### 4. Configure Google Gemini API (Server-Side Only)
1. Create an API key in Google AI Studio.
2. Add `GEMINI_API_KEY=...` and `GEMINI_MODEL=gemini-2.5-flash` to `.env.local`.
3. **Never** prefix `GEMINI_API_KEY` or `SUPABASE_SERVICE_ROLE_KEY` with `NEXT_PUBLIC_`.

### 5. Seed Sample Data & Create the First Admin
Option A — Automated seed script (requires `SUPABASE_SERVICE_ROLE_KEY` in `.env.local`):
```bash
npm run seed
```
Option B — Manual first admin promotion:
1. Sign up normally via `/auth/student` (or create a user in Supabase Auth).
2. Promote that user in the Supabase SQL Editor:
```sql
update public.profiles
set role = 'admin', is_verified = true
where email = 'admin@devicebridge.edu';
```

### 6. Run Locally & Verify
```bash
npm run dev
npm run typecheck
npm run lint
npm test
npm run build
```

---

## Architecture Overview

```text
src/
├── app/
│   ├── api/                 # Server-only route handlers (Auth, Laptops, Requests, AI, Moderation, Admin, Cron)
│   ├── auth/                # Role-specific auth pages (student, donor, faculty, admin) + /auth/callback
│   ├── dashboard/           # Student & Donor/Faculty dashboards
│   ├── admin/               # Admin Governance Console
│   ├── marketplace/         # Marketplace catalog + [id] detail page
│   ├── restrictions/        # Prohibited content, penalty ladder & Appeal form
│   ├── about/               # Mission, CSE & AIDS team, security overview
│   └── profile/             # Profile editor & E2EE key status
├── components/
│   ├── ui/                  # Button, Card, Modal, Input, Badge, Table, Toast, Sidebar, Navbar, EmptyState, Skeleton
│   ├── features/            # MarketplaceClient, Dashboards, E2EEHandoverChat, StudentChatbot, NotificationBell
│   └── providers/           # ThemeProvider (light/dark)
├── lib/
│   ├── ai/                  # Gemini moderation & student chatbot/recommender (server-only)
│   ├── auth/                # Session helpers & HMAC-signed demo cookie verification
│   ├── crypto/              # Client-side Web Crypto ECDH P-256 + AES-GCM E2EE
│   ├── data/                # Unified repository (Supabase RLS + Demo Mode store)
│   ├── security/            # Rate limiter
│   └── validation/          # Zod schemas shared across client & API routes
└── types/                   # TypeScript domain & database types
```

---

## Role & Permission Matrix

| Capability | Student | Donor / Faculty | Admin | Restricted User |
| :--- | :---: | :---: | :---: | :---: |
| Browse Marketplace | Yes | Yes | Yes | Read-only |
| Submit Borrow / Claim Request | Yes | No | No | Blocked (RLS + Server) |
| List / Edit / Delete Own Laptops | No | Yes | Yes | Blocked (RLS + Server) |
| Approve / Reject / Handover Requests | No | Own listings | All | Blocked |
| E2EE Handover Chat (Approved Requests) | Participant | Participant | Metadata only | Blocked |
| Submit Restriction Appeal (`/restrictions`) | Yes | Yes | Yes | **Allowed** |
| Review Moderation Queue / Block Users | No | No | **Yes** | No |

---

## Features Running in Demo Mode (When Keys Are Omitted)
When `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, or `GEMINI_API_KEY` are absent:
- **Database & Auth:** Backed by an HMAC-signed HTTP-only session cookie and a persistent local JSON store (`%TEMP%/device-bridge-demo-db-v1.json`) with pre-seeded Student, Donor, Faculty, and Admin accounts.
- **AI Moderation & Chatbot:** Uses a deterministic keyword/policy classifier and catalog-grounded recommender/responder (`src/lib/ai/moderation.ts` and `src/lib/ai/gemini.ts`) so moderation blocking, penalty escalation, appeals, and chatbot flows work end-to-end without external credentials.
- **Notifications:** Polls `/api/notifications` every 15s (switches to Supabase Realtime automatically when Supabase keys are configured).
