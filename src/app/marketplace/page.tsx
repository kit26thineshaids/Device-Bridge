import type { Metadata } from "next";
import React from "react";
import { getCurrentSessionProfile } from "@/lib/auth/session";
import { listMarketplaceLaptops } from "@/lib/data/platform";
import { AppShell } from "@/components/features/AppShell";
import { Footer } from "@/components/features/Footer";
import { MarketplaceClient } from "@/components/features/MarketplaceClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Laptop Marketplace",
  description:
    "Browse verified laptops available for free semester lending or donation to college students. Filter by RAM, processor, condition, and listing type.",
  alternates: { canonical: "/marketplace" },
};

export default async function MarketplacePage() {
  const [{ profile, isDemoMode }, laptops] = await Promise.all([
    getCurrentSessionProfile(),
    listMarketplaceLaptops(),
  ]);

  return (
    <AppShell profile={profile} isDemoMode={isDemoMode}>
      <MarketplaceClient initialLaptops={laptops} profile={profile} />
      <Footer />
    </AppShell>
  );
}
