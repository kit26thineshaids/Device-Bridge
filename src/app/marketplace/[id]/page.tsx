import React from "react";
import { notFound } from "next/navigation";
import { getCurrentSessionProfile } from "@/lib/auth/session";
import { getLaptopById } from "@/lib/data/platform";
import { AppShell } from "@/components/features/AppShell";
import { Footer } from "@/components/features/Footer";
import { LaptopDetailClient } from "@/components/features/LaptopDetailClient";

export const dynamic = "force-dynamic";

export default async function LaptopDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [{ profile, isDemoMode }, laptop] = await Promise.all([
    getCurrentSessionProfile(),
    getLaptopById(id),
  ]);

  if (!laptop) {
    notFound();
  }

  return (
    <AppShell profile={profile} isDemoMode={isDemoMode}>
      <LaptopDetailClient laptop={laptop} profile={profile} />
      <Footer />
    </AppShell>
  );
}
