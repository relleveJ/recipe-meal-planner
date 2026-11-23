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
};

/**
 * Calculates recipe nutrition using USDA FoodData Central.
 * Caches individual ingredient lookups for 24h and total recipe nutrition for 24h.
 * Returns null if USDA is unconfigured or unavailable.
 */
export async function getRecipeNutrition(recipe: Recipe): Promise<RecipeNutrition | null> {
  const recipeCacheKey = `nutrition:recipe:${recipe.id}`;

  return cached<RecipeNutrition | null>(recipeCacheKey, 24 * 60 * 60, async () => {
    // If USDA API key is not present, return null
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
        const grams = parsed ? toGrams(parsed) : null;

        if (!grams || grams <= 0) {
          missing.push(name);
          continue;
        }

        try {
          const usdaFood = await cached(
            `usda:${name}`,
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
        calories: Math.round(totalsRaw.calories / DEFAULT_SERVINGS),
        protein: Math.round((totalsRaw.protein / DEFAULT_SERVINGS) * 10) / 10,
        carbs: Math.round((totalsRaw.carbs / DEFAULT_SERVINGS) * 10) / 10,
        fat: Math.round((totalsRaw.fat / DEFAULT_SERVINGS) * 10) / 10,
      };

      return {
        perServing,
        totals,
        missing,
        servings: DEFAULT_SERVINGS,
      };
    } catch {
      return null;
    }
  });
}
