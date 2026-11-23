import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { errorResponse, handleError } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { lookupBarcode } from "@/lib/services/openfoodfacts";

const barcodeSchema = z.object({
  barcode: z
    .string()
    .trim()
    .regex(/^\d{8,14}$/, "Barcode must be between 8 and 14 digits"),
});

// POST /api/v1/pantry/barcode (Member, FR-11)
export async function POST(req: NextRequest) {
  const auth = await requireUser();
  if (!auth) {
    return errorResponse(401, "UNAUTHORIZED", "You must be signed in to add pantry items by barcode");
  }
  const { user, supabase } = auth;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return errorResponse(400, "BAD_REQUEST", "Invalid JSON payload");
  }

  const parsed = barcodeSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse(400, "BAD_REQUEST", parsed.error.issues[0]?.message || "Invalid barcode");
  }

  const { barcode } = parsed.data;

  try {
    const product = await lookupBarcode(barcode);
    if (!product || !product.name) {
      return errorResponse(
        404,
        "NOT_FOUND",
        "Product not found. Type the item name instead."
      );
    }

    const { data: item, error: insertError } = await supabase
      .from("pantry_items")
      .insert({
        user_id: user.id,
        name: product.name,
        quantity: product.quantity ?? null,
        barcode,
      })
      .select("id, name, quantity, barcode, created_at")
      .single();

    if (insertError) return handleError(insertError);

    return NextResponse.json({ item }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}
