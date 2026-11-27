import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { errorResponse, handleError } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { cached } from "@/lib/cache";
import { lookupBarcode, searchProductsByName } from "@/lib/services/openfoodfacts";

const DAY = 24 * 60 * 60;

const barcodeSchema = z.object({
  barcode: z
    .string()
    .trim()
    .regex(/^\d{8,14}$/, "Barcode must be between 8 and 14 digits"),
});

const searchQuerySchema = z.object({
  q: z
    .string()
    .trim()
    .min(2, "Search term must be at least 2 characters")
    .max(80, "Search term cannot exceed 80 characters"),
});

// GET /api/v1/pantry/barcode?code=... OR ?q=...
// Supports previewing a product by barcode or searching Open Food Facts by product name without inserting.
export async function GET(req: NextRequest) {
  const auth = await requireUser();
  if (!auth) {
    return errorResponse(401, "UNAUTHORIZED", "You must be signed in to look up products");
  }
  if (auth instanceof Response) return auth;

  const code = req.nextUrl.searchParams.get("code");
  const q = req.nextUrl.searchParams.get("q");

  try {
    if (code !== null && code.trim() !== "") {
      const parsed = barcodeSchema.safeParse({ barcode: code });
      if (!parsed.success) {
        return errorResponse(
          400,
          "BAD_REQUEST",
          parsed.error.issues[0]?.message || "Invalid barcode"
        );
      }

      const product = await cached(
        `off:barcode:${parsed.data.barcode}`,
        DAY,
        () => lookupBarcode(parsed.data.barcode)
      );

      if (!product || !product.name) {
        return errorResponse(
          404,
          "NOT_FOUND",
          "Product not found in Open Food Facts. Try searching by product name or add manually."
        );
      }

      return NextResponse.json({ product });
    }

    if (q !== null && q.trim() !== "") {
      const parsed = searchQuerySchema.safeParse({ q });
      if (!parsed.success) {
        return errorResponse(
          400,
          "BAD_REQUEST",
          parsed.error.issues[0]?.message || "Invalid search query"
        );
      }

      const products = await cached(
        `off:search:${parsed.data.q.toLowerCase()}`,
        DAY,
        () => searchProductsByName(parsed.data.q)
      );

      return NextResponse.json({ products });
    }

    return errorResponse(
      400,
      "BAD_REQUEST",
      "Provide a barcode (?code=...) or product search term (?q=...)"
    );
  } catch (e) {
    return handleError(e);
  }
}

// POST /api/v1/pantry/barcode (Member, FR-11)
export async function POST(req: NextRequest) {
  const auth = await requireUser();
  if (!auth) {
    return errorResponse(401, "UNAUTHORIZED", "You must be signed in to add pantry items by barcode");
  }
  if (auth instanceof Response) return auth;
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
    const product = await cached(
      `off:barcode:${barcode}`,
      DAY,
      () => lookupBarcode(barcode)
    );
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
