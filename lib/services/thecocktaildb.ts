import { fetchJson } from "@/lib/http";

// TheCocktailDB: non-alcoholic drink suggestions to go with a recipe (FR-14).
// Same style as TheMealDB. "1" is the free test key; check the provider's terms before public release.
const BASE = `https://www.thecocktaildb.com/api/json/v1/${process.env.THECOCKTAILDB_API_KEY ?? "1"}`;

export type DrinkIngredient = {
  name: string;
  measure: string;
};

export type DrinkSummary = {
  id: string;
  name: string;
  image: string | null;
  category?: string | null;
  glass?: string | null;
  instructions?: string | null;
  ingredients?: DrinkIngredient[];
};

type RawDrink = Record<string, string | null | undefined> & {
  idDrink: string;
  strDrink: string;
  strDrinkThumb: string | null;
  strCategory?: string | null;
  strGlass?: string | null;
  strInstructions?: string | null;
};

function extractDrinkIngredients(d: RawDrink): DrinkIngredient[] {
  const list: DrinkIngredient[] = [];
  for (let i = 1; i <= 15; i++) {
    const name = d[`strIngredient${i}`]?.trim();
    if (name) {
      list.push({
        name,
        measure: (d[`strMeasure${i}`] ?? "").trim(),
      });
    }
  }
  return list;
}

function normalizeDrink(d: RawDrink): DrinkSummary {
  return {
    id: d.idDrink,
    name: d.strDrink,
    image: d.strDrinkThumb ?? null,
    category: d.strCategory ?? null,
    glass: d.strGlass ?? null,
    instructions: d.strInstructions ?? null,
    ingredients: extractDrinkIngredients(d),
  };
}

// Every non-alcoholic drink (the route caches this list for 24 hours).
export async function listNonAlcoholic(): Promise<DrinkSummary[]> {
  const data = await fetchJson<{ drinks: RawDrink[] | null }>(`${BASE}/filter.php?a=Non_Alcoholic`);
  return (data.drinks ?? []).map((d) => ({
    id: d.idDrink,
    name: d.strDrink,
    image: d.strDrinkThumb ?? null,
  }));
}

// Search drinks by keyword from TheCocktailDB
export async function searchDrinks(query: string): Promise<DrinkSummary[]> {
  const trimmed = query.trim();
  if (!trimmed) return listNonAlcoholic();
  const data = await fetchJson<{ drinks: RawDrink[] | null }>(
    `${BASE}/search.php?s=${encodeURIComponent(trimmed)}`
  );
  return (data.drinks ?? []).map(normalizeDrink);
}

// Look up drink details by ID
export async function getDrinkById(id: string): Promise<DrinkSummary | null> {
  const data = await fetchJson<{ drinks: RawDrink[] | null }>(
    `${BASE}/lookup.php?i=${encodeURIComponent(id)}`
  );
  const d = data.drinks?.[0];
  if (!d) return null;
  return normalizeDrink(d);
}

// Pick the same few drinks for the same seed (for example a recipe id), so the page does not flicker.
export function pickDrinks(all: DrinkSummary[], seed: string, count = 3): DrinkSummary[] {
  if (all.length === 0) return [];
  let hash = 0;
  for (const ch of seed) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  const out: DrinkSummary[] = [];
  for (let i = 0; i < Math.min(count, all.length); i++) {
    out.push(all[(hash + i * 7) % all.length]);
  }
  return Array.from(new Map(out.map((d) => [d.id, d])).values());
}
