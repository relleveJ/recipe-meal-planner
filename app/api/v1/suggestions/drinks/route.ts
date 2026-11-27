import { NextRequest, NextResponse } from "next/server";
import { handleError } from "@/lib/api";
import { cached } from "@/lib/cache";
import { listNonAlcoholic, pickDrinks, searchDrinks, getDrinkById } from "@/lib/services/thecocktaildb";

// GET /api/v1/suggestions/drinks?recipeId=52772 | ?all=true | ?q=margarita | ?id=12560 (public, FR-14)
export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  const recipeId = p.get("recipeId");
  const all = p.get("all");
  const q = p.get("q")?.trim();
  const id = p.get("id")?.trim();

  try {
    if (id) {
      const drink = await cached(`drink:v2:id:${id}`, 24 * 60 * 60, () => getDrinkById(id));
      return NextResponse.json({ drink });
    }

    if (q) {
      const results = await cached(`drinks:v2:q:${q.toLowerCase()}`, 24 * 60 * 60, () => searchDrinks(q));
      return NextResponse.json({ drinks: results });
    }

    const nonAlcoholic = await cached("drinks:non-alcoholic", 24 * 60 * 60, () => listNonAlcoholic());

    if (all === "true" || (!recipeId && !q)) {
      return NextResponse.json({ drinks: nonAlcoholic });
    }

    return NextResponse.json({ drinks: pickDrinks(nonAlcoholic, recipeId ?? "default", 3) });
  } catch (e) {
    return handleError(e);
  }
}
