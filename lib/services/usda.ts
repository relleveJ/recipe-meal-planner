import { fetchJson } from "@/lib/http";

// USDA FoodData Central: nutrition per 100 g of an ingredient (FR-06, FR-09).
const BASE = "https://api.nal.usda.gov/fdc/v1";

export type Nutrition = {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
};

const NUTRIENT_ID = {
  calories: 1008,
  protein: 1003,
  fat: 1004,
  carbs: 1005,
} as const;

type RawFoodNutrient = {
  nutrientId: number;
  value: number;
};

type RawFood = {
  fdcId: number;
  description: string;
  dataType?: string;
  foodNutrients: RawFoodNutrient[];
};

type SearchResponse = {
  foods?: RawFood[];
};

/**
 * Sanitizes and cleans ingredient names by stripping parenthetical notes,
 * leading counts/numbers, and common culinary preparation adjectives that throw off USDA search.
 */
export function cleanIngredientForUSDA(rawName: string): string {
  let name = rawName.toLowerCase().trim();

  // Remove content in parentheses, e.g. "garlic (minced)", "chicken (skinless)"
  name = name.replace(/\([^)]*\)/g, " ");

  // Remove leading numbers or fractions, e.g. "2 eggs" -> "eggs"
  name = name.replace(/^[\d\s\/\.-]+/, " ");

  // Remove common culinary prep words
  name = name.replace(
    /\b(cloves? of|cloves?|minced|chopped|diced|sliced|crushed|peeled|grated|shredded|melted|fresh|dried|dry|ground|boneless|skinless|cooked|raw|pieces?|halved|quartered|whole|finely|roughly|to taste)\b/g,
    " "
  );

  // Normalize spaces
  name = name.replace(/\s+/g, " ").trim();

  // If cleaning resulted in an empty string (e.g. input was just "cloves"), fall back to original
  return name.length > 0 ? name : rawName.toLowerCase().trim();
}

/**
 * Scores a USDA food candidate based on similarity to query, penalizing processed/baby food/candy.
 */
function scoreFoodCandidate(food: RawFood, query: string): number {
  const desc = food.description.toLowerCase();
  let score = 0;

  // Exact or prefix match
  if (desc === query) score += 100;
  else if (desc.startsWith(query)) score += 50;
  else if (desc.includes(query)) score += 25;

  // Prefer standard fresh/raw/unprepared foods
  if (desc.includes("raw") || desc.includes("fresh") || desc.includes("unprepared")) {
    score += 15;
  }

  // Penalize processed lunchmeats, baby food, fast foods, candy, spreads unless explicitly searched
  if (!query.includes("lunchmeat") && desc.includes("lunchmeat")) score -= 30;
  if (!query.includes("spread") && desc.includes("spread")) score -= 25;
  if (!query.includes("baby") && desc.includes("babyfood")) score -= 40;
  if (!query.includes("fast food") && desc.includes("fast foods")) score -= 30;
  if (!query.includes("candy") && desc.includes("candies")) score -= 30;

  return score;
}

/**
 * Looks up an ingredient in USDA FoodData Central.
 * First queries Foundation & SR Legacy databases; falls back to all databases if not found.
 */
export async function lookupIngredient(
  name: string
): Promise<{ fdcId: number; description: string; per100g: Nutrition } | null> {
  const key = process.env.USDA_API_KEY;
  if (!key) throw new Error("USDA_API_KEY is not set");

  const cleanedQuery = cleanIngredientForUSDA(name);

  // 1. Try Foundation and SR Legacy with cleaned name
  const primaryUrl =
    `${BASE}/foods/search?api_key=${encodeURIComponent(key)}` +
    `&query=${encodeURIComponent(cleanedQuery)}` +
    `&pageSize=5&dataType=Foundation&dataType=SR%20Legacy`;

  let data = await fetchJson<SearchResponse>(primaryUrl);
  let foods = data.foods ?? [];

  // 2. If no foods found, try with original name in Foundation/SR Legacy
  if (foods.length === 0 && cleanedQuery !== name.toLowerCase().trim()) {
    const rawUrl =
      `${BASE}/foods/search?api_key=${encodeURIComponent(key)}` +
      `&query=${encodeURIComponent(name.toLowerCase().trim())}` +
      `&pageSize=5&dataType=Foundation&dataType=SR%20Legacy`;
    data = await fetchJson<SearchResponse>(rawUrl);
    foods = data.foods ?? [];
  }

  // 3. If still no foods found, fallback to general search without dataType restriction
  if (foods.length === 0) {
    const fallbackUrl =
      `${BASE}/foods/search?api_key=${encodeURIComponent(key)}` +
      `&query=${encodeURIComponent(cleanedQuery)}` +
      `&pageSize=5`;
    data = await fetchJson<SearchResponse>(fallbackUrl);
    foods = data.foods ?? [];
  }

  if (foods.length === 0) return null;

  // Rank foods by score
  foods.sort((a, b) => scoreFoodCandidate(b, cleanedQuery) - scoreFoodCandidate(a, cleanedQuery));
  const topFood = foods[0];
  if (!topFood) return null;

  const pickNutrient = (id: number) =>
    topFood.foodNutrients.find((n) => n.nutrientId === id)?.value ?? 0;

  return {
    fdcId: topFood.fdcId,
    description: topFood.description,
    per100g: {
      calories: pickNutrient(NUTRIENT_ID.calories),
      protein: pickNutrient(NUTRIENT_ID.protein),
      carbs: pickNutrient(NUTRIENT_ID.carbs),
      fat: pickNutrient(NUTRIENT_ID.fat),
    },
  };
}

export function scaleNutrition(per100g: Nutrition, grams: number): Nutrition {
  const f = Math.max(0, grams) / 100;
  return {
    calories: per100g.calories * f,
    protein: per100g.protein * f,
    carbs: per100g.carbs * f,
    fat: per100g.fat * f,
  };
}

export function sumNutrition(items: Nutrition[]): Nutrition {
  return items.reduce(
    (t, n) => ({
      calories: t.calories + n.calories,
      protein: t.protein + n.protein,
      carbs: t.carbs + n.carbs,
      fat: t.fat + n.fat,
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0 }
  );
}
