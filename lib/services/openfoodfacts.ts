import { fetchJson } from "@/lib/http";

// Open Food Facts: product name and nutrition from a barcode or product search (FR-11).
// A descriptive User-Agent is required by the provider (set OFF_USER_AGENT in .env.local).
export type Product = {
  barcode: string;
  name: string;
  brand: string | null;
  quantity: string | null;
  caloriesPer100g: number | null;
  allergens: string[];
};

type RawOffProduct = {
  code?: string;
  product_name?: string;
  brands?: string;
  quantity?: string;
  allergens_tags?: string[];
  nutriments?: Record<string, number>;
};

type OffResponse = {
  status: number;
  product?: RawOffProduct;
};

type OffSearchResponse = {
  products?: RawOffProduct[];
};

function getOffHeaders(): HeadersInit {
  return {
    "User-Agent": process.env.OFF_USER_AGENT ?? "RecipeMealPlanner/1.0 (contact@example.com)",
  };
}

function normalizeProduct(p: RawOffProduct, fallbackBarcode = ""): Product {
  const rawCode = (p.code ?? fallbackBarcode).trim();
  return {
    barcode: rawCode,
    name: p.product_name?.trim() || "Unknown product",
    brand: p.brands?.trim() || null,
    quantity: p.quantity?.trim() || null,
    caloriesPer100g:
      typeof p.nutriments?.["energy-kcal_100g"] === "number"
        ? p.nutriments["energy-kcal_100g"]
        : null,
    allergens: (p.allergens_tags ?? []).map((a) => a.replace(/^[a-z]{2}:/i, "").toLowerCase()),
  };
}

export async function lookupBarcode(barcode: string): Promise<Product | null> {
  const url =
    `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(barcode)}.json` +
    `?fields=code,product_name,brands,quantity,nutriments,allergens_tags`;
  const data = await fetchJson<OffResponse>(url, {
    headers: getOffHeaders(),
  });
  if (data.status !== 1 || !data.product) return null;
  return normalizeProduct(data.product, barcode);
}

export async function searchProductsByName(query: string): Promise<Product[]> {
  const url =
    `https://world.openfoodfacts.org/cgi/search.pl` +
    `?search_terms=${encodeURIComponent(query)}` +
    `&search_simple=1&action=process&json=1&page_size=8` +
    `&fields=code,product_name,brands,quantity,nutriments,allergens_tags`;

  const data = await fetchJson<OffSearchResponse>(url, {
    headers: getOffHeaders(),
  });

  const list = data.products ?? [];
  return list
    .filter((p) => Boolean(p.product_name?.trim()) && Boolean(p.code?.trim()))
    .map((p) => normalizeProduct(p));
}
