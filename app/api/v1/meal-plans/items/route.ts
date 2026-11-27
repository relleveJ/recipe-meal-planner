import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { errorResponse, handleError } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { mondayOf } from "@/lib/dates";

const postItemSchema = z.object({
  recipeId: z.string().trim().min(1, "recipeId is required"),
  recipeTitle: z.string().trim().min(1, "recipeTitle is required"),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "date must be YYYY-MM-DD"),
  slot: z.enum(["breakfast", "lunch", "dinner", "snack"]),
  servings: z
    .number()
    .min(0.1, "Servings must be greater than 0")
    .max(20, "Servings cannot exceed 20"),
});

// POST /api/v1/meal-plans/items (Member, FR-08)
export async function POST(req: NextRequest) {
  const auth = await requireUser();
  if (!auth) {
    return errorResponse(401, "UNAUTHORIZED", "You must be signed in to add meal plan items");
  }
  if (auth instanceof Response) return auth;
  const { user, supabase } = auth;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return errorResponse(400, "BAD_REQUEST", "Invalid JSON body");
  }

  const parsed = postItemSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse(400, "BAD_REQUEST", parsed.error.issues[0]?.message || "Invalid input");
  }

  const { recipeId, recipeTitle, date, slot, servings } = parsed.data;
  const weekStart = mondayOf(date);

  try {
    // 1. Get or create meal_plan row for this week
    const { data: existingPlanRow, error: planError } = await supabase
      .from("meal_plans")
      .select("id")
      .eq("user_id", user.id)
      .eq("week_start", weekStart)
      .maybeSingle();

    if (planError) return handleError(planError);

    let plan = existingPlanRow;

    if (!plan) {
      const { data: newPlan, error: insertPlanError } = await supabase
        .from("meal_plans")
        .insert({ user_id: user.id, week_start: weekStart })
        .select("id")
        .single();

      if (insertPlanError) {
        // If race condition created it, re-query
        if (insertPlanError.code === "23505") {
          const { data: existingPlan } = await supabase
            .from("meal_plans")
            .select("id")
            .eq("user_id", user.id)
            .eq("week_start", weekStart)
            .single();
          plan = existingPlan;
        } else {
          return handleError(insertPlanError);
        }
      } else {
        plan = newPlan;
      }
    }

    if (!plan) {
      return errorResponse(500, "INTERNAL", "Could not create or find meal plan for this week");
    }

    // 2. Check for duplicate recipe in this slot
    const { data: existingItem } = await supabase
      .from("meal_plan_items")
      .select("id")
      .eq("plan_id", plan.id)
      .eq("plan_date", date)
      .eq("slot", slot)
      .eq("recipe_id", recipeId)
      .maybeSingle();

    if (existingItem) {
      return errorResponse(400, "BAD_REQUEST", "That recipe is already in this slot.");
    }

    // 3. Insert item
    const { data: item, error: itemError } = await supabase
      .from("meal_plan_items")
      .insert({
        user_id: user.id,
        plan_id: plan.id,
        plan_date: date,
        slot,
        recipe_id: recipeId,
        recipe_title: recipeTitle,
        servings,
      })
      .select("id, plan_id, plan_date, slot, recipe_id, recipe_title, servings")
      .single();

    if (itemError) {
      if (itemError.code === "23505") {
        return errorResponse(400, "BAD_REQUEST", "That recipe is already in this slot.");
      }
      return handleError(itemError);
    }

    return NextResponse.json({ item }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}
