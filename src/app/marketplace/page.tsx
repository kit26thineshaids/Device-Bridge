import React from "react";
import { getCurrentSessionProfile } from "@/lib/auth/session";
import { listMarketplaceLaptops } from "@/lib/data/platform";
import { AppShell } from "@/components/features/AppShell";
import { Footer } from "@/components/features/Footer";
import { MarketplaceClient } from "@/components/features/MarketplaceClient";

export const dynamic = "force-dynamic";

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
