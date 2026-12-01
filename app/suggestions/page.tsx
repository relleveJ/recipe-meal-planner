"use client";

import { useEffect, useState, Suspense } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  CardFooter,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  CloudRain,
  Thermometer,
  GlassWater,
  ArrowRight,
  Loader2,
  Sparkles,
  UtensilsCrossed,
  Package,
  Eye,
  EyeOff,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import type { Weather } from "@/lib/services/openmeteo";
import type { RecipeSummary } from "@/lib/services/themealdb";
import type { DrinkSummary } from "@/lib/services/thecocktaildb";
import { DrinkDetailDialog, useDrinkDetail } from "@/components/drink-detail-dialog";
import { PaginationControls } from "@/components/pagination-controls";
import { WeatherScene } from "@/components/weather-scene";

const PANTRY_PER_PAGE = 6;
const DRINKS_COMPACT_LIMIT = 3;
const DRINKS_PER_PAGE = 6;

const DEFAULT_CATEGORIES = [
  "Chicken",
  "Pasta",
  "Seafood",
  "Beef",
  "Vegetarian",
  "Soup",
  "Dessert",
  "Side",
];

type PantrySuggestion = {
  id: string;
  title: string;
  image: string | null;
  matches: string[];
};

function SuggestionsContent() {
  const [weatherData, setWeatherData] = useState<{
    weather: Weather;
    categories: string[];
    recipes: RecipeSummary[];
  } | null>(null);
  const [weatherError, setWeatherError] = useState<string | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(true);

  const [drinks, setDrinks] = useState<DrinkSummary[]>([]);
  const [drinksLoading, setDrinksLoading] = useState(true);
  const [showDrinks, setShowDrinks] = useState(true);
  const [drinksExpanded, setDrinksExpanded] = useState(false);
  const [drinksPage, setDrinksPage] = useState(1);

  const [pantryData, setPantryData] = useState<{
    recipes: PantrySuggestion[];
    pantryCount: number;
  } | null>(null);
  const [pantryLoading, setPantryLoading] = useState(true);
  const [pantryPage, setPantryPage] = useState(1);
  const {
    viewingDrink,
    loading: drinkDetailLoading,
    openDrink,
    closeDrink,
  } = useDrinkDetail();

  useEffect(() => {
    // 1. Fetch weather suggestions (FR-12)
    async function loadWeather() {
      try {
        const res = await fetch("/api/v1/suggestions/weather");
        if (!res.ok) {
          const err = await res.json();
          setWeatherError(err.error?.message || "Weather suggestions unavailable");
          setWeatherData(null);
          return;
        }
        const data = await res.json();
        setWeatherData(data);
      } catch {
        setWeatherError("Weather suggestions unavailable");
        setWeatherData(null);
      } finally {
        setWeatherLoading(false);
      }
    }

    // 2. Fetch drink suggestions
    async function loadDrinks() {
      try {
        const res = await fetch("/api/v1/suggestions/drinks");
        if (res.ok) {
          const data = await res.json();
          setDrinks(data.drinks ?? []);
        } else {
          setDrinks([]);
        }
      } catch {
        setDrinks([]);
      } finally {
        setDrinksLoading(false);
      }
    }

    // 3. Fetch pantry suggestions (FR-21)
    async function loadPantry() {
      try {
        const res = await fetch("/api/v1/pantry/suggestions");
        if (res.ok) {
          const data = await res.json();
          setPantryData(data);
        } else {
          setPantryData(null);
        }
      } catch {
        setPantryData(null);
      } finally {
        setPantryLoading(false);
      }
    }

    loadWeather();
    loadDrinks();
    loadPantry();
  }, []);

  return (
    <main className="mx-auto max-w-5xl space-y-8 p-4 py-8 sm:p-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
          <Sparkles className="size-7 text-amber-500" />
          <span>Smart Suggestions</span>
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Personalized meal recommendations based on current weather in your city and non-alcoholic drink pairings.
        </p>
      </div>

      {/* Weather Section (FR-13) */}
      {weatherLoading ? (
        <Card className="p-8 text-center">
          <div className="flex items-center justify-center gap-2 text-muted-foreground">
            <Loader2 className="size-5 animate-spin" />
            <span>Loading weather forecast & meal ideas...</span>
          </div>
        </Card>
      ) : weatherData ? (
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <WeatherScene
                  size="md"
                  temperatureC={weatherData.weather.temperatureC}
                  rainChancePercent={weatherData.weather.rainChancePercent}
                />
                <div>
                  <CardTitle className="text-xl">Weather in {weatherData.weather.city}</CardTitle>
                  <CardDescription className="mt-0.5">
                    Suggested categories for today:{" "}
                    <strong className="text-foreground">{weatherData.categories.join(", ")}</strong>
                  </CardDescription>
                </div>
              </div>
              <div className="flex items-center gap-2.5 text-xs rounded-lg border bg-muted/30 px-3 py-2">
                <span className="flex items-center gap-1 font-semibold text-foreground">
                  <Thermometer className="size-3.5 text-red-500" />
                  {weatherData.weather.temperatureC}°C
                </span>
                <span className="text-border">|</span>
                <span className="flex items-center gap-1 text-muted-foreground">
                  <CloudRain className="size-3.5 text-blue-500" />
                  {weatherData.weather.rainChancePercent}% Rain
                </span>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <h3 className="text-sm font-semibold">Recommended Meals</h3>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              {weatherData.recipes.map((item) => (
                <Card key={item.id} className="overflow-hidden flex flex-col group transition-all duration-300 hover:-translate-y-1 hover:shadow-md hover:border-primary/30">
                  {item.image ? (
                    <div className="relative aspect-video w-full overflow-hidden bg-muted">
                      <Image
                        src={item.image}
                        alt={item.title}
                        fill
                        sizes="(max-width: 640px) 50vw, 25vw"
                        className="object-cover group-hover:scale-105 transition-transform duration-500 ease-out"
                        unoptimized
                      />
                    </div>
                  ) : (
                    <div className="flex aspect-video w-full items-center justify-center bg-muted text-muted-foreground">
                      <UtensilsCrossed className="size-6" />
                    </div>
                  )}
                  <CardHeader className="p-3 flex-1 pb-2">
                    <CardTitle className="line-clamp-2 text-xs font-semibold">
                      {item.title}
                    </CardTitle>
                  </CardHeader>
                  <CardFooter className="p-3 pt-0">
                    <Link href={`/recipes/${item.id}`} className="w-full">
                      <Button variant="outline" size="xs" className="w-full text-[11px]">
                        View Recipe
                      </Button>
                    </Link>
                  </CardFooter>
                </Card>
              ))}
            </div>
          </CardContent>
          <CardFooter className="border-t pt-3 flex justify-between text-xs text-muted-foreground">
            <span>Powered by Open-Meteo & TheMealDB</span>
            <Link href="/profile" className="text-primary hover:underline">
              Change city in Profile &rarr;
            </Link>
          </CardFooter>
        </Card>
      ) : (
        /* Fallback category links when weather fails or city is not set */
        <Card className="border-dashed">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <UtensilsCrossed className="size-5 text-primary" />
              <span>Explore by Category</span>
            </CardTitle>
            <CardDescription>
              {weatherError === "Set your city in your Profile first." ? (
                <span>
                  You haven&apos;t set a city yet.{" "}
                  <Link href="/profile" className="text-primary font-medium underline underline-offset-2">
                    Set your city in your Profile
                  </Link>{" "}
                  to receive weather-based meal recommendations.
                </span>
              ) : (
                <span>Weather data is temporarily unavailable. Browse popular categories below:</span>
              )}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {DEFAULT_CATEGORIES.map((cat) => (
                <Link key={cat} href={`/recipes?category=${encodeURIComponent(cat)}`}>
                  <Button variant="outline" size="sm" className="gap-1.5">
                    <span>{cat}</span>
                    <ArrowRight className="size-3 text-muted-foreground" />
                  </Button>
                </Link>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Pantry Recipe Suggestions (FR-21) */}
      {!pantryLoading && pantryData && (
        <Card id="pantry">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle className="text-xl flex items-center gap-2">
                  <Package className="size-5 text-emerald-600" />
                  <span>From Your Pantry</span>
                </CardTitle>
                <CardDescription className="mt-1">
                  Recipes you can make using ingredients found in your pantry.
                </CardDescription>
              </div>
              <Link href="/pantry">
                <Button variant="outline" size="sm" className="gap-1.5 text-xs">
                  <span>Manage Pantry ({pantryData.pantryCount})</span>
                  <ArrowRight className="size-3" />
                </Button>
              </Link>
            </div>
          </CardHeader>
          <CardContent>
            {pantryData.pantryCount === 0 ? (
              <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground space-y-2">
                <p>Your pantry is empty.</p>
                <p className="text-xs">
                  Add items like chicken, pasta, onions, or rice to your pantry to get matched recipe suggestions!
                </p>
                <Link href="/pantry" className="inline-block pt-2">
                  <Button size="sm">Go to Pantry</Button>
                </Link>
              </div>
            ) : pantryData.recipes.length === 0 ? (
              <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground space-y-1">
                <p>No recipe matches found for your current pantry items.</p>
                <p className="text-xs">
                  Try adding common staple ingredients like eggs, beef, chicken, or potatoes.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {pantryData.recipes.length > PANTRY_PER_PAGE && (
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>Showing matched pantry recipes</span>
                    <Badge variant="outline" className="text-[11px] font-medium">
                      Page {pantryPage} of {Math.ceil(pantryData.recipes.length / PANTRY_PER_PAGE)}
                    </Badge>
                  </div>
                )}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3">
                  {pantryData.recipes
                    .slice((pantryPage - 1) * PANTRY_PER_PAGE, pantryPage * PANTRY_PER_PAGE)
                    .map((recipe) => (
                      <Link
                        key={recipe.id}
                        href={`/recipes/${recipe.id}`}
                        className="group flex flex-col overflow-hidden rounded-lg border bg-card shadow-2xs transition-all duration-300 hover:-translate-y-1 hover:shadow-md hover:border-primary/50"
                      >
                        {recipe.image && (
                          <div className="relative aspect-video w-full overflow-hidden bg-muted">
                            <Image
                              src={recipe.image}
                              alt={recipe.title}
                              fill
                              sizes="(max-width: 768px) 100vw, 33vw"
                              className="object-cover group-hover:scale-105 transition-transform duration-500 ease-out"
                              unoptimized
                            />
                          </div>
                        )}
                        <div className="p-3 flex-1 flex flex-col justify-between gap-2">
                          <p className="font-semibold text-sm line-clamp-1 group-hover:text-primary transition-colors">
                            {recipe.title}
                          </p>
                          <div className="flex flex-wrap gap-1">
                            {recipe.matches.map((m) => (
                              <Badge key={m} variant="secondary" className="text-[10px] capitalize">
                                Uses {m}
                              </Badge>
                            ))}
                          </div>
                        </div>
                      </Link>
                    ))}
                </div>
                <PaginationControls
                  currentPage={pantryPage}
                  totalItems={pantryData.recipes.length}
                  pageSize={PANTRY_PER_PAGE}
                  itemLabel="pantry recipes"
                  onPageChange={setPantryPage}
                />
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Drink Suggestions Card (FR-14) - user can limit, paginate, or hide */}
      {!drinksLoading && drinks.length > 0 && (
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <CardTitle className="text-lg flex items-center gap-2">
                  <GlassWater className="size-5 text-blue-500" />
                  <span>Refreshing Non-Alcoholic Drinks</span>
                  {showDrinks && drinksExpanded && drinks.length > DRINKS_PER_PAGE && (
                    <Badge variant="outline" className="text-[11px] font-normal ml-1">
                      Page {drinksPage} of {Math.ceil(drinks.length / DRINKS_PER_PAGE)}
                    </Badge>
                  )}
                </CardTitle>
                <CardDescription className="mt-1">
                  {showDrinks
                    ? "Pair your meals with mocktails and beverages from TheCocktailDB."
                    : "Drink suggestions are hidden. Click Show Drinks to browse pairings."}
                </CardDescription>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {showDrinks && drinks.length > DRINKS_COMPACT_LIMIT && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setDrinksExpanded((prev) => !prev);
                      setDrinksPage(1);
                    }}
                    className="gap-1.5 text-xs"
                  >
                    {drinksExpanded ? (
                      <>
                        <ChevronUp className="size-3.5" />
                        <span>Show Fewer ({DRINKS_COMPACT_LIMIT})</span>
                      </>
                    ) : (
                      <>
                        <ChevronDown className="size-3.5" />
                        <span>See More ({drinks.length})</span>
                      </>
                    )}
                  </Button>
                )}
                <Button
                  type="button"
                  variant={showDrinks ? "ghost" : "outline"}
                  size="sm"
                  onClick={() => setShowDrinks((prev) => !prev)}
                  className="gap-1.5 text-xs"
                >
                  {showDrinks ? (
                    <>
                      <EyeOff className="size-3.5" />
                      <span>Hide</span>
                    </>
                  ) : (
                    <>
                      <Eye className="size-3.5" />
                      <span>Show Drinks</span>
                    </>
                  )}
                </Button>
              </div>
            </div>
          </CardHeader>
          {showDrinks && (
            <>
              <CardContent>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  {(drinksExpanded
                    ? drinks.slice((drinksPage - 1) * DRINKS_PER_PAGE, drinksPage * DRINKS_PER_PAGE)
                    : drinks.slice(0, DRINKS_COMPACT_LIMIT)
                  ).map((drink) => (
                    <button
                      key={drink.id}
                      type="button"
                      onClick={() => openDrink(drink)}
                      className="group flex items-center gap-3 rounded-lg border bg-card p-3 text-left shadow-2xs cursor-pointer transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md hover:border-primary/40 hover:bg-muted/30"
                    >
                      {drink.image && (
                        <div className="relative size-14 shrink-0 overflow-hidden rounded-md bg-muted">
                          <Image
                            src={drink.image}
                            alt={drink.name}
                            fill
                            sizes="56px"
                            className="object-cover transition-transform duration-300 group-hover:scale-105"
                            unoptimized
                          />
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold transition-colors group-hover:text-primary">
                          {drink.name}
                        </p>
                        <div className="mt-1 flex items-center justify-between gap-2">
                          <Badge variant="secondary" className="text-[10px] font-normal">
                            Non-Alcoholic
                          </Badge>
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-primary">
                            <span>View Prep</span>
                            <ArrowRight className="size-3 transition-transform duration-200 group-hover:translate-x-0.5" />
                          </span>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
                {drinksExpanded && (
                  <PaginationControls
                    currentPage={drinksPage}
                    totalItems={drinks.length}
                    pageSize={DRINKS_PER_PAGE}
                    itemLabel="drinks"
                    onPageChange={setDrinksPage}
                  />
                )}
              </CardContent>
              <CardFooter className="border-t pt-3 flex items-center justify-between text-xs text-muted-foreground">
                <span>Beverage data from TheCocktailDB</span>
                {!drinksExpanded && drinks.length > DRINKS_COMPACT_LIMIT && (
                  <span>
                    Showing {DRINKS_COMPACT_LIMIT} of {drinks.length} drinks
                  </span>
                )}
              </CardFooter>
            </>
          )}
        </Card>
      )}

      <DrinkDetailDialog
        drink={viewingDrink}
        loading={drinkDetailLoading}
        onClose={closeDrink}
      />
    </main>
  );
}

export default function SuggestionsPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto flex min-h-[60vh] max-w-5xl items-center justify-center p-6">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Loader2 className="size-6 animate-spin" />
            <span>Loading suggestions...</span>
          </div>
        </main>
      }
    >
      <SuggestionsContent />
    </Suspense>
  );
}
