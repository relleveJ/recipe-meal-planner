import { NextRequest, NextResponse } from "next/server";
import { errorResponse, handleError } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { mondayOf, weekDates } from "@/lib/dates";
import { getRecipe } from "@/lib/recipes";
import { getRecipeNutrition } from "@/lib/nutrition";
import { getCalorieStatus } from "@/lib/planner-constants";
import type { Nutrition } from "@/lib/services/usda";

// GET /api/v1/meal-plans/nutrition?week= (Member, FR-09)
export async function GET(req: NextRequest) {
  const auth = await requireUser();
  if (!auth) {
    return errorResponse(401, "UNAUTHORIZED", "You must be signed in to view nutrition summaries");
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
  const dates = weekDates(weekStart);

  try {
    // 1. Fetch user daily calorie goal
    const { data: profile } = await supabase
      .from("profiles")
      .select("daily_calorie_goal")
      .eq("id", user.id)
      .maybeSingle();

    const goal = profile?.daily_calorie_goal ?? null;

    // 2. Fetch meal plan for the week
    const { data: plan } = await supabase
      .from("meal_plans")
      .select("id")
      .eq("user_id", user.id)
      .eq("week_start", weekStart)
      .maybeSingle();

    if (!plan) {
      // Empty week
      const emptyDays = dates.map((date) => ({
        date,
        calories: 0,
        protein: 0,
        carbs: 0,
        fat: 0,
        status: getCalorieStatus(0, goal),
        meals: [],
      }));

      return NextResponse.json({
        weekStart,
        days: emptyDays,
        week: { calories: 0, protein: 0, carbs: 0, fat: 0 },
        goal,
        incomplete: [],
      });
    }

    // 3. Fetch all items in this plan
    const { data: items, error: itemsError } = await supabase
      .from("meal_plan_items")
      .select("id, plan_date, slot, recipe_id, recipe_title, servings")
      .eq("plan_id", plan.id);

    if (itemsError) return handleError(itemsError);

    type PlanItemRow = {
      id: string;
      plan_date: string;
      slot: string;
      recipe_id: string;
      recipe_title: string;
      servings: number;
    };

    const planItems: PlanItemRow[] = (items as unknown as PlanItemRow[]) ?? [];
    const incompleteSet = new Set<string>();

    // 4. Cache and fetch nutrition for unique recipes
    const uniqueRecipeIds = Array.from(new Set(planItems.map((i: PlanItemRow) => i.recipe_id)));
    const nutritionMap = new Map<string, Nutrition | null>();

    await Promise.all(
      uniqueRecipeIds.map(async (rid) => {
        try {
          const recipe = await getRecipe(rid, {
            userId: user.id,
            db: supabase,
          });
          if (!recipe) {
            nutritionMap.set(rid, null);
            return;
          }
          const nut = await getRecipeNutrition(recipe);
          if (!nut) {
            nutritionMap.set(rid, null);
            return;
          }
          nutritionMap.set(rid, nut.perServing);
        } catch {
          nutritionMap.set(rid, null);
        }
      })
    );

    // 5. Aggregate nutrition per day, per meal, and track incomplete
    type MealNutDetail = {
      itemId: string;
      slot: string;
      recipeTitle: string;
      servings: number;
      calories: number;
      protein: number;
      carbs: number;
      fat: number;
    };

    const dayTotals: Record<string, Nutrition> = {};
    const dayMeals: Record<string, MealNutDetail[]> = {};
    for (const d of dates) {
      dayTotals[d] = { calories: 0, protein: 0, carbs: 0, fat: 0 };
      dayMeals[d] = [];
    }

    for (const item of planItems) {
      const perServing = nutritionMap.get(item.recipe_id);
      const servings = Number(item.servings) || 1;
      const targetDate = item.plan_date;

      if (!dayTotals[targetDate]) {
        dayTotals[targetDate] = { calories: 0, protein: 0, carbs: 0, fat: 0 };
        dayMeals[targetDate] = [];
      }

      if (!perServing) {
        incompleteSet.add(item.recipe_title);
        dayMeals[targetDate].push({
          itemId: item.id,
          slot: item.slot,
          recipeTitle: item.recipe_title,
          servings,
          calories: 0,
          protein: 0,
          carbs: 0,
          fat: 0,
        });
        continue;
      }

      const itemCalories = Math.round(perServing.calories * servings);
      const itemProtein = Math.round(perServing.protein * servings * 10) / 10;
      const itemCarbs = Math.round(perServing.carbs * servings * 10) / 10;
      const itemFat = Math.round(perServing.fat * servings * 10) / 10;

      dayMeals[targetDate].push({
        itemId: item.id,
        slot: item.slot,
        recipeTitle: item.recipe_title,
        servings,
        calories: itemCalories,
        protein: itemProtein,
        carbs: itemCarbs,
        fat: itemFat,
      });

      dayTotals[targetDate].calories += perServing.calories * servings;
      dayTotals[targetDate].protein += perServing.protein * servings;
      dayTotals[targetDate].carbs += perServing.carbs * servings;
      dayTotals[targetDate].fat += perServing.fat * servings;
    }

    // 6. Format day results
    let weekCalories = 0;
    let weekProtein = 0;
    let weekCarbs = 0;
    let weekFat = 0;

    const days = dates.map((date) => {
      const raw = dayTotals[date] ?? { calories: 0, protein: 0, carbs: 0, fat: 0 };
      const calories = Math.round(raw.calories);
      const protein = Math.round(raw.protein * 10) / 10;
      const carbs = Math.round(raw.carbs * 10) / 10;
      const fat = Math.round(raw.fat * 10) / 10;

      weekCalories += calories;
      weekProtein += protein;
      weekCarbs += carbs;
      weekFat += fat;

      return {
        date,
        calories,
        protein,
        carbs,
        fat,
        status: getCalorieStatus(calories, goal),
        meals: dayMeals[date] ?? [],
      };
    });

    const weekTotals = {
      calories: Math.round(weekCalories),
      protein: Math.round(weekProtein * 10) / 10,
      carbs: Math.round(weekCarbs * 10) / 10,
      fat: Math.round(weekFat * 10) / 10,
    };

    return NextResponse.json({
      weekStart,
      days,
      week: weekTotals,
      goal,
      incomplete: Array.from(incompleteSet),
    });
  } catch (e) {
    return handleError(e);
  }
}
