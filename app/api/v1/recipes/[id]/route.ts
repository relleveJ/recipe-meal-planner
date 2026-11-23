import { NextResponse } from "next/server";
import { errorResponse, handleError } from "@/lib/api";
import { cached } from "@/lib/cache";
import { lookup } from "@/lib/services/themealdb";

type Ctx = { params: Promise<{ id: string }> };

// GET /api/v1/recipes/{id}  (public, FR-06)
// TODO: add nutrition per serving from USDA (lib/services/usda.ts) and cache it.
export async function GET(_req: Request, { params }: Ctx) {
  const { id } = await params;
  try {
    const recipe = await cached(`recipe:${id}`, 24 * 60 * 60, () => lookup(id));
    if (!recipe) return errorResponse(404, "NOT_FOUND", "Recipe not found");
    return NextResponse.json({ recipe });
  } catch (e) {
    return handleError(e);
  }
}