import { NextResponse } from "next/server";
import {
  analyzeLaptopNewsWithAI,
  fetchOuterWorldLaptopNews,
  type LaptopNewsItem,
} from "@/lib/ai/laptop-news";
import { isGeminiConfigured, isServerSupabaseConfigured } from "@/lib/env.server";
import { createSupabaseAdminClient, createSupabaseServerClient } from "@/lib/supabase/server";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const forceRefresh = searchParams.get("refresh") === "true";

  if (forceRefresh) {
    const ip = getClientIp(request);
    const rl = checkRateLimit(`laptop-news-refresh:${ip}`, 6, 5 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Please wait a moment before refreshing laptop news again." },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
      );
    }
  }

  let cachedItems: LaptopNewsItem[] = [];
  if (isServerSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      const { data } = await supabase
        .from("laptop_news")
        .select("*")
        .order("published_at", { ascending: false })
        .limit(24);
      cachedItems = (data as LaptopNewsItem[] | null) ?? [];
    }
  }

  const newestFetchedMs = cachedItems[0]?.fetched_at
    ? new Date(cachedItems[0].fetched_at).getTime()
    : 0;
  const isStale = Date.now() - newestFetchedMs > 24 * 60 * 60 * 1000;

  if (forceRefresh || cachedItems.length === 0 || isStale) {
    const raw = await fetchOuterWorldLaptopNews(12);
    if (raw.length > 0) {
      const analyzed = await analyzeLaptopNewsWithAI(raw);

      if (isServerSupabaseConfigured()) {
        const writer =
          createSupabaseAdminClient() ?? (await createSupabaseServerClient());
        if (writer) {
          // Persist into public.laptop_news if caller is admin or service_role
          await writer
            .from("laptop_news")
            .upsert(analyzed, { onConflict: "source_url" });
        }
      }

      const freshItems: LaptopNewsItem[] = analyzed.map((item, idx) => ({
        ...item,
        id: `live-${idx}-${encodeURIComponent(item.source_url).slice(0, 24)}`,
      }));

      return NextResponse.json({
        items: freshItems,
        analyzer: isGeminiConfigured() ? "gemini-ai-bot" : "policy-ai-bot",
        refreshed: true,
        fetchedAt: freshItems[0]?.fetched_at ?? new Date().toISOString(),
      });
    }
  }

  return NextResponse.json({
    items: cachedItems,
    analyzer: isGeminiConfigured() ? "gemini-ai-bot" : "policy-ai-bot",
    refreshed: false,
    fetchedAt: cachedItems[0]?.fetched_at ?? null,
  });
}
