import { NextRequest, NextResponse } from "next/server";
import { errorResponse, handleError } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { mondayOf } from "@/lib/dates";

// GET /api/v1/meal-plans?week= (Member, FR-08)
export async function GET(req: NextRequest) {
  const auth = await requireUser();
  if (!auth) {
    return errorResponse(401, "UNAUTHORIZED", "You must be signed in to view meal plans");
  }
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

    const { data: items, error: itemsError } = await supabase
      .from("meal_plan_items")
      .select("id, plan_id, plan_date, slot, recipe_id, recipe_title, servings")
      .eq("plan_id", plan.id)
      .order("plan_date", { ascending: true });

    if (itemsError) return handleError(itemsError);

    return NextResponse.json({
      weekStart,
      planId: plan.id,
      items: items ?? [],
    });
  } catch (e) {
    return handleError(e);
  }
}
