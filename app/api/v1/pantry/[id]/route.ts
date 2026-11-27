import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { errorResponse, handleError } from "@/lib/api";
import { requireUser } from "@/lib/auth";

type Ctx = { params: Promise<{ id: string }> };

const patchPantrySchema = z.object({
  name: z.string().trim().min(1, "Name must be at least 1 character").max(100, "Name cannot exceed 100 characters").optional(),
  quantity: z.string().trim().max(50, "Quantity cannot exceed 50 characters").nullable().optional(),
});

// PATCH /api/v1/pantry/[id] (Member, FR-11)
export async function PATCH(req: NextRequest, { params }: Ctx) {
  const auth = await requireUser();
  if (!auth) {
    return errorResponse(401, "UNAUTHORIZED", "You must be signed in to modify pantry items");
  }
  if (auth instanceof Response) return auth;
  const { user, supabase } = auth;
  const { id } = await params;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return errorResponse(400, "BAD_REQUEST", "Invalid JSON body");
  }

  const parsed = patchPantrySchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse(400, "BAD_REQUEST", parsed.error.issues[0]?.message || "Invalid input");
  }

  if (Object.keys(parsed.data).length === 0) {
    return errorResponse(400, "BAD_REQUEST", "No update fields provided");
  }

  try {
    const { data, error } = await supabase
      .from("pantry_items")
      .update(parsed.data)
      .eq("id", id)
      .eq("user_id", user.id)
      .select("id, name, quantity, barcode, created_at")
      .maybeSingle();

    if (error) return handleError(error);
    if (!data) return errorResponse(404, "NOT_FOUND", "Pantry item not found");

    return NextResponse.json({ item: data });
  } catch (e) {
    return handleError(e);
  }
}

// DELETE /api/v1/pantry/[id] (Member, FR-11)
export async function DELETE(_req: Request, { params }: Ctx) {
  const auth = await requireUser();
  if (!auth) {
    return errorResponse(401, "UNAUTHORIZED", "You must be signed in to remove pantry items");
  }
  if (auth instanceof Response) return auth;
  const { user, supabase } = auth;
  const { id } = await params;

  try {
    const { data, error } = await supabase
      .from("pantry_items")
      .delete()
      .eq("id", id)
      .eq("user_id", user.id)
      .select("id");

    if (error) return handleError(error);
    if (!data || data.length === 0) {
      return errorResponse(404, "NOT_FOUND", "Pantry item not found");
    }

    return NextResponse.json({ ok: true });
  } catch (e) {
    return handleError(e);
  }
}
