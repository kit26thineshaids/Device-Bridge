import { NextResponse } from "next/server";
import { getCurrentSessionProfile } from "@/lib/auth/session";
import { getAdminOverviewData } from "@/lib/data/platform";

export async function GET() {
  const { profile } = await getCurrentSessionProfile();
  if (!profile) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (profile.role !== "admin") {
    return NextResponse.json({ error: "Forbidden: Admin access required" }, { status: 403 });
  }

  const data = await getAdminOverviewData();
  return NextResponse.json(data);
}
