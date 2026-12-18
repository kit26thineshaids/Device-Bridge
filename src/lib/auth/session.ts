import "server-only";

import crypto from "node:crypto";
import { cookies } from "next/headers";
import { isServerSupabaseConfigured, serverEnv } from "@/lib/env.server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { readDemoDb } from "@/lib/demo/store";
import type { Profile, UserRole } from "@/types/database";

const DEMO_COOKIE_NAME = "dbp_demo_session";

const globalForAuth = globalThis as unknown as { __dbpSigningSecret?: string };
function getSigningSecret(): string {
  if (serverEnv.cronSecret) return serverEnv.cronSecret;
  if (serverEnv.supabaseServiceRoleKey) return serverEnv.supabaseServiceRoleKey;
  if (!globalForAuth.__dbpSigningSecret) {
    globalForAuth.__dbpSigningSecret = crypto.randomBytes(32).toString("hex");
  }
  return globalForAuth.__dbpSigningSecret;
}

export function signDemoToken(userId: string, role: UserRole): string {
  const payload = `${userId}.${role}.${Date.now()}`;
  const sig = crypto
    .createHmac("sha256", getSigningSecret())
    .update(payload)
    .digest("hex");
  return `${payload}.${sig}`;
}

export function verifyDemoToken(
  token: string | undefined
): { userId: string; role: UserRole } | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 4) return null;
  const [userId, role, ts, sig] = parts;
  const payload = `${userId}.${role}.${ts}`;
  const expected = crypto
    .createHmac("sha256", getSigningSecret())
    .update(payload)
    .digest("hex");
  if (sig.length !== expected.length) return null;
  const ok = crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
  if (!ok) return null;
  return { userId, role: role as UserRole };
}

export async function setDemoSessionCookie(userId: string, role: UserRole) {
  const cookieStore = await cookies();
  const token = signDemoToken(userId, role);
  cookieStore.set(DEMO_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: (process.env.NEXT_PUBLIC_APP_URL ?? "").startsWith("https://"),
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
}

export async function clearDemoSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(DEMO_COOKIE_NAME);
}

export async function getCurrentSessionProfile(): Promise<{
  profile: Profile | null;
  isDemoMode: boolean;
}> {
  if (!isServerSupabaseConfigured()) {
    const cookieStore = await cookies();
    const token = cookieStore.get(DEMO_COOKIE_NAME)?.value;
    const parsed = verifyDemoToken(token);
    if (!parsed) {
      return { profile: null, isDemoMode: true };
    }
    const db = readDemoDb();
    const profile = db.profiles.find((p) => p.id === parsed.userId) ?? null;
    return { profile, isDemoMode: true };
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return { profile: null, isDemoMode: true };

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { profile: null, isDemoMode: false };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  return { profile: (profile as Profile | null) ?? null, isDemoMode: false };
}

export function isUserRestricted(profile: Profile | null): boolean {
  if (!profile) return true;
  return ["temporarily_restricted", "suspended", "permanently_blocked"].includes(
    profile.restriction_status
  );
}
