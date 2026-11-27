import { cached } from "@/lib/cache";
import { lookup } from "@/lib/services/themealdb";
import { getDrinkById } from "@/lib/services/thecocktaildb";
import { createClient } from "@/lib/supabase/server";
import type { Recipe } from "@/lib/services/themealdb";
import type { SupabaseClient } from "@supabase/supabase-js";

export type UnifiedRecipe = Recipe & {
  servings?: number;
  isOwn?: boolean;
};

/**
 * Loads a recipe by ID.
 * - If ID starts with "own-", loads from the public.own_recipes table via the provided
 *   or created Supabase client (RLS enforces privacy to the owner). Own recipes are NOT cached.
 * - If ID starts with "drink-", loads from TheCocktailDB.
 * - Otherwise, loads from TheMealDB with 24-hour api_cache.
 */
export async function getRecipe(
  id: string,
  options?: {
    userId?: string;
    db?: SupabaseClient;
  }
): Promise<UnifiedRecipe | null> {
  if (!id) return null;

  // 1. Own recipe (FR-10)
  if (id.startsWith("own-")) {
    const rawUuid = id.replace(/^own-/, "");
    const supabase = options?.db ?? (await createClient());

    try {
      const { data, error } = await supabase
        .from("own_recipes")
        .select("*")
        .eq("id", rawUuid)
        .maybeSingle();

      if (error || !data) {
        return null;
      }

      return {
        id: `own-${data.id}`,
        title: data.title,
        category: "Custom",
        area: "Custom",
        instructions: data.steps,
        image: data.photo_url || null,
        source: "",
        ingredients: (data.ingredients as { name: string; measure: string }[]) || [],
        servings: Number(data.servings) || 4,
        isOwn: true,
      };
    } catch {
      return null;
    }
  }

  // 2. TheCocktailDB drink (FR-14)
  if (id.startsWith("drink-")) {
    const rawDrinkId = id.replace(/^drink-/, "");
    try {
      const drink = await cached(`drink:v2:id:${rawDrinkId}`, 24 * 60 * 60, () => getDrinkById(rawDrinkId));
      if (!drink) return null;
      return {
        id: `drink-${drink.id}`,
        title: drink.name,
        category: drink.category || "Beverage",
        area: "Cocktail",
        instructions: drink.instructions || "Mix and serve chilled.",
        image: drink.image,
        source: "",
        ingredients: [],
        servings: 1,
        isOwn: false,
      };
    } catch {
      return null;
    }
  }

  // 3. TheMealDB recipe (FR-07, FR-08)
  const meal = await cached(`recipe:${id}`, 24 * 60 * 60, () => lookup(id));
  if (!meal) return null;

  return {
    ...meal,
    isOwn: false,
  };
}

