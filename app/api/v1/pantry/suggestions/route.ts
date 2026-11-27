import { NextResponse } from "next/server";
import { errorResponse, handleError } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { cached } from "@/lib/cache";
import { filterBy, type RecipeSummary } from "@/lib/services/themealdb";

const DAY = 24 * 60 * 60;

// GET /api/v1/pantry/suggestions (Member, FR-21)
export async function GET() {
  const auth = await requireUser();
  if (!auth) {
    return errorResponse(401, "UNAUTHORIZED", "You must be signed in to get pantry suggestions");
  }
  if (auth instanceof Response) return auth;
  const { user, supabase } = auth;

  try {
    const { data: pantryItems, error } = await supabase
      .from("pantry_items")
      .select("name")
      .eq("user_id", user.id);

    if (error) return handleError(error);

    if (!pantryItems || pantryItems.length === 0) {
      return NextResponse.json({ recipes: [], pantryCount: 0 });
    }

    // Normalize and pick up to 6 unique ingredient names
    const cleanedNames: string[] = [];
    const seen = new Set<string>();

    for (const item of pantryItems) {
      const clean = item.name.trim().toLowerCase().replace(/[^a-z0-9 ]/g, "").trim();
      if (clean && !seen.has(clean)) {
        seen.add(clean);
        cleanedNames.push(clean);
        if (cleanedNames.length >= 6) break;
      }
    }

    type MatchedRecipe = {
      id: string;
      title: string;
      image: string | null;
      matches: string[];
    };

    const recipeMap = new Map<string, MatchedRecipe>();

    await Promise.all(
      cleanedNames.map(async (name) => {
        try {
          const list = await cached<RecipeSummary[]>(
            `recipes:i:${name}`,
            DAY,
            async () => filterBy("i", name)
          );

          for (const r of list) {
            const existing = recipeMap.get(r.id);
            if (existing) {
              if (!existing.matches.includes(name)) {
                existing.matches.push(name);
              }
            } else {
              recipeMap.set(r.id, {
                id: r.id,
                title: r.title,
                image: r.image,
                matches: [name],
              });
            }
          }
        } catch {
          // Individual ingredient lookup failure is non-fatal
        }
      })
    );

    const sorted = Array.from(recipeMap.values()).sort((a, b) => {
      if (b.matches.length !== a.matches.length) {
        return b.matches.length - a.matches.length;
      }
      return a.title.localeCompare(b.title);
    });

    return NextResponse.json({
      recipes: sorted.slice(0, 12),
      pantryCount: pantryItems.length,
    });
  } catch (e) {
    return handleError(e);
  }
}
