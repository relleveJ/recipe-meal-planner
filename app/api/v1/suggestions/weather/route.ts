import { NextRequest, NextResponse } from "next/server";
import { errorResponse, handleError } from "@/lib/api";
import { cached } from "@/lib/cache";
import { filterBy } from "@/lib/services/themealdb";
import { getWeather, suggestCategories } from "@/lib/services/openmeteo";

// GET /api/v1/suggestions/weather?city=Manila   (member, FR-13)
// TODO: read the city from the signed-in member's profile instead of the query string.
export async function GET(req: NextRequest) {
  const city = req.nextUrl.searchParams.get("city")?.trim();
  if (!city) return errorResponse(400, "BAD_REQUEST", "Provide a city");

  try {
    const weather = await cached(`weather:${city.toLowerCase()}`, 60 * 60, () => getWeather(city));
    if (!weather) return errorResponse(404, "NOT_FOUND", "City not found");

    const categories = suggestCategories(weather);
    const recipes = await cached(`recipes:c:${categories[0].toLowerCase()}`, 24 * 60 * 60, () =>
      filterBy("c", categories[0]),
    );
    return NextResponse.json({ weather, categories, recipes: recipes.slice(0, 8) });
  } catch (e) {
    return handleError(e);
  }
}