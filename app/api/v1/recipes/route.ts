import { NextRequest, NextResponse } from "next/server";
import { errorResponse, handleError } from "@/lib/api";
import { cached } from "@/lib/cache";
import { filterBy, searchByName } from "@/lib/services/themealdb";
import { requireUser } from "@/lib/auth";
import { getRecipe } from "@/lib/recipes";
import { matchesDiet } from "@/lib/diet";
import type { Recipe, RecipeSummary } from "@/lib/services/themealdb";

const DAY = 24 * 60 * 60;

// GET /api/v1/recipes?q=&category=&area=&ingredient=&diet= (FR-07, FR-11)
export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  const q = p.get("q")?.trim();
  const category = p.get("category")?.trim();
  const area = p.get("area")?.trim();
  const ingredient = p.get("ingredient")?.trim();
  const dietParam = p.get("diet")?.trim();

  try {
    // 1. Resolve dietary preference if requested (FR-11)
    let userDiet: string | null = null;
    if (dietParam === "profile") {
      const auth = await requireUser();
      if (!auth) {
        return errorResponse(401, "UNAUTHORIZED", "You must be signed in to filter recipes by your profile diet");
      }
      if (!auth.is_active || (auth as unknown) instanceof Response) {
        return errorResponse(403, "FORBIDDEN", "Your account is deactivated.");
      }
      const { user, supabase } = auth;
      const { data: profile } = await supabase
        .from("profiles")
        .select("dietary_preference")
        .eq("id", user.id)
        .maybeSingle();

      userDiet = profile?.dietary_preference ?? "none";
    }

    // 2. Fetch results from TheMealDB (defaults to popular 'chicken' dishes if no query given)
    const effectiveQ = q || (!category && !area && !ingredient ? "chicken" : null);

    if (effectiveQ) {
      const rawRecipes = await cached(`recipes:q:${effectiveQ.toLowerCase()}`, DAY, () => searchByName(effectiveQ));
      let all: (Recipe | RecipeSummary)[] = rawRecipes ?? [];

      // If keyword search returned nothing, fall back to area, category, or ingredient check
      if (all.length === 0 && effectiveQ.toLowerCase() !== "chicken") {
        const byArea = await cached(`recipes:a:${effectiveQ.toLowerCase()}`, DAY, () => filterBy("a", effectiveQ));
        if (byArea && byArea.length > 0) {
          all = byArea;
        } else {
          const byCategory = await cached(`recipes:c:${effectiveQ.toLowerCase()}`, DAY, () => filterBy("c", effectiveQ));
          if (byCategory && byCategory.length > 0) {
            all = byCategory;
          } else {
            const byIng = await cached(`recipes:i:${effectiveQ.toLowerCase()}`, DAY, () => filterBy("i", effectiveQ));
            if (byIng && byIng.length > 0) {
              all = byIng;
            }
          }
        }
      }

      if (userDiet && userDiet !== "none") {
        // If items are full Recipes with ingredients
        if (all.length > 0 && "ingredients" in all[0]) {
          const filtered = (all as Recipe[]).filter((r) => matchesDiet(r, userDiet));
          return NextResponse.json({
            recipes: filtered,
            checked: all.length,
            diet: userDiet,
          });
        }

        // If items are RecipeSummary from filterBy
        const slice = all.slice(0, 20);
        const filtered: RecipeSummary[] = [];
        for (let i = 0; i < slice.length; i += 5) {
          const chunk = slice.slice(i, i + 5);
          const detailedChunk = await Promise.all(chunk.map((item) => getRecipe(item.id)));
          for (const full of detailedChunk) {
            if (full && matchesDiet(full, userDiet)) {
              filtered.push({
                id: full.id,
                title: full.title,
                image: full.image,
              });
            }
          }
        }
        return NextResponse.json({
          recipes: filtered,
          checked: slice.length,
          total: all.length,
          diet: userDiet,
        });
      }

      return NextResponse.json({ recipes: all });
    }

    let summaries: RecipeSummary[] | null = null;
    if (category) {
      summaries = await cached(`recipes:c:${category.toLowerCase()}`, DAY, () => filterBy("c", category));
      // Fallback: in case user passed a cuisine/area name like "Filipino" in the category field
      if (!summaries || summaries.length === 0) {
        summaries = await cached(`recipes:a:${category.toLowerCase()}`, DAY, () => filterBy("a", category));
      }
    } else if (area) {
      summaries = await cached(`recipes:a:${area.toLowerCase()}`, DAY, () => filterBy("a", area));
      if (!summaries || summaries.length === 0) {
        summaries = await cached(`recipes:c:${area.toLowerCase()}`, DAY, () => filterBy("c", area));
      }
    } else if (ingredient) {
      summaries = await cached(`recipes:i:${ingredient.toLowerCase()}`, DAY, () => filterBy("i", ingredient));
    }

    if (!summaries) {
      return errorResponse(400, "BAD_REQUEST", "Provide q, category, area or ingredient");
    }

    // If diet filter is active on summary results, load at most first 20 recipes in batches of 5
    if (userDiet && userDiet !== "none") {
      const slice = summaries.slice(0, 20);
      const filtered: RecipeSummary[] = [];

      for (let i = 0; i < slice.length; i += 5) {
        const chunk = slice.slice(i, i + 5);
        const detailedChunk = await Promise.all(chunk.map((item) => getRecipe(item.id)));
        for (const full of detailedChunk) {
          if (full && matchesDiet(full, userDiet)) {
            filtered.push({
              id: full.id,
              title: full.title,
              image: full.image,
            });
          }
        }
      }

      return NextResponse.json({
        recipes: filtered,
        checked: slice.length,
        total: summaries.length,
        diet: userDiet,
      });
    }

    return NextResponse.json({ recipes: summaries });
  } catch (e) {
    return handleError(e);
  }
}
