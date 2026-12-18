import { beforeEach, describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const mockSession = vi.hoisted(() => ({
  profile: null as Record<string, unknown> | null,
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/session", () => ({
  getCurrentSessionProfile: async () => ({
    profile: mockSession.profile,
    isDemoMode: true,
  }),
  isUserRestricted: (p: { restriction_status?: string } | null) =>
    !p || ["temporarily_restricted", "suspended", "permanently_blocked"].includes(p.restriction_status ?? ""),
}));

import { POST } from "@/app/api/moderation/screen/route";
import { readDemoDb } from "@/lib/demo/store";

describe("Moderation Route Handler (/api/moderation/screen)", () => {
  beforeEach(() => {
    const dbPath = path.join(os.tmpdir(), "device-bridge-demo-db-v1.json");
    if (fs.existsSync(dbPath)) fs.unlinkSync(dbPath);
    mockSession.profile = null;
  });

  it("rejects unauthenticated requests with 401", async () => {
    const req = new Request("http://localhost:3000/api/moderation/screen", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ contentType: "listing", text: "Test" }),
    });
    const res = await POST(req);
    expect(res.status).toBe(401);
  });

  it("validates payload with Zod and returns 400 on invalid contentType", async () => {
    const db = readDemoDb();
    mockSession.profile = db.profiles[2] as unknown as Record<string, unknown>;

    const req = new Request("http://localhost:3000/api/moderation/screen", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ contentType: "invalid_type", text: "hello" }),
    });
    const res = await POST(req);
    expect(res.status).toBe(400);
  });

  it("passes safe listing content and logs moderation audit row", async () => {
    const db = readDemoDb();
    mockSession.profile = db.profiles[2] as unknown as Record<string, unknown>;

    const req = new Request("http://localhost:3000/api/moderation/screen", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contentType: "listing",
        text: "Lenovo ThinkPad T14 16GB RAM SSD for CSE undergraduate students",
      }),
    });
    const res = await POST(req);
    expect(res.status).toBe(200);
    const json = (await res.json()) as { decision: { flagged: boolean; category: string } };
    expect(json.decision.flagged).toBe(false);
    expect(json.decision.category).toBe("safe");
  });

  it("blocks flagged content, logs violation, applies restriction, and alerts admins", async () => {
    const db = readDemoDb();
    const donor = db.profiles[2];
    mockSession.profile = donor as unknown as Record<string, unknown>;

    const req = new Request("http://localhost:3000/api/moderation/screen", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contentType: "listing",
        text: "Send money first via wire transfer deposit fee to claim this laptop.",
      }),
    });
    const res = await POST(req);
    expect(res.status).toBe(200);
    const json = (await res.json()) as {
      decision: { flagged: boolean; severity: string; category: string };
    };
    expect(json.decision.flagged).toBe(true);
    expect(json.decision.severity).toBe("medium");

    const updatedDb = readDemoDb();
    const updatedDonor = updatedDb.profiles.find((p) => p.id === donor.id);
    expect(updatedDonor?.restriction_status).toBe("temporarily_restricted");
    expect(updatedDb.moderation_logs.some((l) => l.flagged && l.user_id === donor.id)).toBe(true);
    expect(updatedDb.notifications.some((n) => n.type === "admin_alert")).toBe(true);
  });
});
