import { NextResponse } from "next/server";
import { errorResponse, handleError } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { getRecipe } from "@/lib/recipes";
import { getRecipeNutrition } from "@/lib/nutrition";

type Ctx = { params: Promise<{ id: string }> };

// GET /api/v1/recipes/{id} (FR-08, FR-10)
export async function GET(_req: Request, { params }: Ctx) {
  const { id } = await params;

  try {
    let authUser = null;

    if (id.startsWith("own-")) {
      const auth = await requireUser();
      if (!auth) {
        return errorResponse(401, "UNAUTHORIZED", "You must be signed in to view your recipe");
      }
      if (!auth.is_active || (auth as unknown) instanceof Response) {
        return errorResponse(403, "FORBIDDEN", "Your account is deactivated.");
      }
      authUser = auth;
    }

    const recipe = await getRecipe(id, {
      userId: authUser?.user.id,
      db: authUser?.supabase,
    });

    if (!recipe) {
      return errorResponse(404, "NOT_FOUND", "Recipe not found");
    }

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
