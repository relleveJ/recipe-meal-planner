import { fetchJson } from "@/lib/http";

// Open-Meteo: geocoding + forecast, then a simple mapping to recipe categories (FR-13).
export type Weather = {
  city: string;
  temperatureC: number;
  rainChancePercent: number;
  weatherCode: number;
};

export async function getWeather(city: string): Promise<Weather | null> {
  const geo = await fetchJson<{
    results?: { name: string; latitude: number; longitude: number }[];
  }>(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1`);
  const place = geo.results?.[0];
  if (!place) return null;

  const forecast = await fetchJson<{
    current: { temperature_2m: number; weather_code: number };
    daily: { precipitation_probability_max: number[] };
  }>(
    `https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}` +
      `&current=temperature_2m,weather_code&daily=precipitation_probability_max&timezone=auto&forecast_days=1`,
  );

  return {
    city: place.name,
    temperatureC: forecast.current.temperature_2m,
    rainChancePercent: forecast.daily.precipitation_probability_max?.[0] ?? 0,
    weatherCode: forecast.current.weather_code,
  };
}

// Returns TheMealDB category names that suit the weather.
export function suggestCategories(w: Weather): string[] {
  if (w.rainChancePercent >= 50 || w.temperatureC < 22) return ["Soup", "Pasta", "Beef"];
  if (w.temperatureC >= 30) return ["Seafood", "Vegetarian", "Starter"];
  return ["Chicken", "Side", "Dessert"];
}