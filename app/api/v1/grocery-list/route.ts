import { NextRequest, NextResponse } from "next/server";
import { errorResponse, handleError } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { mondayOf } from "@/lib/dates";
import { buildGroceryList } from "@/lib/grocery";

// GET /api/v1/grocery-list?week= (Member, FR-10)
export async function GET(req: NextRequest) {
  const auth = await requireUser();
  if (!auth) {
    return errorResponse(401, "UNAUTHORIZED", "You must be signed in to view grocery lists");
  }
  const { user, supabase } = auth;

  const rawWeek = req.nextUrl.searchParams.get("week");
  if (!rawWeek) {
    return errorResponse(400, "BAD_REQUEST", "Query parameter 'week' (YYYY-MM-DD) is required");
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(rawWeek)) {
    return errorResponse(400, "BAD_REQUEST", "Invalid date format. Expected YYYY-MM-DD");
  }

  const weekStart = mondayOf(rawWeek);

  try {
    // 1. Fetch meal plan for week
    const { data: plan, error: planErr } = await supabase
      .from("meal_plans")
      .select("id")
      .eq("user_id", user.id)
      .eq("week_start", weekStart)
      .maybeSingle();

    if (planErr) return handleError(planErr);

    if (!plan) {
      return NextResponse.json({ weekStart, items: [] });
    }

    // 2. Fetch plan items, pantry items, and saved grocery checks in parallel
    const [itemsRes, pantryRes, checksRes] = await Promise.all([
      supabase
        .from("meal_plan_items")
        .select("recipe_id, servings")
        .eq("plan_id", plan.id),
      supabase
        .from("pantry_items")
        .select("name, quantity")
        .eq("user_id", user.id),
      supabase
        .from("grocery_checks")
        .select("item_key, checked")
        .eq("user_id", user.id)
        .eq("week_start", weekStart),
    ]);

    if (itemsRes.error) return handleError(itemsRes.error);
    if (pantryRes.error) return handleError(pantryRes.error);
    if (checksRes.error) return handleError(checksRes.error);

    const planItems = itemsRes.data ?? [];
    const pantryItems = pantryRes.data ?? [];
    const checks = checksRes.data ?? [];

    const checksMap = new Map<string, boolean>();
    for (const c of checks) {
      checksMap.set(c.item_key, c.checked);
    }

    // 3. Build grocery list with deduplication and pantry subtraction
    const generatedList = await buildGroceryList(planItems, pantryItems, {
      userId: user.id,
      db: supabase,
    });

    // 4. Merge checked status
    const items = generatedList.map((item) => ({
      ...item,
      checked: checksMap.get(item.key) ?? false,
    }));

    return NextResponse.json({ weekStart, items });
  } catch (e) {
    return handleError(e);
  }
}
