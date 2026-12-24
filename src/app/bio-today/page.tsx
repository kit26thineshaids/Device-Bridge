import type { Metadata } from "next";
import React from "react";
import { getCurrentSessionProfile } from "@/lib/auth/session";
import {
  analyzeBioNewsWithAI,
  fetchOuterWorldBioNews,
  type BioNewsItem,
} from "@/lib/ai/bio-news";
import { isGeminiConfigured, isServerSupabaseConfigured } from "@/lib/env.server";
import { createSupabaseAdminClient, createSupabaseServerClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/features/AppShell";
import { Footer } from "@/components/features/Footer";
import { BioTodayClient } from "@/components/features/BioTodayClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Bio Today — Daily Biology & Medical Tech News",
  description:
    "Daily biotech breakthroughs, genetics/CRISPR, vaccine research, neuroscience, medical devices, and ecology news analyzed automatically for biology students.",
  alternates: { canonical: "/bio-today" },
};

export default async function BioTodayPage() {
  const { profile, isDemoMode } = await getCurrentSessionProfile();

  let items: BioNewsItem[] = [];
  if (isServerSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      const { data } = await supabase
        .from("bio_news")
        .select("*")
        .order("published_at", { ascending: false })
        .limit(24);
      items = (data as BioNewsItem[] | null) ?? [];
    }
  }

  const newestFetchedMs = items[0]?.fetched_at
    ? new Date(items[0].fetched_at).getTime()
    : 0;
  const isStale = Date.now() - newestFetchedMs > 24 * 60 * 60 * 1000;

  if (items.length === 0 || isStale) {
    const raw = await fetchOuterWorldBioNews(12);
    if (raw.length > 0) {
      const analyzed = await analyzeBioNewsWithAI(raw);
      if (isServerSupabaseConfigured()) {
        const writer =
          createSupabaseAdminClient() ?? (await createSupabaseServerClient());
        if (writer) {
          await writer
            .from("bio_news")
            .upsert(analyzed, { onConflict: "source_url" });
        }
      }
      items = analyzed.map((item, idx) => ({
        ...item,
        id: `bio-${idx}-${encodeURIComponent(item.source_url).slice(0, 24)}`,
      }));
    }
  }

  return (
    <AppShell profile={profile} isDemoMode={isDemoMode}>
      <BioTodayClient
        initialItems={items}
        initialAnalyzer={isGeminiConfigured() ? "gemini-ai-bot" : "bio-ai-bot"}
        initialFetchedAt={items[0]?.fetched_at ?? null}
      />
      <Footer />
    </AppShell>
  );
}
