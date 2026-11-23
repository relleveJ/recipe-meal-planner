import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { errorResponse, handleError } from "@/lib/api";
import { requireUser } from "@/lib/auth";

export const ingredientSchema = z.object({
  name: z.string().trim().min(1, "Ingredient name must be between 1 and 80 characters").max(80),
  measure: z.string().trim().max(40, "Measure must be up to 40 characters").default(""),
});

export const recipeSchema = z.object({
  title: z.string().trim().min(1, "Title must be between 1 and 120 characters").max(120),
  ingredients: z.array(ingredientSchema).min(1, "At least 1 ingredient is required").max(40, "At most 40 ingredients"),
  steps: z.string().trim().min(1, "Steps must be between 1 and 5000 characters").max(5000),
  servings: z.number().int().min(1, "Servings must be between 1 and 50").max(50).default(4),
  photo_url: z
    .string()
    .trim()
    .max(500, "Photo URL must be up to 500 characters")
    .nullable()
    .optional()
    .refine(
      (val) => !val || /^https?:\/\//i.test(val),
      "Photo URL must start with http:// or https://"
    )
    .transform((val) => (val === "" || val === undefined ? null : val)),
});

// GET /api/v1/my-recipes - Member endpoint (FR-10)
export async function GET() {
  const auth = await requireUser();
  if (!auth) {
    return errorResponse(401, "UNAUTHORIZED", "You must be signed in to view your recipes");
  }
  if (!auth.is_active || (auth as unknown) instanceof Response) {
    return errorResponse(403, "FORBIDDEN", "Your account is deactivated.");
  }
  const { user, supabase } = auth;

  try {
    const { data, error } = await supabase
      .from("own_recipes")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    if (error) {
      return handleError(error);
    }

    const recipes = (data ?? []).map((r) => ({
      ...r,
      recipe_id: `own-${r.id}`,
    }));

    return NextResponse.json({ recipes });
  } catch (e) {
    return handleError(e);
  }
}

// POST /api/v1/my-recipes - Member endpoint (FR-10)
export async function POST(req: NextRequest) {
  const auth = await requireUser();
  if (!auth) {
    return errorResponse(401, "UNAUTHORIZED", "You must be signed in to create recipes");
  }
  if (!auth.is_active || (auth as unknown) instanceof Response) {
    return errorResponse(403, "FORBIDDEN", "Your account is deactivated.");
  }
  const { user, supabase } = auth;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return errorResponse(400, "BAD_REQUEST", "Invalid JSON payload");
  }

  const result = recipeSchema.safeParse(body);
  if (!result.success) {
    const message = result.error.issues[0]?.message ?? "Invalid input";
    return errorResponse(400, "BAD_REQUEST", message);
  }

  const { title, ingredients, steps, servings, photo_url } = result.data;

  try {
    const { data, error } = await supabase
      .from("own_recipes")
      .insert({
        user_id: user.id,
        title,
        ingredients,
        steps,
        servings,
        photo_url: photo_url || null,
      })
      .select("*")
      .single();

    if (error) {
      return handleError(error);
    }

    return NextResponse.json(
      {
        recipe: {
          ...data,
          recipe_id: `own-${data.id}`,
        },
      },
      { status: 201 }
    );
  } catch (e) {
    return handleError(e);
  }
}
