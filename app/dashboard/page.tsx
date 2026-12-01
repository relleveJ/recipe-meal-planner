"use client";

import { useEffect, useState, useSyncExternalStore, Suspense } from "react";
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
  Thermometer,
  CloudRain,
  PieChart,
  Package,
  Heart,
  ChefHat,
  TrendingUp,
  AlertTriangle,
  CheckCircle2,
  Sunrise,
  Sun,
  Moon,
  Coffee,
} from "lucide-react";
import { mondayOf } from "@/lib/dates";
import type { DayCalorieStatus } from "@/lib/planner-constants";
import { WeatherScene, getWeatherCondition } from "@/components/weather-scene";

type MealItem = {
  id: string;
  plan_date: string;
  slot: "breakfast" | "lunch" | "dinner" | "snack";
  recipe_id: string;
  recipe_title: string;
  servings: number;
  image?: string | null;
  description?: string | null;
};

type NutritionSummary = {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  status: DayCalorieStatus;
};

const SLOTS = [
  { value: "breakfast", label: "Breakfast", icon: Sunrise, color: "text-amber-500" },
  { value: "lunch", label: "Lunch", icon: Sun, color: "text-orange-500" },
  { value: "dinner", label: "Dinner", icon: Moon, color: "text-indigo-500" },
  { value: "snack", label: "Snack", icon: Coffee, color: "text-pink-500" },
] as const;

const emptySubscribe = () => () => {};

function getTodayString(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function getFormattedDate(): string {
  return new Date().toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

function DashboardContent() {
  const isClient = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
  const todayStr = isClient ? getTodayString() : "2026-11-23";
  const dateFormatted = isClient ? getFormattedDate() : "Today";

  const [todayMeals, setTodayMeals] = useState<MealItem[]>([]);
  const [weekMeals, setWeekMeals] = useState<MealItem[]>([]);
  const [nutrition, setNutrition] = useState<NutritionSummary | null>(null);
  const [goal, setGoal] = useState<number | null>(null);
  const [pantryCount, setPantryCount] = useState<number>(0);
  const [groceryCount, setGroceryCount] = useState<number>(0);
  const [favoritesCount, setFavoritesCount] = useState<number>(0);
  const [myRecipesCount, setMyRecipesCount] = useState<number>(0);
  const [completedRecipeIds, setCompletedRecipeIds] = useState<string[]>([]);
  const [readyToCookRecipes, setReadyToCookRecipes] = useState<
    Array<{
      recipeId: string;
      title: string;
      image: string | null;
      servings: number;
      planDate?: string;
      slot?: string;
    }>
  >([]);

  // Incomplete Nutrition Tracking (USDA warnings)
  const [incompleteRecipes, setIncompleteRecipes] = useState<string[]>([]);
  const [incompleteDetails, setIncompleteDetails] = useState<Array<{ recipeTitle: string; missing: string[] }>>([]);
  const [isTodayIncomplete, setIsTodayIncomplete] = useState<boolean>(false);
  const [todayMissing, setTodayMissing] = useState<string[]>([]);

  const [weatherInfo, setWeatherInfo] = useState<{
    city: string;
    temperatureC: number;
    rainChancePercent: number;
    category: string;
  } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isClient) return;
    let active = true;

    async function loadDashboardData() {
      setLoading(true);
      try {
        const monday = mondayOf(todayStr);
        const [
          planRes,
          nutRes,
          weatherRes,
          pantryRes,
          groceryRes,
          favRes,
          myRecRes,
        ] = await Promise.all([
          fetch(`/api/v1/meal-plans?week=${monday}`).catch(() => null),
          fetch(`/api/v1/meal-plans/nutrition?week=${monday}`).catch(() => null),
          fetch("/api/v1/suggestions/weather").catch(() => null),
          fetch("/api/v1/pantry").catch(() => null),
          fetch(`/api/v1/grocery-list?week=${monday}`).catch(() => null),
          fetch("/api/v1/favorites").catch(() => null),
          fetch("/api/v1/my-recipes").catch(() => null),
        ]);

        if (!active) return;

        if (planRes && planRes.ok) {
          const planData = await planRes.json();
          const allItems: MealItem[] = planData.items ?? [];
          setWeekMeals(allItems);
          setTodayMeals(allItems.filter((item) => item.plan_date === todayStr));
        }

        if (nutRes && nutRes.ok) {
          const nutData = await nutRes.json();
          setGoal(nutData.goal ?? null);
          setIncompleteRecipes(nutData.incomplete ?? []);
          setIncompleteDetails(nutData.incompleteDetails ?? []);

          const todayNut = nutData.days?.find((d: { date: string }) => d.date === todayStr);
          if (todayNut) {
            setNutrition({
              calories: todayNut.calories,
              protein: todayNut.protein,
              carbs: todayNut.carbs,
              fat: todayNut.fat,
              status: todayNut.status,
            });
            setIsTodayIncomplete(Boolean(todayNut.isIncomplete));
            setTodayMissing(todayNut.missingIngredients ?? []);
          }
        }


        if (pantryRes && pantryRes.ok) {
          const pData = await pantryRes.json();
          setPantryCount(pData.items?.length ?? 0);
        }

        if (groceryRes && groceryRes.ok) {
          const gData = await groceryRes.json();
          setGroceryCount(gData.items?.length ?? 0);
          setCompletedRecipeIds(gData.completedRecipeIds ?? []);
          const completed = (gData.recipes ?? []).filter((r: { isCompleted: boolean }) => r.isCompleted);
          setReadyToCookRecipes(completed);
        }

        if (favRes && favRes.ok) {
          const fData = await favRes.json();
          setFavoritesCount(fData.favorites?.length ?? 0);
        }

        if (myRecRes && myRecRes.ok) {
          const mData = await myRecRes.json();
          setMyRecipesCount(mData.recipes?.length ?? 0);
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

    loadDashboardData();

    return () => {
      active = false;
    };
  }, [isClient, todayStr]);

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
          <Badge variant="outline" className="border-emerald-500/50 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-medium">
            Near goal
          </Badge>
        );
      case "over":
        return (
          <Badge variant="outline" className="border-rose-500/50 bg-rose-500/10 text-rose-600 dark:text-rose-400 font-medium">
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

  // 1. Weekly Meals Planned Completion (out of 28 slots)
  const totalSlots = 28; // 7 days * 4 slots
  const plannedSlotsCount = weekMeals.length;
  const planCompletionPct = Math.min(100, Math.round((plannedSlotsCount / totalSlots) * 100));

  // 2. Calorie Adherence
  const currentCals = nutrition?.calories ?? 0;
  const caloriePct = goal && goal > 0 ? Math.round((currentCals / goal) * 100) : 0;

  // 3. Macro Balance Ratio (Protein: 4 kcal/g, Carbs: 4 kcal/g, Fat: 9 kcal/g)
  const protGrams = nutrition?.protein ?? 0;
  const carbGrams = nutrition?.carbs ?? 0;
  const fatGrams = nutrition?.fat ?? 0;
  const protCals = protGrams * 4;
  const carbCals = carbGrams * 4;
  const fatCals = fatGrams * 9;
  const totalMacroCals = protCals + carbCals + fatCals || 1;
  const protPct = Math.round((protCals / totalMacroCals) * 100);
  const carbPct = Math.round((carbCals / totalMacroCals) * 100);
  const fatPct = Math.max(0, 100 - protPct - carbPct);

  // 4. Pantry & Shopping Coverage
  const totalItemsRequired = pantryCount + groceryCount;
  const pantryCoveragePct = totalItemsRequired > 0 ? Math.round((pantryCount / totalItemsRequired) * 100) : 100;

  return (
    <main className="mx-auto max-w-6xl space-y-8 p-4 py-8 sm:p-6">
      {/* Header and Quick Navigation */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Nutrition & Planning Dashboard</h1>
          <p className="text-sm text-muted-foreground mt-0.5">{dateFormatted}</p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/planner">
            <Button variant="outline" size="sm" className="gap-1.5 shadow-2xs">
              <Calendar className="size-4" />
              <span>Weekly Planner</span>
            </Button>
          </Link>
          <Link href="/recipes">
            <Button size="sm" className="gap-1.5 shadow-2xs">
              <Plus className="size-4" />
              <span>Explore Recipes</span>
            </Button>
          </Link>
        </div>
      </div>

      {loading ? (
        <div className="flex min-h-[40vh] items-center justify-center p-8">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Loader2 className="size-6 animate-spin text-primary" />
            <span>Loading analytics...</span>
          </div>
        </div>
      ) : (
        <div className="space-y-8">
          {/* ================= 5 BASIC ANALYTICS CARDS ================= */}
          <div>
            <div className="flex items-center justify-between pb-3 mb-4 border-b">
              <h2 className="text-base font-semibold flex items-center gap-2">
                <TrendingUp className="size-4 text-primary" />
                <span>Weekly Overview</span>
              </h2>
            </div>

            {/* Incomplete / Partial Nutrition Warning Banner */}
            {(incompleteRecipes.length > 0 || isTodayIncomplete) && (
              <div className="mb-4 flex items-start gap-2.5 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-900 dark:text-amber-200">
                <AlertTriangle className="size-4 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" />
                <div className="space-y-1 flex-1">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-amber-800 dark:text-amber-300">
                      Notice: Partial Nutrition Data Detected
                    </span>
                    <Link href="/planner" className="text-primary hover:underline font-medium text-[11px]">
                      View Planner Details &rarr;
                    </Link>
                  </div>
                  <p className="leading-relaxed">
                    {isTodayIncomplete
                      ? `Today's meal schedule contains uncalculated or unmatched ingredients (${todayMissing.slice(0, 4).join(", ")}). Calorie intake and macro totals are partial estimates and may be lower than actual consumption.`
                      : `Some planned meals this week have uncalculated ingredients (${incompleteRecipes.slice(0, 3).join(", ")}${incompleteRecipes.length > 3 ? "..." : ""}). Weekly aggregates are partial estimates.`}
                  </p>
                  {incompleteDetails.length > 0 && (
                    <div className="pt-1 flex flex-wrap gap-1.5">
                      {incompleteDetails.slice(0, 3).map((item, idx) => (
                        <span
                          key={idx}
                          className="bg-background/80 border border-amber-500/30 px-2 py-0.5 rounded text-[11px] font-medium text-foreground"
                        >
                          <strong>{item.recipeTitle}</strong>: missing {item.missing.slice(0, 3).join(", ")}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              {/* ANALYTIC 1: Weekly Meals Planned Completion */}
              <Card className="border-border/80 shadow-2xs flex flex-col justify-between transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md hover:border-primary/30">
                <CardHeader className="p-4 pb-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-muted-foreground uppercase">1. Plan Completion</span>
                    <CalendarDays className="size-4 text-primary" />
                  </div>
                  <CardTitle className="text-2xl font-bold mt-1">
                    {plannedSlotsCount} <span className="text-xs font-normal text-muted-foreground">/ {totalSlots} slots</span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-4 pt-1 space-y-2">
                  <div className="w-full bg-muted rounded-full h-2 overflow-hidden">
                    <div
                      className="bg-primary h-full rounded-full transition-all duration-500"
                      style={{ width: `${planCompletionPct}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                    <span>{planCompletionPct}% scheduled</span>
                    <Link href="/planner" className="text-primary hover:underline font-medium">
                      Plan &rarr;
                    </Link>
                  </div>
                </CardContent>
              </Card>

              {/* ANALYTIC 2: Daily Calorie Goal Adherence */}
              <Card className="border-border/80 shadow-2xs flex flex-col justify-between transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md hover:border-primary/30">
                <CardHeader className="p-4 pb-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-muted-foreground uppercase">2. Calorie Intake</span>
                    <Flame className="size-4 text-orange-500" />
                  </div>
                  <CardTitle className="text-2xl font-bold mt-1 flex items-baseline gap-1">
                    <span>{currentCals}</span>
                    <span className="text-xs font-normal text-muted-foreground">
                      {goal ? `/ ${goal} kcal` : "kcal"}
                    </span>
                    {isTodayIncomplete && (
                      <span title={`Partial estimate: uncalculated ingredients (${todayMissing.join(", ")})`}>
                        <AlertTriangle className="size-3.5 text-amber-500 ml-1" />
                      </span>
                    )}
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-4 pt-1 space-y-2">
                  <div className="flex items-center justify-between">
                    {nutrition && renderStatusBadge(nutrition.status)}
                    {goal && (
                      <span className="text-xs font-mono text-muted-foreground">
                        {caloriePct}%
                      </span>
                    )}
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                    <span className="truncate">{goal ? `Target: ${goal} kcal` : "Set target in profile"}</span>
                    {isTodayIncomplete && (
                      <span className="text-[10px] text-amber-600 dark:text-amber-400 font-medium">Partial</span>
                    )}
                  </div>
                </CardContent>
              </Card>


              {/* ANALYTIC 3: Macronutrient Balance Distribution */}
              <Card className="border-border/80 shadow-2xs flex flex-col justify-between transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md hover:border-primary/30">
                <CardHeader className="p-4 pb-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-muted-foreground uppercase">3. Macro Balance</span>
                    <PieChart className="size-4 text-blue-500" />
                  </div>
                  <CardTitle className="text-sm font-semibold mt-1 flex items-center justify-between">
                    <span className="text-blue-600 dark:text-blue-400 font-mono">P:{protGrams}g</span>
                    <span className="text-amber-600 dark:text-amber-400 font-mono">C:{carbGrams}g</span>
                    <span className="text-emerald-600 dark:text-emerald-400 font-mono">F:{fatGrams}g</span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-4 pt-1 space-y-2">
                  {/* Segmented Macro Bar */}
                  <div className="flex w-full h-2 rounded-full overflow-hidden bg-muted">
                    <div className="bg-blue-500 h-full" style={{ width: `${protPct}%` }} title={`Protein: ${protPct}%`} />
                    <div className="bg-amber-500 h-full" style={{ width: `${carbPct}%` }} title={`Carbs: ${carbPct}%`} />
                    <div className="bg-emerald-500 h-full" style={{ width: `${fatPct}%` }} title={`Fat: ${fatPct}%`} />
                  </div>
                  <div className="flex items-center justify-between text-[10px] text-muted-foreground font-mono">
                    <span>{protPct}% P</span>
                    <span>{carbPct}% C</span>
                    <span>{fatPct}% F</span>
                  </div>
                </CardContent>
              </Card>

              {/* ANALYTIC 4: Pantry Coverage & Stock */}
              <Card className="border-border/80 shadow-2xs flex flex-col justify-between">
                <CardHeader className="p-4 pb-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-muted-foreground uppercase">4. Pantry Coverage</span>
                    <Package className="size-4 text-emerald-500" />
                  </div>
                  <CardTitle className="text-2xl font-bold mt-1">
                    {pantryCount}{" "}
                    <span className="text-xs font-normal text-muted-foreground">staples stocked</span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-4 pt-1 space-y-2">
                  <div className="w-full bg-muted rounded-full h-2 overflow-hidden">
                    <div
                      className="bg-emerald-500 h-full rounded-full transition-all duration-500"
                      style={{ width: `${pantryCoveragePct}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                    <span>{groceryCount} to buy</span>
                    <Link href="/grocery" className="text-primary hover:underline font-medium">
                      Grocery &rarr;
                    </Link>
                  </div>
                </CardContent>
              </Card>

              {/* ANALYTIC 5: Recipe Portfolio (Favorites & Custom Recipes) */}
              <Card className="border-border/80 shadow-2xs flex flex-col justify-between">
                <CardHeader className="p-4 pb-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-muted-foreground uppercase">5. Repertoire</span>
                    <Heart className="size-4 text-rose-500" />
                  </div>
                  <CardTitle className="text-2xl font-bold mt-1">
                    {favoritesCount + myRecipesCount}{" "}
                    <span className="text-xs font-normal text-muted-foreground">saved recipes</span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-4 pt-1 space-y-1">
                  <div className="flex items-center justify-between text-xs pt-1">
                    <span className="text-muted-foreground flex items-center gap-1">
                      <Heart className="size-3 text-rose-500" /> Favorites
                    </span>
                    <span className="font-semibold">{favoritesCount}</span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground flex items-center gap-1">
                      <ChefHat className="size-3 text-primary" /> Custom
                    </span>
                    <span className="font-semibold">{myRecipesCount}</span>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>

          {/* ================= SECOND ROW: TODAY'S SCHEDULE & WEATHER ================= */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3 items-start">
            {/* Today's Meals Card */}
            <Card className="lg:col-span-2 border-border/80">
              <CardHeader>
                <CardTitle className="text-lg flex items-center justify-between">
                  <span className="flex items-center gap-2">
                    <Utensils className="size-5 text-primary" />
                    <span>Today&apos;s Meal Schedule</span>
                  </span>
                  <Badge variant="outline" className="text-xs">
                    {todayMeals.length} planned today
                  </Badge>
                </CardTitle>
                <CardDescription>Meals scheduled for breakfast, lunch, dinner, and snack</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {todayMeals.length === 0 ? (
                  <div className="rounded-xl border border-dashed p-8 text-center space-y-3">
                    <CalendarDays className="size-8 mx-auto text-muted-foreground" />
                    <div>
                      <h3 className="font-semibold text-sm">No meals scheduled for today</h3>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Add a meal to your planner or explore recipe ideas.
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
                  <div className="space-y-3">
                    {SLOTS.map(({ value: slotKey, label: slotLabel, icon: SlotIcon, color: slotColor }) => {
                      const slotMeals = todayMeals.filter((m) => m.slot === slotKey);

                      return (
                        <div
                          key={slotKey}
                          className="rounded-xl border bg-card/80 p-3.5 space-y-2.5"
                        >
                          <div className="flex items-center justify-between border-b pb-2">
                            <span className="text-xs font-semibold text-foreground uppercase tracking-wider flex items-center gap-1.5">
                              <SlotIcon className={`size-3.5 ${slotColor}`} />
                              <span>{slotLabel}</span>
                            </span>
                            <Badge variant="secondary" className="text-[10px] font-mono px-2 py-0 h-5">
                              {slotMeals.length} planned
                            </Badge>
                          </div>

                          {slotMeals.length === 0 ? (
                            <p className="text-xs text-muted-foreground/60 italic py-0.5">Nothing scheduled</p>
                          ) : (
                            <div className="space-y-2">
                              {slotMeals.map((meal) => {
                                const isCheckedOff = completedRecipeIds.includes(meal.recipe_id);

                                return (
                                  <div
                                    key={meal.id}
                                    className={`flex items-center justify-between gap-3 rounded-lg border p-2.5 transition-colors ${
                                      isCheckedOff
                                        ? "border-emerald-500/35 bg-emerald-500/5"
                                        : "border-border/70 bg-muted/30 hover:bg-muted/50"
                                    }`}
                                  >
                                    <div className="flex items-center gap-3 min-w-0 flex-1">
                                      <div className="relative size-11 shrink-0 overflow-hidden rounded-md border bg-muted flex items-center justify-center">
                                        {meal.image ? (
                                          /* eslint-disable-next-line @next/next/no-img-element */
                                          <img
                                            src={meal.image}
                                            alt={meal.recipe_title}
                                            className="size-full object-cover"
                                            loading="lazy"
                                            onError={(e) => {
                                              (e.currentTarget as HTMLElement).style.display = "none";
                                            }}
                                          />
                                        ) : null}
                                        <Utensils className="size-4 text-muted-foreground/50 absolute -z-10" />
                                      </div>

                                      <div className="min-w-0 flex-1">
                                        <Link
                                          href={`/recipes/${meal.recipe_id}`}
                                          className="text-xs sm:text-sm font-semibold text-foreground hover:text-primary hover:underline line-clamp-1"
                                        >
                                          {meal.recipe_title}
                                        </Link>
                                        <p className="text-[11px] text-muted-foreground line-clamp-1 mt-0.5">
                                          {meal.description || "Planned recipe"}
                                        </p>
                                      </div>
                                    </div>

                                    <div className="flex items-center gap-1.5 shrink-0">
                                      {isCheckedOff && (
                                        <Badge
                                          variant="outline"
                                          className="text-[10px] gap-1 border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-semibold"
                                          title="All grocery items checked off or in pantry"
                                        >
                                          <CheckCircle2 className="size-3" />
                                          <span className="hidden sm:inline">Checked off</span>
                                          <span className="sm:hidden">Ready</span>
                                        </Badge>
                                      )}
                                      {isTodayIncomplete && todayMissing.length > 0 && (
                                        <span title={`Partial estimate: uncalculated ingredients (${todayMissing.slice(0, 3).join(", ")})`}>
                                          <AlertTriangle className="size-3.5 text-amber-500" />
                                        </span>
                                      )}
                                      <Badge variant="secondary" className="text-[11px] font-mono px-2 py-0 h-5">
                                        {meal.servings}x
                                      </Badge>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
              <CardFooter className="border-t pt-4 flex justify-between items-center text-xs">
                <Link href="/grocery" className="text-primary hover:underline flex items-center gap-1 font-medium">
                  <span>View weekly grocery list</span>
                  <ArrowRight className="size-3" />
                </Link>
                <Link href="/planner" className="text-muted-foreground hover:underline flex items-center gap-1">
                  <Calendar className="size-3" />
                  <span>Open weekly planner</span>
                </Link>
              </CardFooter>
            </Card>

            {/* Weather & Suggestions Card */}
            <div className="space-y-6">
              {weatherInfo ? (
                <Card className="border-border/80">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2.5">
                        <WeatherScene
                          size="sm"
                          temperatureC={weatherInfo.temperatureC}
                          rainChancePercent={weatherInfo.rainChancePercent}
                        />
                        <span>Weather & Pairing</span>
                      </span>
                      <Badge variant="secondary" className="text-xs font-normal">
                        {weatherInfo.city}
                      </Badge>
                    </CardTitle>
                    <CardDescription>
                      {getWeatherCondition(weatherInfo.temperatureC, weatherInfo.rainChancePercent).label} • Climate-informed meal pairing
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3 text-sm">
                    <div className="flex items-center justify-between text-muted-foreground text-xs p-2.5 rounded-lg bg-muted/30 border">
                      <span className="flex items-center gap-1.5 font-medium">
                        <Thermometer className="size-3.5 text-rose-500" />
                        {weatherInfo.temperatureC}°C
                      </span>
                      <span className="flex items-center gap-1.5 font-medium">
                        <CloudRain className="size-3.5 text-blue-500" />
                        {weatherInfo.rainChancePercent}% rain chance
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Suggested style today:{" "}
                      <strong className="text-foreground capitalize">{weatherInfo.category}</strong> recipes
                    </p>
                  </CardContent>
                  <CardFooter className="border-t pt-3">
                    <Link
                      href="/suggestions"
                      className="text-xs text-primary hover:underline flex items-center gap-1 w-full justify-end font-medium"
                    >
                      <span>Explore weather suggestions</span>
                      <ArrowRight className="size-3" />
                    </Link>
                  </CardFooter>
                </Card>
              ) : (
                <Card className="border-border/80">
                  <CardHeader>
                    <CardTitle className="text-base flex items-center gap-2">
                      <Sparkles className="size-4 text-amber-500" />
                      <span>Smart Suggestions</span>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="text-xs text-muted-foreground space-y-2">
                    <p>Get personalized recommendations based on ingredients currently in your pantry.</p>
                  </CardContent>
                  <CardFooter className="border-t pt-3">
                    <Link href="/suggestions" className="text-xs text-primary hover:underline font-medium">
                      View suggestions &rarr;
                    </Link>
                  </CardFooter>
                </Card>
              )}

              {/* Ready to Cook (All Checked-off Recipes from Grocery) */}
              <Card className="border-border/80">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-sm font-semibold flex items-center gap-1.5">
                      <CheckCircle2 className="size-4 text-emerald-600 dark:text-emerald-400" />
                      <span>Ready to Cook</span>
                    </CardTitle>
                    <Badge variant="outline" className="text-[10px] bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30">
                      {readyToCookRecipes.length} ready
                    </Badge>
                  </div>
                  <CardDescription className="text-xs">
                    Planned recipes with all required grocery ingredients checked off
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-2.5">
                  {readyToCookRecipes.length === 0 ? (
                    <div className="rounded-lg border border-dashed p-4 text-center space-y-2 text-xs text-muted-foreground">
                      <Utensils className="size-5 mx-auto text-muted-foreground/60" />
                      <p>No meals ready to cook yet.</p>
                      <Link href="/grocery" className="inline-block text-primary hover:underline font-medium text-[11px]">
                        Check off items in Grocery List &rarr;
                      </Link>
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-60 overflow-y-auto pr-1 divide-y divide-border/40">
                      {readyToCookRecipes.map((recipe) => (
                        <div
                          key={recipe.recipeId}
                          className="flex items-center justify-between gap-2.5 pt-2 first:pt-0"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <div className="relative size-10 shrink-0 rounded-md overflow-hidden bg-muted border flex items-center justify-center">
                              {recipe.image ? (
                                /* eslint-disable-next-line @next/next/no-img-element */
                                <img
                                  src={recipe.image}
                                  alt={recipe.title}
                                  className="size-full object-cover"
                                  loading="lazy"
                                  onError={(e) => {
                                    (e.currentTarget as HTMLElement).style.display = "none";
                                  }}
                                />
                              ) : (
                                <Utensils className="size-4 text-muted-foreground" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <p className="font-medium text-xs truncate" title={recipe.title}>
                                {recipe.title}
                              </p>
                              <p className="text-[10px] text-muted-foreground">
                                {recipe.slot ? `${recipe.slot} • ` : ""}
                                {recipe.servings}x servings
                              </p>
                            </div>
                          </div>
                          <Link href={`/recipes/${recipe.recipeId}`} className="shrink-0">
                            <Button
                              size="xs"
                              variant="outline"
                              className="gap-1 text-[11px] h-7 text-emerald-600 dark:text-emerald-400 border-emerald-500/30 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
                            >
                              <span>Cook</span>
                              <ArrowRight className="size-3" />
                            </Button>
                          </Link>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
                {readyToCookRecipes.length > 0 && (
                  <CardFooter className="border-t pt-2.5">
                    <Link
                      href="/grocery"
                      className="text-[11px] text-muted-foreground hover:text-foreground flex items-center gap-1 w-full justify-between"
                    >
                      <span>Manage ingredients in Grocery</span>
                      <ArrowRight className="size-3" />
                    </Link>
                  </CardFooter>
                )}
              </Card>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto flex min-h-[60vh] max-w-6xl items-center justify-center p-6">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Loader2 className="size-6 animate-spin text-primary" />
            <span>Loading dashboard...</span>
          </div>
        </main>
      }
    >
      <DashboardContent />
    </Suspense>
  );
}
