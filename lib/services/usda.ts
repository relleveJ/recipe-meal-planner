import { fetchJson } from "@/lib/http";

// USDA FoodData Central: nutrition per 100 g of an ingredient (FR-06, FR-09).
const BASE = "https://api.nal.usda.gov/fdc/v1";

export type Nutrition = { calories: number; protein: number; carbs: number; fat: number };

const NUTRIENT_ID = { calories: 1008, protein: 1003, fat: 1004, carbs: 1005 } as const;

type SearchResponse = {
  foods?: {
    fdcId: number;
    description: string;
    foodNutrients: { nutrientId: number; value: number }[];
  }[];
};

export async function lookupIngredient(
  name: string,
): Promise<{ fdcId: number; description: string; per100g: Nutrition } | null> {
  const key = process.env.USDA_API_KEY;
  if (!key) throw new Error("USDA_API_KEY is not set");

  const url =
    `${BASE}/foods/search?api_key=${key}&query=${encodeURIComponent(name)}` +
    `&pageSize=1&dataType=${encodeURIComponent("Foundation,SR Legacy")}`;
  const data = await fetchJson<SearchResponse>(url);
  const food = data.foods?.[0];
  if (!food) return null;

  const pick = (id: number) => food.foodNutrients.find((n) => n.nutrientId === id)?.value ?? 0;
  return {
    fdcId: food.fdcId,
    description: food.description,
    per100g: {
      calories: pick(NUTRIENT_ID.calories),
      protein: pick(NUTRIENT_ID.protein),
      carbs: pick(NUTRIENT_ID.carbs),
      fat: pick(NUTRIENT_ID.fat),
    },
  };
}

export function scaleNutrition(per100g: Nutrition, grams: number): Nutrition {
  const f = grams / 100;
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
    { calories: 0, protein: 0, carbs: 0, fat: 0 },
  );
}