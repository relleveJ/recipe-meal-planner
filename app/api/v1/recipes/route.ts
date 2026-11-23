import { NextRequest, NextResponse } from "next/server";
import { errorResponse, handleError } from "@/lib/api";
import { cached } from "@/lib/cache";
import { filterBy, searchByName } from "@/lib/services/themealdb";

const DAY = 24 * 60 * 60;

// GET /api/v1/recipes?q=&category=&area=&ingredient=   (public, FR-05)
export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  const q = p.get("q")?.trim();
  const category = p.get("category")?.trim();
  const area = p.get("area")?.trim();
  const ingredient = p.get("ingredient")?.trim();

  try {
    if (q) {
      const data = await cached(`recipes:q:${q.toLowerCase()}`, DAY, () => searchByName(q));
      return NextResponse.json({ recipes: data });
    }
    if (category) {
      const data = await cached(`recipes:c:${category.toLowerCase()}`, DAY, () =>
        filterBy("c", category),
      );
      return NextResponse.json({ recipes: data });
    }
    if (area) {
      const data = await cached(`recipes:a:${area.toLowerCase()}`, DAY, () => filterBy("a", area));
      return NextResponse.json({ recipes: data });
    }
    if (ingredient) {
      const data = await cached(`recipes:i:${ingredient.toLowerCase()}`, DAY, () =>
        filterBy("i", ingredient),
      );
      return NextResponse.json({ recipes: data });
    }
    return errorResponse(400, "BAD_REQUEST", "Provide q, category, area or ingredient");
  } catch (e) {
    return handleError(e);
  }
}