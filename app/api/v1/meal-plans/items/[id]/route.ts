import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { errorResponse, handleError } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { mondayOf } from "@/lib/dates";

type Ctx = { params: Promise<{ id: string }> };

const patchItemSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "date must be YYYY-MM-DD").optional(),
  slot: z.enum(["breakfast", "lunch", "dinner", "snack"]).optional(),
  servings: z.number().min(1, "Minimum is 1 serving").max(20, "Servings cannot exceed 20").optional(),
  recipeId: z.string().trim().min(1).optional(),
  recipeTitle: z.string().trim().min(1).optional(),
});

// PATCH /api/v1/meal-plans/items/[id] (Member, FR-08)
export async function PATCH(req: NextRequest, { params }: Ctx) {
  const auth = await requireUser();
  if (!auth) {
    return errorResponse(401, "UNAUTHORIZED", "You must be signed in to modify meal plans");
  }
  if (auth instanceof Response) return auth;
  const { user, supabase } = auth;
  const { id } = await params;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return errorResponse(400, "BAD_REQUEST", "Invalid JSON payload");
  }

  const parsed = patchItemSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse(400, "BAD_REQUEST", parsed.error.issues[0]?.message || "Invalid input");
  }

  try {
    // 1. Fetch existing item to check ownership
    const { data: item, error: fetchErr } = await supabase
      .from("meal_plan_items")
      .select("*")
      .eq("id", id)
      .eq("user_id", user.id)
      .maybeSingle();

    if (fetchErr) return handleError(fetchErr);
    if (!item) return errorResponse(404, "NOT_FOUND", "Meal plan item not found");

    const newDate = parsed.data.date ?? item.plan_date;
    const newSlot = parsed.data.slot ?? item.slot;
    const newServings = parsed.data.servings ?? item.servings;
    const newRecipeId = parsed.data.recipeId ?? item.recipe_id;
    const newRecipeTitle = parsed.data.recipeTitle ?? item.recipe_title;

    let targetPlanId = item.plan_id;

    // 2. If moving to another date/week, check if plan_id needs to change
    if (parsed.data.date && parsed.data.date !== item.plan_date) {
      const targetWeekStart = mondayOf(newDate);
      let { data: targetPlan } = await supabase
        .from("meal_plans")
        .select("id")
        .eq("user_id", user.id)
        .eq("week_start", targetWeekStart)
        .maybeSingle();

      if (!targetPlan) {
        const { data: createdPlan, error: createPlanErr } = await supabase
          .from("meal_plans")
          .insert({ user_id: user.id, week_start: targetWeekStart })
          .select("id")
          .single();
        if (createPlanErr) return handleError(createPlanErr);
        targetPlan = createdPlan;
      }
      targetPlanId = targetPlan.id;
    }

    // 3. Check for conflict with another item
    const { data: conflict } = await supabase
      .from("meal_plan_items")
      .select("id")
      .eq("plan_id", targetPlanId)
      .eq("plan_date", newDate)
      .eq("slot", newSlot)
      .eq("recipe_id", newRecipeId)
      .neq("id", id)
      .maybeSingle();

    if (conflict) {
      return errorResponse(400, "BAD_REQUEST", "That recipe is already in this slot.");
    }

    // 4. Update the item
    const { data: updatedItem, error: updateErr } = await supabase
      .from("meal_plan_items")
      .update({
        plan_id: targetPlanId,
        plan_date: newDate,
        slot: newSlot,
        servings: newServings,
        recipe_id: newRecipeId,
        recipe_title: newRecipeTitle,
      })
      .eq("id", id)
      .select("id, plan_id, plan_date, slot, recipe_id, recipe_title, servings")
      .single();

    if (updateErr) {
      if (updateErr.code === "23505") {
        return errorResponse(400, "BAD_REQUEST", "That recipe is already in this slot.");
      }
      return handleError(updateErr);
    }

    return NextResponse.json({ item: updatedItem });
  } catch (e) {
    return handleError(e);
  }
}

// DELETE /api/v1/meal-plans/items/[id] (Member, FR-08)
export async function DELETE(_req: Request, { params }: Ctx) {
  const auth = await requireUser();
  if (!auth) {
    return errorResponse(401, "UNAUTHORIZED", "You must be signed in to remove meal plan items");
  }
  if (auth instanceof Response) return auth;
  const { user, supabase } = auth;
  const { id } = await params;

  try {
    const { data, error } = await supabase
      .from("meal_plan_items")
      .delete()
      .eq("id", id)
      .eq("user_id", user.id)
      .select("id");

    if (error) return handleError(error);
    if (!data || data.length === 0) {
      return errorResponse(404, "NOT_FOUND", "Meal plan item not found");
    }

    return NextResponse.json({ ok: true });
  } catch (e) {
    return handleError(e);
  }
}
