import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { errorResponse, handleError } from "@/lib/api";
import { requireUser } from "@/lib/auth";

const addFavoriteSchema = z.object({
  recipeId: z.string().trim().min(1, "recipeId is required"),
  title: z.string().trim().min(1, "title is required"),
  image: z.string().nullable().optional(),
});

// GET /api/v1/favorites (Member, FR-07)
export async function GET() {
  const auth = await requireUser();
  if (!auth) {
    return errorResponse(401, "UNAUTHORIZED", "You must be signed in to view favorites");
  }
  if (auth instanceof Response) return auth;
  const { supabase } = auth;

  try {
    const { data, error } = await supabase
      .from("favorites")
      .select("id, recipe_id, title, image, created_at")
      .order("created_at", { ascending: false });

    if (error) return handleError(error);
    return NextResponse.json({ favorites: data ?? [] });
  } catch (e) {
    return handleError(e);
  }
}

// POST /api/v1/favorites (Member, FR-07)
export async function POST(req: NextRequest) {
  const auth = await requireUser();
  if (!auth) {
    return errorResponse(401, "UNAUTHORIZED", "You must be signed in to add favorites");
  }
  if (auth instanceof Response) return auth;
  const { user, supabase } = auth;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return errorResponse(400, "BAD_REQUEST", "Invalid JSON payload");
  }

  const parsed = addFavoriteSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse(400, "BAD_REQUEST", parsed.error.issues[0]?.message || "Invalid input");
  }

  const { recipeId, title, image } = parsed.data;

  try {
    // Check if already in favorites to return 400 (no 409 per API rules)
    const { data: existing } = await supabase
      .from("favorites")
      .select("id")
      .eq("recipe_id", recipeId)
      .maybeSingle();

    if (existing) {
      return errorResponse(400, "BAD_REQUEST", "Already in favorites");
    }

    const { data, error } = await supabase
      .from("favorites")
      .insert({
        user_id: user.id,
        recipe_id: recipeId,
        title,
        image: image ?? null,
      })
      .select("id, recipe_id, title, image, created_at")
      .single();

    if (error) {
      if (error.code === "23505") {
        return errorResponse(400, "BAD_REQUEST", "Already in favorites");
      }
      return handleError(error);
    }

    return NextResponse.json({ favorite: data }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}
