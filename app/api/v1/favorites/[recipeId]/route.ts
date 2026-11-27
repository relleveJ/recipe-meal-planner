import { NextResponse } from "next/server";
import { errorResponse, handleError } from "@/lib/api";
import { requireUser } from "@/lib/auth";

type Ctx = { params: Promise<{ recipeId: string }> };

// DELETE /api/v1/favorites/[recipeId] (Member, FR-07)
export async function DELETE(_req: Request, { params }: Ctx) {
  const auth = await requireUser();
  if (!auth) {
    return errorResponse(401, "UNAUTHORIZED", "You must be signed in to remove favorites");
  }
  if (auth instanceof Response) return auth;
  const { supabase } = auth;
  const { recipeId } = await params;

  if (!recipeId) {
    return errorResponse(400, "BAD_REQUEST", "recipeId is required");
  }

  try {
    const { data, error } = await supabase
      .from("favorites")
      .delete()
      .eq("recipe_id", recipeId)
      .select("id");

    if (error) return handleError(error);

    if (!data || data.length === 0) {
      return errorResponse(404, "NOT_FOUND", "Favorite not found");
    }

    return NextResponse.json({ ok: true });
  } catch (e) {
    return handleError(e);
  }
}
