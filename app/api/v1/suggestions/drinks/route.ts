import { NextRequest, NextResponse } from "next/server";
import { handleError } from "@/lib/api";
import { cached } from "@/lib/cache";
import { listNonAlcoholic, pickDrinks } from "@/lib/services/thecocktaildb";

// GET /api/v1/suggestions/drinks?recipeId=52772   (public, FR-14)
export async function GET(req: NextRequest) {
  const recipeId = req.nextUrl.searchParams.get("recipeId") ?? "default";
  try {
    const all = await cached("drinks:non-alcoholic", 24 * 60 * 60, () => listNonAlcoholic());
    return NextResponse.json({ drinks: pickDrinks(all, recipeId, 3) });
  } catch (e) {
    return handleError(e);
  }
}