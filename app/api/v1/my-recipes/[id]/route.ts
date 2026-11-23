import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { errorResponse, handleError } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { ingredientSchema } from "../route";

type Ctx = { params: Promise<{ id: string }> };

const patchRecipeSchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
  ingredients: z.array(ingredientSchema).min(1).max(40).optional(),
  steps: z.string().trim().min(1).max(5000).optional(),
  servings: z.number().int().min(1).max(50).optional(),
  photo_url: z
    .string()
    .trim()
    .max(500)
    .nullable()
    .optional()
    .refine(
      (val) => !val || /^https?:\/\//i.test(val),
      "Photo URL must start with http:// or https://"
    )
    .transform((val) => (val === "" || val === undefined ? null : val)),
});

// GET /api/v1/my-recipes/[id] (Member, FR-10)
export async function GET(_req: NextRequest, { params }: Ctx) {
  const auth = await requireUser();
  if (!auth) {
    return errorResponse(401, "UNAUTHORIZED", "You must be signed in to view this recipe");
  }
  if (!auth.is_active || (auth as unknown) instanceof Response) {
    return errorResponse(403, "FORBIDDEN", "Your account is deactivated.");
  }
  const { user, supabase } = auth;
  const { id } = await params;
  const rawId = id.replace(/^own-/, "");

  try {
    const { data, error } = await supabase
      .from("own_recipes")
      .select("*")
      .eq("id", rawId)
      .eq("user_id", user.id)
      .maybeSingle();

    if (error) return handleError(error);
    if (!data) return errorResponse(404, "NOT_FOUND", "Recipe not found");

    return NextResponse.json({
      recipe: {
        ...data,
        recipe_id: `own-${data.id}`,
      },
    });
  } catch (e) {
    return handleError(e);
  }
}

// PATCH /api/v1/my-recipes/[id] (Member, FR-10)
export async function PATCH(req: NextRequest, { params }: Ctx) {
  const auth = await requireUser();
  if (!auth) {
    return errorResponse(401, "UNAUTHORIZED", "You must be signed in to update this recipe");
  }
  if (!auth.is_active || (auth as unknown) instanceof Response) {
    return errorResponse(403, "FORBIDDEN", "Your account is deactivated.");
  }
  const { user, supabase } = auth;
  const { id } = await params;
  const rawId = id.replace(/^own-/, "");

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return errorResponse(400, "BAD_REQUEST", "Invalid JSON payload");
  }

  const result = patchRecipeSchema.safeParse(body);
  if (!result.success) {
    const message = result.error.issues[0]?.message ?? "Invalid input";
    return errorResponse(400, "BAD_REQUEST", message);
  }

  const updates = result.data;
  if (Object.keys(updates).length === 0) {
    return errorResponse(400, "BAD_REQUEST", "No update fields provided");
  }

  try {
    const { data, error } = await supabase
      .from("own_recipes")
      .update({
        ...updates,
        updated_at: new Date().toISOString(),
      })
      .eq("id", rawId)
      .eq("user_id", user.id)
      .select("*")
      .maybeSingle();

    if (error) return handleError(error);
    if (!data) return errorResponse(404, "NOT_FOUND", "Recipe not found");

    // Also update recipe title in meal_plan_items if title changed
    if (updates.title) {
      await supabase
        .from("meal_plan_items")
        .update({ recipe_title: updates.title })
        .eq("recipe_id", `own-${rawId}`)
        .eq("user_id", user.id);

      await supabase
        .from("favorites")
        .update({
          title: updates.title,
          image: updates.photo_url !== undefined ? updates.photo_url : undefined,
        })
        .eq("recipe_id", `own-${rawId}`)
        .eq("user_id", user.id);
    }

    return NextResponse.json({
      recipe: {
        ...data,
        recipe_id: `own-${data.id}`,
      },
    });
  } catch (e) {
    return handleError(e);
  }
}

// DELETE /api/v1/my-recipes/[id] (Member, FR-10)
export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const auth = await requireUser();
  if (!auth) {
    return errorResponse(401, "UNAUTHORIZED", "You must be signed in to delete this recipe");
  }
  if (!auth.is_active || (auth as unknown) instanceof Response) {
    return errorResponse(403, "FORBIDDEN", "Your account is deactivated.");
  }
  const { user, supabase } = auth;
  const { id } = await params;
  const rawId = id.replace(/^own-/, "");
  const recipeId = `own-${rawId}`;

  try {
    // 1. Delete from own_recipes
    const { error } = await supabase
      .from("own_recipes")
      .delete()
      .eq("id", rawId)
      .eq("user_id", user.id);

    if (error) return handleError(error);

    // 2. Also remove that member's favorites and meal_plan_items rows whose recipe_id is that "own-" id
    await Promise.all([
      supabase
        .from("favorites")
        .delete()
        .eq("recipe_id", recipeId)
        .eq("user_id", user.id),
      supabase
        .from("meal_plan_items")
        .delete()
        .eq("recipe_id", recipeId)
        .eq("user_id", user.id),
    ]);

    return NextResponse.json({ ok: true });
  } catch (e) {
    return handleError(e);
  }
}
