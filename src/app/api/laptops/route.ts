import { NextResponse } from "next/server";
import { getCurrentSessionProfile } from "@/lib/auth/session";
import {
  createLaptopListing,
  listMarketplaceLaptops,
  listOwnerLaptops,
} from "@/lib/data/platform";
import { laptopSchema } from "@/lib/validation/schemas";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const mine = searchParams.get("mine") === "true";

  if (mine) {
    const { profile } = await getCurrentSessionProfile();
    if (!profile) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const items = await listOwnerLaptops(profile.id);
    return NextResponse.json({ laptops: items });
  }

  const items = await listMarketplaceLaptops({
    query: searchParams.get("query") ?? undefined,
    ram: searchParams.get("ram") ?? undefined,
    processor: searchParams.get("processor") ?? undefined,
    condition: searchParams.get("condition") ?? undefined,
    listingType: searchParams.get("listingType") ?? undefined,
  });

  return NextResponse.json({ laptops: items });
}

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`laptop-upload:${ip}`, 20, 10 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded for listing uploads." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  const { profile } = await getCurrentSessionProfile();
  if (!profile) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (profile.role !== "donor") {
    return NextResponse.json(
      { error: "Only Donor accounts can list or give laptops." },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const parsed = laptopSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid laptop listing data." },
        { status: 400 }
      );
    }

    const result = await createLaptopListing({
      user: profile,
      payload: parsed.data,
    });

    if (result.blockedReason) {
      return NextResponse.json(
        {
          error: result.blockedReason,
          moderated: true,
          severity: result.severity ?? "medium",
        },
        { status: 422 }
      );
    }

    return NextResponse.json({ laptop: result.laptop }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }
}
