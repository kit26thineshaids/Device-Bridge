export const publicEnv = {
  appUrl: process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000",
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
  supabaseAnonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "",
  forceDemoMode: process.env.NEXT_PUBLIC_FORCE_DEMO_MODE === "true",
};

export function isSupabaseConfigured(): boolean {
  return (
    !publicEnv.forceDemoMode &&
    Boolean(publicEnv.supabaseUrl) &&
    Boolean(publicEnv.supabaseAnonKey)
  );
}

export function isDemoModeClient(): boolean {
  return !isSupabaseConfigured();
}
