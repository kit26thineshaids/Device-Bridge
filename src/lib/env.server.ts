import "server-only";

export const serverEnv = {
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
  supabaseAnonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "",
  supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY ?? "",
  geminiApiKey: process.env.GEMINI_API_KEY ?? "",
  geminiModel: process.env.GEMINI_MODEL ?? "gemini-2.5-flash",
  cronSecret: process.env.CRON_SECRET ?? "",
  forceDemoMode: process.env.NEXT_PUBLIC_FORCE_DEMO_MODE === "true",
};

export function isServerSupabaseConfigured(): boolean {
  return (
    !serverEnv.forceDemoMode &&
    Boolean(serverEnv.supabaseUrl) &&
    Boolean(serverEnv.supabaseAnonKey)
  );
}

export function isGeminiConfigured(): boolean {
  return !serverEnv.forceDemoMode && Boolean(serverEnv.geminiApiKey);
}
