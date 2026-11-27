import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { errorResponse, handleError } from "@/lib/api";
import { requireUser } from "@/lib/auth";

const addPantrySchema = z.object({
  name: z.string().trim().min(1, "Name must be at least 1 character").max(100, "Name cannot exceed 100 characters"),
  quantity: z.string().trim().max(50, "Quantity cannot exceed 50 characters").nullable().optional(),
  barcode: z
    .string()
    .trim()
    .regex(/^\d{8,14}$/, "Barcode must be between 8 and 14 digits")
    .nullable()
    .optional(),
});

// GET /api/v1/pantry (Member, FR-11)
export async function GET() {
  const auth = await requireUser();
  if (!auth) {
    return errorResponse(401, "UNAUTHORIZED", "You must be signed in to view pantry items");
  }
  if (auth instanceof Response) return auth;
  const { user, supabase } = auth;

  try {
    const { data, error } = await supabase
      .from("pantry_items")
      .select("id, name, quantity, barcode, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    if (error) return handleError(error);
    return NextResponse.json({ items: data ?? [] });
  } catch (e) {
    return handleError(e);
  }
}

// POST /api/v1/pantry (Member, FR-11)
export async function POST(req: NextRequest) {
  const auth = await requireUser();
  if (!auth) {
    return errorResponse(401, "UNAUTHORIZED", "You must be signed in to add pantry items");
  }
  if (auth instanceof Response) return auth;
  const { user, supabase } = auth;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return errorResponse(400, "BAD_REQUEST", "Invalid JSON body");
  }

  const parsed = addPantrySchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse(400, "BAD_REQUEST", parsed.error.issues[0]?.message || "Invalid input");
  }

  const { name, quantity, barcode } = parsed.data;

  try {
    const { data, error } = await supabase
      .from("pantry_items")
      .insert({
        user_id: user.id,
        name,
        quantity: quantity ?? null,
        barcode: barcode ?? null,
      })
      .select("id, name, quantity, barcode, created_at")
      .single();

    if (error) return handleError(error);
    return NextResponse.json({ item: data }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}
