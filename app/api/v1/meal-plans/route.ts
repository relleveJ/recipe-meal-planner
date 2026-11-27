import { NextRequest, NextResponse } from "next/server";
import { errorResponse, handleError } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { mondayOf } from "@/lib/dates";
import { getRecipe } from "@/lib/recipes";

// GET /api/v1/meal-plans?week= (Member, FR-08)
export async function GET(req: NextRequest) {
  const auth = await requireUser();
  if (!auth) {
    return errorResponse(401, "UNAUTHORIZED", "You must be signed in to view meal plans");
  }
  if (auth instanceof Response) return auth;
  const { user, supabase } = auth;

  const rawWeek = req.nextUrl.searchParams.get("week");
  if (!rawWeek) {
    return errorResponse(400, "BAD_REQUEST", "Query parameter 'week' (YYYY-MM-DD) is required");
  }

  // Validate format YYYY-MM-DD
  if (!/^\d{4}-\d{2}-\d{2}$/.test(rawWeek)) {
    return errorResponse(400, "BAD_REQUEST", "Invalid date format. Expected YYYY-MM-DD");
  }

  const weekStart = mondayOf(rawWeek);

  try {
    const { data: plan, error: planError } = await supabase
      .from("meal_plans")
      .select("id")
      .eq("user_id", user.id)
      .eq("week_start", weekStart)
      .maybeSingle();

    if (planError) return handleError(planError);

    if (!plan) {
      return NextResponse.json({ weekStart, planId: null, items: [] });
    }

    const { data: rawItems, error: itemsError } = await supabase
      .from("meal_plan_items")
      .select("id, plan_id, plan_date, slot, recipe_id, recipe_title, servings")
      .eq("plan_id", plan.id)
      .order("plan_date", { ascending: true });

    if (itemsError) return handleError(itemsError);

    // Enrich meal items with recipe image and category/description
    const items = rawItems ?? [];
    const uniqueIds = Array.from(new Set(items.map((i) => i.recipe_id)));
    const recipeMap = new Map<string, { image: string | null; description: string | null }>();

    await Promise.all(
      uniqueIds.map(async (rid) => {
        try {
          const rec = await getRecipe(rid, { db: supabase });
          if (rec) {
            const desc = [rec.category, rec.area].filter(Boolean).join(" • ");
            recipeMap.set(rid, {
              image: rec.image ?? null,
              description: desc || "Home-cooked recipe",
            });
          }
        } catch {
          // Graceful fallback
        }
      })
    );

    const enrichedItems = items.map((i) => ({
      ...i,
      image: recipeMap.get(i.recipe_id)?.image ?? null,
      description: recipeMap.get(i.recipe_id)?.description ?? "Nutritious meal",
    }));

    return NextResponse.json({
      weekStart,
      planId: plan.id,
      items: enrichedItems,
    });
  } catch (e) {
    return handleError(e);
  }
}
