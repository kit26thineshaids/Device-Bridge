import { NextResponse } from "next/server";
import { getCurrentSessionProfile, isUserRestricted } from "@/lib/auth/session";
import { enforceModeration, getLaptopById } from "@/lib/data/platform";
import { laptopSchema } from "@/lib/validation/schemas";
import { isServerSupabaseConfigured } from "@/lib/env.server";
import { readDemoDb, writeDemoDb } from "@/lib/demo/store";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { sanitizeText } from "@/lib/utils";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const laptop = await getLaptopById(id);
  if (!laptop) {
    return NextResponse.json({ error: "Laptop not found." }, { status: 404 });
  }
  return NextResponse.json({ laptop });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { profile } = await getCurrentSessionProfile();
  if (!profile) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (isUserRestricted(profile) && profile.role !== "admin") {
    return NextResponse.json(
      { error: "Restricted accounts cannot edit listings." },
      { status: 403 }
    );
  }

  const { id } = await context.params;
  const existing = await getLaptopById(id);
  if (!existing) {
    return NextResponse.json({ error: "Laptop not found." }, { status: 404 });
  }
  if (existing.owner_id !== profile.id && profile.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const body = await request.json();
    const parsed = laptopSchema.partial().safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid update payload." },
        { status: 400 }
      );
    }

    const mod = await enforceModeration({
      user: profile,
      contentType: "listing",
      contentRef: id,
      text: `${parsed.data.title ?? existing.title}\n${parsed.data.description ?? existing.description}`,
      imageBase64: parsed.data.image_base64,
      imageMime: parsed.data.image_mime,
    });

    if (mod.flagged) {
      return NextResponse.json(
        { error: mod.reason, moderated: true, severity: mod.severity },
        { status: 422 }
      );
    }

    if (!isServerSupabaseConfigured()) {
      const db = readDemoDb();
      const target = db.laptops.find((l) => l.id === id);
      if (!target) return NextResponse.json({ error: "Not found" }, { status: 404 });

      if (parsed.data.title) target.title = sanitizeText(parsed.data.title);
      if (parsed.data.brand) target.brand = sanitizeText(parsed.data.brand);
      if (parsed.data.model) target.model = sanitizeText(parsed.data.model);
      if (parsed.data.processor) target.processor = sanitizeText(parsed.data.processor);
      if (parsed.data.ram_gb !== undefined) target.ram_gb = parsed.data.ram_gb;
      if (parsed.data.storage_gb !== undefined) target.storage_gb = parsed.data.storage_gb;
      if (parsed.data.storage_type) target.storage_type = parsed.data.storage_type;
      if (parsed.data.condition) target.condition = parsed.data.condition;
      if (parsed.data.listing_type) target.listing_type = parsed.data.listing_type;
      if (parsed.data.description) target.description = sanitizeText(parsed.data.description);
      if (parsed.data.max_borrow_days !== undefined) {
        target.max_borrow_days = parsed.data.max_borrow_days;
      }
      if (parsed.data.location) target.location = sanitizeText(parsed.data.location);
      target.updated_at = new Date().toISOString();
      writeDemoDb(db);
      return NextResponse.json({ laptop: target });
    }

    const supabase = await createSupabaseServerClient();
    if (!supabase) return NextResponse.json({ error: "Supabase unavailable" }, { status: 500 });

    const { image_base64: _b, image_mime: _m, ...safeFields } = parsed.data;
    const { data, error } = await supabase
      .from("laptops")
      .update(safeFields)
      .eq("id", id)
      .select("*")
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ laptop: data });
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { profile } = await getCurrentSessionProfile();
  if (!profile) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await context.params;

  if (!isServerSupabaseConfigured()) {
    const db = readDemoDb();
    const idx = db.laptops.findIndex((l) => l.id === id);
    if (idx === -1) return NextResponse.json({ error: "Not found" }, { status: 404 });
    if (db.laptops[idx].owner_id !== profile.id && profile.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    db.laptops.splice(idx, 1);
    writeDemoDb(db);
    return NextResponse.json({ ok: true });
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return NextResponse.json({ error: "Supabase unavailable" }, { status: 500 });

  const { error } = await supabase.from("laptops").delete().eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ ok: true });
}
