import { fetchJson } from "@/lib/http";

// Open Food Facts: product name and nutrition from a barcode (FR-11).
// A descriptive User-Agent is required by the provider (set OFF_USER_AGENT in .env.local).
export type Product = {
  barcode: string;
  name: string;
  brand: string | null;
  quantity: string | null;
  caloriesPer100g: number | null;
  allergens: string[];
};

type OffResponse = {
  status: number;
  product?: {
    product_name?: string;
    brands?: string;
    quantity?: string;
    allergens_tags?: string[];
    nutriments?: Record<string, number>;
  };
};

export async function lookupBarcode(barcode: string): Promise<Product | null> {
  const url =
    `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(barcode)}.json` +
    `?fields=product_name,brands,quantity,nutriments,allergens_tags`;
  const data = await fetchJson<OffResponse>(url, {
    headers: {
      "User-Agent": process.env.OFF_USER_AGENT ?? "RecipeMealPlanner/1.0 (contact@example.com)",
    },
  });
  if (data.status !== 1 || !data.product) return null;
  const p = data.product;
  return {
    barcode,
    name: p.product_name || "Unknown product",
    brand: p.brands ?? null,
    quantity: p.quantity ?? null,
    caloriesPer100g: p.nutriments?.["energy-kcal_100g"] ?? null,
    allergens: (p.allergens_tags ?? []).map((a) => a.replace(/^en:/, "")),
  };
}