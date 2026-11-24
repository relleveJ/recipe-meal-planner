import { cached } from "@/lib/cache";
import { parseMeasure, toGrams } from "@/lib/measure";
import { lookupIngredient, scaleNutrition, sumNutrition } from "@/lib/services/usda";
import type { Nutrition } from "@/lib/services/usda";
import type { Recipe } from "@/lib/services/themealdb";

export const DEFAULT_SERVINGS = 4;

export type RecipeNutrition = {
  perServing: Nutrition;
  totals: Nutrition;
  missing: string[];
  servings: number;
  isIncomplete: boolean;
};

/**
 * Detects serving count from recipe instructions if available (e.g. "Serves 4", "Makes 6 servings", "Yield: 2").
 */
export function detectServingsFromInstructions(instructions?: string | null): number | null {
  if (!instructions) return null;
  const match = instructions.match(/\b(?:serves|servings|yields?|makes)\s*(?:about|approx\.?)?\s*(\d{1,2})\b/i);
  if (match) {
    const num = parseInt(match[1], 10);
    if (num >= 1 && num <= 24) return num;
  }
  return null;
}

/**
 * Calculates recipe nutrition using USDA FoodData Central.
 * - For TheMealDB recipes: caches total recipe nutrition for 24h.
 * - For member own recipes: never cached in api_cache.
 * Returns null if USDA is unconfigured or unavailable.
 */
export async function getRecipeNutrition(
  recipe: Recipe & { servings?: number }
): Promise<RecipeNutrition | null> {
  // Determine realistic serving count
  let servingsCount = Number(recipe.servings) || 0;
  if (!servingsCount || servingsCount <= 0) {
    servingsCount = detectServingsFromInstructions(recipe.instructions) ?? DEFAULT_SERVINGS;
  }

  async function compute(): Promise<RecipeNutrition | null> {
    if (!process.env.USDA_API_KEY) {
      return null;
    }

    try {
      const missing: string[] = [];
      const ingredientNutritions: Nutrition[] = [];

      // Deduplicate ingredients by normalized name
      const uniqueIngredientsMap = new Map<string, string>();
      for (const ing of recipe.ingredients) {
        const norm = ing.name.trim().toLowerCase();
        if (!norm) continue;
        if (!uniqueIngredientsMap.has(norm)) {
          uniqueIngredientsMap.set(norm, ing.measure);
        }
      }

      for (const [name, measure] of uniqueIngredientsMap.entries()) {
        const parsed = parseMeasure(measure);
        const grams = parsed ? toGrams(parsed, name) : null;

        if (!grams || grams <= 0) {
          missing.push(name);
          continue;
        }

        try {
          const usdaFood = await cached(
            `usda:v2:${name}`,
            24 * 60 * 60,
            () => lookupIngredient(name)
          );

          if (!usdaFood) {
            missing.push(name);
            continue;
          }

          const scaled = scaleNutrition(usdaFood.per100g, grams);
          ingredientNutritions.push(scaled);
        } catch {
          missing.push(name);
        }
      }

      const totalsRaw = sumNutrition(ingredientNutritions);

      const totals: Nutrition = {
        calories: Math.round(totalsRaw.calories),
        protein: Math.round(totalsRaw.protein * 10) / 10,
        carbs: Math.round(totalsRaw.carbs * 10) / 10,
        fat: Math.round(totalsRaw.fat * 10) / 10,
      };

      const perServing: Nutrition = {
        calories: Math.round(totalsRaw.calories / servingsCount),
        protein: Math.round((totalsRaw.protein / servingsCount) * 10) / 10,
        carbs: Math.round((totalsRaw.carbs / servingsCount) * 10) / 10,
        fat: Math.round((totalsRaw.fat / servingsCount) * 10) / 10,
      };

      // Incomplete flag: true if any ingredients are missing or totals calculate to 0
      const isIncomplete = missing.length > 0 || totals.calories === 0;

      return {
        perServing,
        totals,
        missing,
        servings: servingsCount,
        isIncomplete,
      };
    } catch {
      return null;
    }
  }

  // Do not cache own recipes (FR-10 rule: "Do not cache own recipes")
  if (recipe.id.startsWith("own-")) {
    return compute();
  }

  const recipeCacheKey = `nutrition:recipe:v2:${recipe.id}`;
  return cached<RecipeNutrition | null>(recipeCacheKey, 24 * 60 * 60, compute);
}
