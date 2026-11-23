import { NextResponse } from "next/server";
import { errorResponse, handleError } from "@/lib/api";
import { cached } from "@/lib/cache";
import { lookup } from "@/lib/services/themealdb";
import { getRecipeNutrition } from "@/lib/nutrition";

type Ctx = { params: Promise<{ id: string }> };

// GET /api/v1/recipes/{id}  (public, FR-06)
export async function GET(_req: Request, { params }: Ctx) {
  const { id } = await params;
  try {
    const recipe = await cached(`recipe:${id}`, 24 * 60 * 60, () => lookup(id));
    if (!recipe) return errorResponse(404, "NOT_FOUND", "Recipe not found");

    let nutrition = null;
    try {
      nutrition = await getRecipeNutrition(recipe);
    } catch {
      nutrition = null;
    }

    return NextResponse.json({ recipe, nutrition });
  } catch (e) {
    return handleError(e);
  }
}
