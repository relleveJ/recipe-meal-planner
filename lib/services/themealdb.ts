import { fetchJson } from "@/lib/http";

// TheMealDB: recipes, categories, cuisines, filter by one main ingredient (FR-05, FR-06).
const BASE = `https://www.themealdb.com/api/json/v1/${process.env.THEMEALDB_API_KEY ?? "1"}`;

type RawMeal = Record<string, string | null>;

export type Ingredient = { name: string; measure: string };

export type Recipe = {
  id: string;
  title: string;
  category: string | null;
  area: string | null;
  instructions: string | null;
  image: string | null;
  source: string;
  ingredients: Ingredient[];
};

export type RecipeSummary = { id: string; title: string; image: string | null };

function normalize(m: RawMeal): Recipe {
  const ingredients: Ingredient[] = [];
  for (let i = 1; i <= 20; i++) {
    const name = m[`strIngredient${i}`]?.trim();
    if (name) ingredients.push({ name, measure: (m[`strMeasure${i}`] ?? "").trim() });
  }
  return {
    id: m.idMeal ?? "",
    title: m.strMeal ?? "",
    category: m.strCategory ?? null,
    area: m.strArea ?? null,
    instructions: m.strInstructions ?? null,
    image: m.strMealThumb ?? null,
    source: m.strSource || `https://www.themealdb.com/meal/${m.idMeal}`,
    ingredients,
  };
}

async function meals(path: string): Promise<RawMeal[]> {
  const data = await fetchJson<{ meals: RawMeal[] | null }>(`${BASE}/${path}`);
  return data.meals ?? [];
}

export async function searchByName(query: string): Promise<Recipe[]> {
  return (await meals(`search.php?s=${encodeURIComponent(query)}`)).map(normalize);
}

export async function lookup(id: string): Promise<Recipe | null> {
  const list = await meals(`lookup.php?i=${encodeURIComponent(id)}`);
  return list.length ? normalize(list[0]) : null;
}

// kind: c = category, a = area (cuisine), i = main ingredient (one at a time)
export async function filterBy(kind: "c" | "a" | "i", value: string): Promise<RecipeSummary[]> {
  const list = await meals(`filter.php?${kind}=${encodeURIComponent(value)}`);
  return list.map((m) => ({
    id: m.idMeal ?? "",
    title: m.strMeal ?? "",
    image: m.strMealThumb ?? null,
  }));
}

export async function listCategories(): Promise<string[]> {
  const data = await fetchJson<{ categories: { strCategory: string }[] }>(`${BASE}/categories.php`);
  return data.categories.map((c) => c.strCategory);
}