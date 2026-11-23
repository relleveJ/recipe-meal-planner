"use client";

import { useEffect, useState, Suspense } from "react";
import Link from "next/link";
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
  CalendarDays,
  Flame,
  Utensils,
  ArrowRight,
  Plus,
  Loader2,
  Calendar,
  Sparkles,
  CloudSun,
  Thermometer,
  CloudRain,
} from "lucide-react";
import { mondayOf } from "@/lib/dates";
import type { DayCalorieStatus } from "@/lib/planner-constants";

type MealItem = {
  id: string;
  plan_date: string;
  slot: "breakfast" | "lunch" | "dinner" | "snack";
  recipe_id: string;
  recipe_title: string;
  servings: number;
};

type NutritionSummary = {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  status: DayCalorieStatus;
};

const SLOTS = [
  { value: "breakfast", label: "Breakfast" },
  { value: "lunch", label: "Lunch" },
  { value: "dinner", label: "Dinner" },
  { value: "snack", label: "Snack" },
] as const;

function getTodayString(): string {
  if (typeof window === "undefined") return "2026-11-23";
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function getFormattedDate(): string {
  if (typeof window === "undefined") return "Today";
  return new Date().toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

function DashboardContent() {
  const [todayStr] = useState<string>(getTodayString);
  const [dateFormatted] = useState<string>(getFormattedDate);

  const [meals, setMeals] = useState<MealItem[]>([]);
  const [nutrition, setNutrition] = useState<NutritionSummary | null>(null);
  const [goal, setGoal] = useState<number | null>(null);
  const [weatherInfo, setWeatherInfo] = useState<{
    city: string;
    temperatureC: number;
    rainChancePercent: number;
    category: string;
  } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    async function loadTodayData() {
      setLoading(true);
      try {
        const monday = mondayOf(todayStr);
        const [planRes, nutRes, weatherRes] = await Promise.all([
          fetch(`/api/v1/meal-plans?week=${monday}`),
          fetch(`/api/v1/meal-plans/nutrition?week=${monday}`),
          fetch("/api/v1/suggestions/weather").catch(() => null),
        ]);

        if (!active) return;

        if (planRes.ok) {
          const planData = await planRes.json();
          const allItems: MealItem[] = planData.items ?? [];
          setMeals(allItems.filter((item) => item.plan_date === todayStr));
        }

        if (nutRes.ok) {
          const nutData = await nutRes.json();
          setGoal(nutData.goal ?? null);
          const todayNut = nutData.days?.find((d: { date: string }) => d.date === todayStr);
          if (todayNut) {
            setNutrition({
              calories: todayNut.calories,
              protein: todayNut.protein,
              carbs: todayNut.carbs,
              fat: todayNut.fat,
              status: todayNut.status,
            });
          }
        }

        if (weatherRes && weatherRes.ok) {
          const wData = await weatherRes.json();
          if (wData.weather) {
            setWeatherInfo({
              city: wData.weather.city,
              temperatureC: wData.weather.temperatureC,
              rainChancePercent: wData.weather.rainChancePercent,
              category: wData.categories?.[0] ?? "Seasonal",
            });
          }
        }
      } catch {
        // Handled gracefully
      } finally {
        if (active) setLoading(false);
      }
    }

    loadTodayData();

    return () => {
      active = false;
    };
  }, [todayStr]);

  function renderStatusBadge(status: DayCalorieStatus) {
    switch (status) {
      case "under":
        return (
          <Badge variant="outline" className="border-blue-500/50 bg-blue-500/10 text-blue-600 dark:text-blue-400 font-medium">
            Under goal
          </Badge>
        );
      case "near":
        return (
          <Badge variant="outline" className="border-green-500/50 bg-green-500/10 text-green-600 dark:text-green-400 font-medium">
            Near goal
          </Badge>
        );
      case "over":
        return (
          <Badge variant="outline" className="border-red-500/50 bg-red-500/10 text-red-600 dark:text-red-400 font-medium">
            Over goal
          </Badge>
        );
      case "no_goal":
      default:
        return (
          <Badge variant="outline" className="border-muted-foreground/30 text-muted-foreground font-normal">
            No goal set
          </Badge>
        );
    }
  }

  return (
    <main className="mx-auto max-w-5xl space-y-8 p-4 py-8 sm:p-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Today&apos;s Dashboard</h1>
          <p className="text-sm text-muted-foreground mt-0.5">{dateFormatted || "Today's Overview"}</p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/planner">
            <Button variant="outline" size="sm" className="gap-1.5">
              <Calendar className="size-4" />
              <span>Full Weekly Plan</span>
            </Button>
          </Link>
          <Link href="/recipes">
            <Button size="sm" className="gap-1.5">
              <Plus className="size-4" />
              <span>Find Recipes</span>
            </Button>
          </Link>
        </div>
      </div>

      {loading ? (
        <div className="flex min-h-[40vh] items-center justify-center p-8">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Loader2 className="size-6 animate-spin" />
            <span>Loading dashboard...</span>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          <div className="space-y-6 md:col-span-1">
            {/* Calorie & Nutrition Summary Card */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center justify-between">
                  <span className="flex items-center gap-2">
                    <Flame className="size-5 text-orange-500" />
                    <span>Today&apos;s Calories</span>
                  </span>
                  {nutrition && renderStatusBadge(nutrition.status)}
                </CardTitle>
                <CardDescription>Daily intake progress against goal</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="rounded-xl border bg-muted/30 p-4 text-center">
                  <p className="text-xs text-muted-foreground font-medium">TOTAL CONSUMED</p>
                  <p className="text-3xl font-extrabold tracking-tight mt-1">
                    {nutrition?.calories ?? 0}{" "}
                    <span className="text-sm font-normal text-muted-foreground">kcal</span>
                  </p>
                  {goal ? (
                    <p className="text-xs text-muted-foreground mt-1">
                      Goal: <strong className="text-foreground">{goal} kcal</strong>
                    </p>
                  ) : (
                    <div className="mt-3 pt-3 border-t text-xs">
                      <p className="text-muted-foreground">No calorie goal configured.</p>
                      <Link
                        href="/profile"
                        className="text-primary font-medium underline underline-offset-2 hover:text-primary/80 mt-1 inline-block"
                      >
                        Set daily calorie goal in Profile
                      </Link>
                    </div>
                  )}
                </div>

                {/* Macros Breakdown */}
                <div className="grid grid-cols-3 gap-2 text-center text-xs">
                  <div className="rounded-lg border bg-card p-2">
                    <span className="text-muted-foreground">Protein</span>
                    <p className="font-bold text-sm mt-0.5">{nutrition?.protein ?? 0}g</p>
                  </div>
                  <div className="rounded-lg border bg-card p-2">
                    <span className="text-muted-foreground">Carbs</span>
                    <p className="font-bold text-sm mt-0.5">{nutrition?.carbs ?? 0}g</p>
                  </div>
                  <div className="rounded-lg border bg-card p-2">
                    <span className="text-muted-foreground">Fat</span>
                    <p className="font-bold text-sm mt-0.5">{nutrition?.fat ?? 0}g</p>
                  </div>
                </div>
              </CardContent>
              <CardFooter className="border-t pt-4">
                <Link href="/profile" className="text-xs text-muted-foreground hover:underline">
                  Adjust daily calorie target &rarr;
                </Link>
              </CardFooter>
            </Card>

            {/* Weather & Suggestions Card */}
            {weatherInfo && (
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base flex items-center justify-between">
                    <span className="flex items-center gap-2">
                      <CloudSun className="size-4 text-amber-500" />
                      <span>Weather & Food</span>
                    </span>
                    <Badge variant="secondary" className="text-xs font-normal">
                      {weatherInfo.city}
                    </Badge>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 text-sm">
                  <div className="flex items-center justify-between text-muted-foreground text-xs">
                    <span className="flex items-center gap-1">
                      <Thermometer className="size-3.5 text-red-500" />
                      {weatherInfo.temperatureC}°C
                    </span>
                    <span className="flex items-center gap-1">
                      <CloudRain className="size-3.5 text-blue-500" />
                      {weatherInfo.rainChancePercent}% rain
                    </span>
                  </div>
                  <p className="text-xs">
                    Suggested today: <strong className="text-foreground">{weatherInfo.category}</strong> recipes
                  </p>
                </CardContent>
                <CardFooter className="pt-0">
                  <Link
                    href="/suggestions"
                    className="text-xs text-primary hover:underline flex items-center gap-1 w-full justify-end"
                  >
                    <span>View suggestions</span>
                    <ArrowRight className="size-3" />
                  </Link>
                </CardFooter>
              </Card>
            )}
          </div>

          {/* Today's Meals Card */}
          <Card className="md:col-span-2">
            <CardHeader>
              <CardTitle className="text-lg flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <Utensils className="size-5 text-primary" />
                  <span>Scheduled Meals</span>
                </span>
                <span className="text-xs font-normal text-muted-foreground">
                  {meals.length} {meals.length === 1 ? "meal" : "meals"} planned today
                </span>
              </CardTitle>
              <CardDescription>Meals scheduled for breakfast, lunch, dinner, and snack</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {meals.length === 0 ? (
                <div className="rounded-xl border border-dashed p-8 text-center space-y-3">
                  <CalendarDays className="size-8 mx-auto text-muted-foreground" />
                  <div>
                    <h3 className="font-semibold text-sm">No meals scheduled for today</h3>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Add a meal to your planner or explore new recipe suggestions.
                    </p>
                  </div>
                  <Link href="/planner">
                    <Button size="sm" variant="outline" className="gap-1.5">
                      <Plus className="size-3.5" />
                      <span>Add to Planner</span>
                    </Button>
                  </Link>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {SLOTS.map(({ value: slotKey, label: slotLabel }) => {
                    const slotMeals = meals.filter((m) => m.slot === slotKey);

                    return (
                      <div
                        key={slotKey}
                        className="rounded-lg border bg-card p-3 space-y-2 flex flex-col justify-between"
                      >
                        <div className="flex items-center justify-between border-b pb-1.5">
                          <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                            {slotLabel}
                          </span>
                          <span className="text-[10px] text-muted-foreground">
                            {slotMeals.length} planned
                          </span>
                        </div>

                        {slotMeals.length === 0 ? (
                          <p className="text-xs text-muted-foreground/60 italic py-1">Nothing scheduled</p>
                        ) : (
                          <div className="space-y-1.5">
                            {slotMeals.map((meal) => (
                              <div
                                key={meal.id}
                                className="flex items-center justify-between text-xs rounded bg-muted/40 p-1.5"
                              >
                                <Link
                                  href={`/recipes/${meal.recipe_id}`}
                                  className="font-medium hover:underline truncate max-w-[180px]"
                                >
                                  {meal.recipe_title}
                                </Link>
                                <span className="text-[10px] text-muted-foreground shrink-0 ml-1">
                                  {meal.servings}x
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
            <CardFooter className="border-t pt-4 flex justify-between items-center text-xs">
              <Link href="/grocery" className="text-primary hover:underline flex items-center gap-1">
                <span>View weekly grocery list</span>
                <ArrowRight className="size-3" />
              </Link>
              <Link href="/suggestions" className="text-muted-foreground hover:underline flex items-center gap-1">
                <Sparkles className="size-3 text-amber-500" />
                <span>Weather suggestions</span>
              </Link>
            </CardFooter>
          </Card>
        </div>
      )}
    </main>
  );
}

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto flex min-h-[60vh] max-w-5xl items-center justify-center p-6">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Loader2 className="size-6 animate-spin" />
            <span>Loading dashboard...</span>
          </div>
        </main>
      }
    >
      <DashboardContent />
    </Suspense>
  );
}
