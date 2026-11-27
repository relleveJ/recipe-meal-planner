import { NextResponse } from "next/server";
import { errorResponse, handleError } from "@/lib/api";
import { cached } from "@/lib/cache";
import { requireUser } from "@/lib/auth";
import { filterBy } from "@/lib/services/themealdb";
import { getWeather, suggestCategories } from "@/lib/services/openmeteo";

// GET /api/v1/suggestions/weather (Member, FR-13)
// Reads the member's saved city from profile
export async function GET() {
  const auth = await requireUser();
  if (!auth) {
    return errorResponse(401, "UNAUTHORIZED", "You must be signed in to view weather suggestions");
  }
  if (auth instanceof Response) return auth;
  const { user, supabase } = auth;

  try {
    const { data: profile } = await supabase
      .from("profiles")
      .select("city")
      .eq("id", user.id)
      .maybeSingle();

    const city = profile?.city?.trim();
    if (!city) {
      return errorResponse(400, "BAD_REQUEST", "Set your city in your Profile first.");
    }

    const weather = await cached(`weather:${city.toLowerCase()}`, 60 * 60, () =>
      getWeather(city)
    );

    if (!weather) {
      return errorResponse(404, "NOT_FOUND", "City not found");
    }

    const categories = suggestCategories(weather);
    const recipes = await cached(`recipes:c:${categories[0].toLowerCase()}`, 24 * 60 * 60, () =>
      filterBy("c", categories[0])
    );

    return NextResponse.json({ weather, categories, recipes: recipes.slice(0, 8) });
  } catch (e) {
    return handleError(e);
  }
}
