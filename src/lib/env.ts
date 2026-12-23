export const publicEnv = {
  appUrl: process.env.NEXT_PUBLIC_APP_URL ?? "https://device-bridge-tau.vercel.app",
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
  supabaseAnonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "",
};

export function isSupabaseConfigured(): boolean {
  return Boolean(publicEnv.supabaseUrl) && Boolean(publicEnv.supabaseAnonKey);
}

export function isDemoModeClient(): boolean {
  return false;
}
