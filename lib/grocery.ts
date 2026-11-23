import { getRecipe } from "@/lib/recipes";
import { DEFAULT_SERVINGS } from "@/lib/nutrition";
import { parseMeasure } from "@/lib/measure";
import type { SupabaseClient } from "@supabase/supabase-js";

export type GroceryItem = {
  key: string;
  name: string;
  quantity: string;
  checked: boolean;
};

type PlanItemInput = {
  recipe_id: string;
  servings: number;
};

type PantryItemInput = {
  name: string;
  quantity?: string | null;
};

/**
 * Normalizes text to lowercase, trimmed, with single spaces.
 */
function normalizeName(name: string): string {
  return name.toLowerCase().trim().replace(/\s+/g, " ");
}

/**
 * Formats fractional/decimal amounts cleanly (e.g. 1.5 -> "1.5", 2.0 -> "2").
 */
function formatAmount(amount: number): string {
  const rounded = Math.round(amount * 100) / 100;
  return String(rounded);
}

/**
 * Generates grocery list from meal plan items, merging duplicates and subtracting pantry items (FR-17).
 */
export async function buildGroceryList(
  planItems: PlanItemInput[],
  pantryItems: PantryItemInput[] = [],
  options?: {
    userId?: string;
    db?: SupabaseClient;
  }
): Promise<GroceryItem[]> {
  if (planItems.length === 0) return [];

  // 1. Fetch each recipe and scale ingredient measures
  type IngredientEntry = {
    amount: number | null;
    unit: string | null;
    rawText: string;
  };

  const ingredientsMap = new Map<string, IngredientEntry[]>();

  for (const item of planItems) {
    const recipe = await getRecipe(item.recipe_id, options);
    if (!recipe) continue;

    const baseServings = recipe.servings ?? DEFAULT_SERVINGS;
    const scale = (Number(item.servings) || 1) / baseServings;

    for (const ing of recipe.ingredients) {
      const normName = normalizeName(ing.name);
      if (!normName) continue;

      const parsed = parseMeasure(ing.measure);
      let entry: IngredientEntry;

      if (parsed) {
        const scaledAmount = parsed.amount * scale;
        entry = {
          amount: scaledAmount,
          unit: parsed.unit,
          rawText: `${formatAmount(scaledAmount)} ${parsed.unit}`,
        };
      } else {
        entry = {
          amount: null,
          unit: null,
          rawText: ing.measure.trim(),
        };
      }

      const existing = ingredientsMap.get(normName) ?? [];
      existing.push(entry);
      ingredientsMap.set(normName, existing);
    }
  }

  // 2. Merge duplicate ingredients
  type MergedIngredient = {
    name: string;
    parsedAmount: number | null;
    unit: string | null;
    quantityStr: string;
  };

  const mergedList: MergedIngredient[] = [];

  for (const [name, entries] of ingredientsMap.entries()) {
    // Check if all entries have the same unit
    const allHaveSameUnit =
      entries.length > 0 &&
      entries.every((e) => e.unit !== null && e.unit === entries[0].unit && e.amount !== null);

    if (allHaveSameUnit && entries[0].unit) {
      const totalAmount = entries.reduce((sum, e) => sum + (e.amount ?? 0), 0);
      const unit = entries[0].unit;
      mergedList.push({
        name,
        parsedAmount: totalAmount,
        unit,
        quantityStr: `${formatAmount(totalAmount)} ${unit}`,
      });
    } else {
      // Different units or unparsed measures: join measure texts with " + "
      const distinctMeasures = Array.from(
        new Set(entries.map((e) => e.rawText).filter(Boolean))
      );
      mergedList.push({
        name,
        parsedAmount: null,
        unit: null,
        quantityStr: distinctMeasures.join(" + "),
      });
    }
  }

  // 3. Pantry Subtraction (FR-10):
  // When a pantry item name equals or contains the ingredient name (or the reverse),
  // subtract if both amounts parse in the same unit and drop the line when the result is 0 or less;
  // otherwise drop the line.
  const normalizedPantry = pantryItems.map((p) => {
    const norm = normalizeName(p.name);
    const parsed = p.quantity ? parseMeasure(p.quantity) : null;
    return {
      name: norm,
      parsedAmount: parsed?.amount ?? null,
      unit: parsed?.unit ?? null,
    };
  });

  const finalGrocery: GroceryItem[] = [];

  for (const ing of mergedList) {
    const matchedPantry = normalizedPantry.find(
      (p) => p.name === ing.name || p.name.includes(ing.name) || ing.name.includes(p.name)
    );

    if (matchedPantry) {
      if (
        ing.parsedAmount !== null &&
        ing.unit !== null &&
        matchedPantry.parsedAmount !== null &&
        matchedPantry.unit !== null &&
        ing.unit === matchedPantry.unit
      ) {
        const remaining = ing.parsedAmount - matchedPantry.parsedAmount;
        if (remaining <= 0) {
          // In pantry with enough quantity: drop the line
          continue;
        } else {
          // Reduced quantity
          finalGrocery.push({
            key: ing.name,
            name: ing.name,
            quantity: `${formatAmount(remaining)} ${ing.unit}`,
            checked: false,
          });
        }
      } else {
        // Otherwise drop the line per spec
        continue;
      }
    } else {
      // Not in pantry, keep full ingredient line
      finalGrocery.push({
        key: ing.name,
        name: ing.name,
        quantity: ing.quantityStr,
        checked: false,
      });
    }
  }

  // Sort alphabetically by ingredient name
  return finalGrocery.sort((a, b) => a.name.localeCompare(b.name));
}
