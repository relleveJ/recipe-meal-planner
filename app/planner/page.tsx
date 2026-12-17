"use client";

import { useEffect, useState, useCallback, useRef, useSyncExternalStore, Suspense } from "react";
import Link from "next/link";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Trash2,
  Move,
  Repeat,
  Scale,
  Flame,
  AlertTriangle,
  Loader2,
  Search,
  ShoppingCart,
  ChefHat,
  Utensils,
  Sunrise,
  Sun,
  Moon,
  Coffee,
  GlassWater,
  Heart,
  CheckCircle2,
  Mail,
} from "lucide-react";
import { toast } from "sonner";
import { mondayOf, addDays, weekDates } from "@/lib/dates";
import { AddToPlanDialog } from "@/components/add-to-plan-dialog";
import { CalendarMonthDialog } from "@/components/calendar-month-dialog";
import { WeekIndicator, getLocalTodayStr } from "@/components/week-indicator";
import { ServingSelector } from "@/components/serving-selector";
import {
  DEFAULT_BASE_SERVINGS,
  clampServings,
  formatServingNumber,
  validateServingsInput,
} from "@/lib/serving-scale";
import type { DayCalorieStatus } from "@/lib/planner-constants";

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

type MealNutrition = {
  itemId: string;
  slot: string;
  recipeId?: string;
  recipeTitle: string;
  servings: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  isIncomplete?: boolean;
  missingIngredients?: string[];
};

type DayNutrition = {
  date: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  status: DayCalorieStatus;
  isIncomplete?: boolean;
  missingIngredients?: string[];
  meals?: MealNutrition[];
};

type WeekNutrition = {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  isIncomplete?: boolean;
};


const SLOTS = [
  { value: "breakfast", label: "Breakfast", icon: Sunrise, color: "text-amber-500", bg: "bg-amber-500/10" },
  { value: "lunch", label: "Lunch", icon: Sun, color: "text-orange-500", bg: "bg-orange-500/10" },
  { value: "dinner", label: "Dinner", icon: Moon, color: "text-indigo-500", bg: "bg-indigo-500/10" },
  { value: "snack", label: "Snack", icon: Coffee, color: "text-pink-500", bg: "bg-pink-500/10" },
] as const;


const emptySubscribe = () => () => {};

function PlannerContent() {
  const isClient = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
  // Server and initial hydration both use "", then resolve client local week cleanly with zero mismatch
  const [selectedMonday, setSelectedMonday] = useState<string | null>(null);
  const currentMonday = selectedMonday ?? (isClient ? mondayOf(getLocalTodayStr()) : "");

  const [items, setItems] = useState<MealItem[]>([]);
  const [daysNutrition, setDaysNutrition] = useState<DayNutrition[]>([]);
  const [weekNutrition, setWeekNutrition] = useState<WeekNutrition>({
    calories: 0,
    protein: 0,
    carbs: 0,
    fat: 0,
  });
  const [calorieGoal, setCalorieGoal] = useState<number | null>(null);
  const [incompleteRecipes, setIncompleteRecipes] = useState<string[]>([]);
  const [incompleteDetails, setIncompleteDetails] = useState<Array<{ recipeTitle: string; missing: string[] }>>([]);
  const [completedRecipeIds, setCompletedRecipeIds] = useState<string[]>([]);
  const [favoriteRecipes, setFavoriteRecipes] = useState<Array<{ id: string; recipe_id: string; title: string; image: string | null }>>([]);
  const [loading, setLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);
  const [expandedNutItems, setExpandedNutItems] = useState<Set<string>>(new Set());

  // Drink Pairing State (TheCocktailDB)
  const [pairingMeal, setPairingMeal] = useState<{ id: string; title: string; date: string; slot: string } | null>(null);
  const [pairedDrinks, setPairedDrinks] = useState<Array<{ id: string; name: string; image: string | null }>>([]);
  const [pairingLoading, setPairingLoading] = useState(false);

  async function openDrinkPairing(item: MealItem) {
    setPairingMeal({ id: item.recipe_id, title: item.recipe_title, date: item.plan_date, slot: item.slot });
    setPairingLoading(true);
    try {
      const res = await fetch(`/api/v1/suggestions/drinks?recipeId=${encodeURIComponent(item.recipe_id)}`);
      if (res.ok) {
        const data = await res.json();
        setPairedDrinks(data.drinks ?? []);
      } else {
        setPairedDrinks([]);
      }
    } catch {
      setPairedDrinks([]);
    } finally {
      setPairingLoading(false);
    }
  }


  function toggleNutItem(id: string) {
    setExpandedNutItems((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const refreshPlan = useCallback(() => {
    setLoading(true);
    setRefreshKey((k) => k + 1);
  }, []);

  useEffect(() => {
    if (!currentMonday) return;
    let active = true;

    async function loadData() {
      try {
        const [planRes, nutRes, groceryRes, favRes] = await Promise.all([
          fetch(`/api/v1/meal-plans?week=${currentMonday}`),
          fetch(`/api/v1/meal-plans/nutrition?week=${currentMonday}`),
          fetch(`/api/v1/grocery-list?week=${currentMonday}`),
          fetch("/api/v1/favorites"),
        ]);

        if (!active) return;

        if (planRes && planRes.ok) {
          const planData = await planRes.json();
          setItems(planData.items ?? []);
        }

        if (nutRes && nutRes.ok) {
          const nutData = await nutRes.json();
          setDaysNutrition(nutData.days ?? []);
          setWeekNutrition(nutData.week ?? { calories: 0, protein: 0, carbs: 0, fat: 0 });
          setCalorieGoal(nutData.goal ?? null);
          setIncompleteRecipes(nutData.incomplete ?? []);
          setIncompleteDetails(nutData.incompleteDetails ?? []);
        }

        if (groceryRes && groceryRes.ok) {
          const gData = await groceryRes.json();
          setCompletedRecipeIds(gData.completedRecipeIds ?? []);
        }

        if (favRes && favRes.ok) {
          const fData = await favRes.json();
          setFavoriteRecipes(fData.favorites ?? []);
        }
      } catch {
        if (active) toast.error("Failed to load meal planner");
      } finally {
        if (active) setLoading(false);
      }
    }

    loadData();

    return () => {
      active = false;
    };
  }, [currentMonday, refreshKey]);

  // Edit / Move / Replace Dialog States
  const [editingItem, setEditingItem] = useState<MealItem | null>(null);
  const [editAction, setEditAction] = useState<"move" | "replace" | "servings" | null>(null);
  const [targetDate, setTargetDate] = useState("");
  const [targetSlot, setTargetSlot] = useState<"breakfast" | "lunch" | "dinner" | "snack">("dinner");
  const [targetServings, setTargetServings] = useState("1");
  const [replaceQuery, setReplaceQuery] = useState("");
  const [replaceResults, setReplaceResults] = useState<{ id: string; title: string; image?: string | null }[]>([]);
  const [selectedReplaceRecipe, setSelectedReplaceRecipe] = useState<{ id: string; title: string; image?: string | null } | null>(null);
  const [ownRecipesList, setOwnRecipesList] = useState<{ id: string; title: string; image?: string | null }[]>([]);
  const [loadingOwnRecipes, setLoadingOwnRecipes] = useState(false);
  const [savingAction, setSavingAction] = useState(false);

  // Delete Meal & Clear Week Warnings
  const [deleteMealTarget, setDeleteMealTarget] = useState<MealItem | null>(null);
  const [clearWeekOpen, setClearWeekOpen] = useState(false);
  const [deletingMeal, setDeletingMeal] = useState(false);

  // Weekly Plan Email state
  const [emailingPlan, setEmailingPlan] = useState(false);

  // Servings edit ingredient preview cache
  const servingsRecipeCache = useRef<
    Map<string, { baseServings: number; ingredients: { name: string; measure: string }[] }>
  >(new Map());
  const [servingsPreviewRecipe, setServingsPreviewRecipe] = useState<{
    recipeId: string;
    baseServings: number;
    ingredients: { name: string; measure: string }[];
  } | null>(null);
  const [loadingServingsRecipe, setLoadingServingsRecipe] = useState(false);

  async function loadOwnRecipes() {
    if (ownRecipesList.length > 0) return;
    setLoadingOwnRecipes(true);
    try {
      const res = await fetch("/api/v1/my-recipes");
      if (res.ok) {
        const data = await res.json();
        setOwnRecipesList(
          (data.recipes ?? []).map((r: { recipe_id: string; title: string; photo_url?: string | null }) => ({
            id: r.recipe_id,
            title: r.title,
            image: r.photo_url ?? null,
          }))
        );
      }
    } catch {
      // Graceful
    } finally {
      setLoadingOwnRecipes(false);
    }
  }

  // Week navigation
  function selectWeek(nextMonday: string) {
    setLoading(true);
    setSelectedMonday(nextMonday);
  }

  function handlePrevWeek() {
    if (!currentMonday) return;
    selectWeek(addDays(currentMonday, -7));
  }

  function handleNextWeek() {
    if (!currentMonday) return;
    selectWeek(addDays(currentMonday, 7));
  }

  // Confirm Single Meal Delete
  async function confirmDeleteMeal() {
    if (!deleteMealTarget) return;
    setDeletingMeal(true);
    try {
      const res = await fetch(`/api/v1/meal-plans/items/${encodeURIComponent(deleteMealTarget.id)}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed to remove item");
      toast.success(`Removed "${deleteMealTarget.recipe_title}" from plan`);
      setDeleteMealTarget(null);
      refreshPlan();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to remove item";
      toast.error(msg);
    } finally {
      setDeletingMeal(false);
    }
  }

  // Confirm Clear Entire Week
  async function confirmClearWeek() {
    if (items.length === 0) return;
    setDeletingMeal(true);
    try {
      const results = await Promise.all(
        items.map((it) =>
          fetch(`/api/v1/meal-plans/items/${encodeURIComponent(it.id)}`, {
            method: "DELETE",
          })
        )
      );
      const removed = results.filter((r) => r.ok).length;
      if (removed === 0) throw new Error("Failed to clear weekly plan");
      toast.success(`Cleared ${removed} meal${removed === 1 ? "" : "s"} from week of ${currentMonday}`);
      setClearWeekOpen(false);
      refreshPlan();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to clear weekly plan";
      toast.error(msg);
    } finally {
      setDeletingMeal(false);
    }
  }

  // Open Edit Modals
  function openMoveDialog(item: MealItem) {
    setEditingItem(item);
    setEditAction("move");
    setTargetDate(item.plan_date);
    setTargetSlot(item.slot);
  }

  function openServingsDialog(item: MealItem) {
    setEditingItem(item);
    setEditAction("servings");
    setTargetServings(formatServingNumber(clampServings(Number(item.servings) || 1)));

    const cached = servingsRecipeCache.current.get(item.recipe_id);
    if (cached) {
      setServingsPreviewRecipe({ recipeId: item.recipe_id, ...cached });
      setLoadingServingsRecipe(false);
      return;
    }

    setServingsPreviewRecipe(null);
    setLoadingServingsRecipe(true);
    fetch(`/api/v1/recipes/${encodeURIComponent(item.recipe_id)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data?.recipe) return;
        const details = {
          baseServings:
            Number(data.nutrition?.servings) ||
            Number(data.recipe.servings) ||
            DEFAULT_BASE_SERVINGS,
          ingredients: (data.recipe.ingredients ?? []) as { name: string; measure: string }[],
        };
        servingsRecipeCache.current.set(item.recipe_id, details);
        setServingsPreviewRecipe({ recipeId: item.recipe_id, ...details });
      })
      .catch(() => {})
      .finally(() => setLoadingServingsRecipe(false));
  }

  async function handleEmailWeeklyPlan() {
    if (emailingPlan) return;
    if (items.length === 0) {
      toast.info("Add at least one meal to this week's plan before emailing it.");
      return;
    }

    setEmailingPlan(true);
    try {
      const res = await fetch("/api/v1/emails/send-plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ week: currentMonday, mode: "planner" }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error?.message || "Could not send the email");
      }

      toast.success("Weekly meal plan emailed to your account!");
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "We could not send the email. Please try again.";
      toast.error(msg);
    } finally {
      setEmailingPlan(false);
    }
  }

  function openReplaceDialog(item: MealItem) {
    setEditingItem(item);
    setEditAction("replace");
    setReplaceQuery("");
    setReplaceResults([]);
    setSelectedReplaceRecipe(null);
  }

  // Search for Replace
  async function handleReplaceSearch(e: React.FormEvent) {
    e.preventDefault();
    if (!replaceQuery.trim()) return;
    try {
      const res = await fetch(`/api/v1/recipes?q=${encodeURIComponent(replaceQuery.trim())}`);
      const data = await res.json();
      setReplaceResults(
        (data.recipes ?? []).map((r: { id: string; title: string; image?: string | null }) => ({
          id: r.id,
          title: r.title,
          image: r.image ?? null,
        }))
      );
    } catch {
      toast.error("Failed to search recipes");
    }
  }

  // Submit Edit Actions
  async function handleSaveAction() {
    if (!editingItem || !editAction) return;
    setSavingAction(true);

    try {
      const body: Record<string, unknown> = {};

      if (editAction === "move") {
        body.date = targetDate;
        body.slot = targetSlot;
      } else if (editAction === "servings") {
        const validation = validateServingsInput(targetServings);
        if (!validation.valid || validation.value === null) {
          toast.error(validation.error || "Servings must be between 1 and 20");
          setSavingAction(false);
          return;
        }
        body.servings = validation.value;
      } else if (editAction === "replace") {
        if (!selectedReplaceRecipe) {
          toast.error("Please choose a replacement recipe");
          setSavingAction(false);
          return;
        }
        body.recipeId = selectedReplaceRecipe.id;
        body.recipeTitle = selectedReplaceRecipe.title;
      }

      const res = await fetch(`/api/v1/meal-plans/items/${encodeURIComponent(editingItem.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error?.message || "Failed to update item");
      }

      toast.success("Meal plan updated");
      setEditingItem(null);
      setEditAction(null);
      refreshPlan();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to update item";
      toast.error(msg);
    } finally {
      setSavingAction(false);
    }
  }

  const weekDatesList = currentMonday ? weekDates(currentMonday) : [];

  // Status Badge Helper (with mandatory text label + color)
  function renderStatusBadge(status: DayCalorieStatus) {
    switch (status) {
      case "under":
        return (
          <Badge variant="outline" className="border-blue-500/50 bg-blue-500/10 text-blue-600 dark:text-blue-400 font-medium text-[11px]">
            Under goal
          </Badge>
        );
      case "near":
        return (
          <Badge variant="outline" className="border-green-500/50 bg-green-500/10 text-green-600 dark:text-green-400 font-medium text-[11px]">
            Near goal
          </Badge>
        );
      case "over":
        return (
          <Badge variant="outline" className="border-red-500/50 bg-red-500/10 text-red-600 dark:text-red-400 font-medium text-[11px]">
            Over goal
          </Badge>
        );
      case "no_goal":
      default:
        return (
          <Badge variant="outline" className="border-muted-foreground/30 text-muted-foreground font-normal text-[11px]">
            No goal set
          </Badge>
        );
    }
  }

  return (
    <main className="mx-auto max-w-7xl space-y-6 p-3 sm:p-6">
      {/* Top Header & Navigation */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Weekly Planner</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Plan your meals for the week, assign slots, and monitor daily nutrition against your target.
          </p>
        </div>

        {/* Actions & Week navigation bar */}
        <div className="flex flex-wrap items-center gap-2">
          <AddToPlanDialog
            defaultDate={currentMonday}
            defaultSlot="dinner"
            onSuccess={refreshPlan}
            trigger={
              <Button size="sm" className="gap-1.5 shadow-2xs">
                <Plus className="size-4" />
                <span>Add to Plan</span>
              </Button>
            }
          />
          <Link href="/grocery">
            <Button variant="outline" size="sm" className="gap-1.5 shadow-2xs">
              <ShoppingCart className="size-4" />
              <span>Grocery List</span>
            </Button>
          </Link>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleEmailWeeklyPlan}
            disabled={emailingPlan || loading || items.length === 0}
            title={
              items.length === 0
                ? "Add at least one meal to email your weekly plan"
                : "Email this week's schedule to your registered address"
            }
            className="gap-1.5 shadow-2xs"
          >
            {emailingPlan ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Mail className="size-4" />
            )}
            <span>{emailingPlan ? "Sending..." : "Email me this week's plan"}</span>
          </Button>
          {items.length > 0 && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setClearWeekOpen(true)}
              className="gap-1.5 text-destructive border-destructive/30 hover:bg-destructive/10 hover:text-destructive"
            >
              <Trash2 className="size-3.5" />
              <span>Clear Week</span>
            </Button>
          )}
          <div className="flex items-center gap-1 border-l pl-2">
            <Button variant="outline" size="sm" onClick={handlePrevWeek} aria-label="Previous week">
              <ChevronLeft className="size-4" />
            </Button>
            <CalendarMonthDialog
              currentMonday={currentMonday}
              onSelectWeek={(newMonday) => {
                selectWeek(newMonday);
              }}
            />
            <Button variant="outline" size="sm" onClick={handleNextWeek} aria-label="Next week">
              <ChevronRight className="size-4" />
            </Button>
          </div>
          <WeekIndicator
            currentMonday={currentMonday}
            onJumpToThisWeek={() => {
              selectWeek(mondayOf(getLocalTodayStr()));
            }}
          />
        </div>
      </div>

      {/* Incomplete nutrition notice if any */}
      {incompleteRecipes.length > 0 && (
        <div className="flex items-start gap-2.5 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-900 dark:text-amber-200">
          <AlertTriangle className="size-4 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" />
          <div className="space-y-1.5 flex-1">
            <span className="font-semibold text-amber-800 dark:text-amber-300">
              Partial Nutrition Data ({incompleteRecipes.length} planned meal{incompleteRecipes.length === 1 ? "" : "s"} with uncalculated ingredients)
            </span>
            <p className="leading-relaxed">
              Some ingredients could not be matched in USDA FoodData Central or had non-gram measures. Caloric and macronutrient values shown below are partial estimates and may be lower than actual consumption:
            </p>
            {incompleteDetails.length > 0 && (
              <div className="pt-1 flex flex-wrap gap-1.5">
                {incompleteDetails.map((item, idx) => (
                  <span
                    key={idx}
                    className="bg-background/80 border border-amber-500/30 px-2 py-0.5 rounded text-[11px] font-medium text-foreground"
                  >
                    <strong>{item.recipeTitle}</strong>: missing {item.missing.slice(0, 3).join(", ")}
                    {item.missing.length > 3 ? "..." : ""}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      )}


      {/* Weekly Totals Row Card (FR-09) */}
      <Card className="bg-muted/30">
        <CardHeader className="py-3 px-4 pb-1">
          <CardTitle className="text-sm font-semibold flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              <Flame className="size-4 text-orange-500" />
              <span>Weekly Nutrition Summary</span>
            </span>
            {calorieGoal ? (
              <span className="text-xs font-normal text-muted-foreground">
                Daily Goal: <strong className="text-foreground">{calorieGoal} kcal</strong>
              </span>
            ) : (
              <Link href="/profile" className="text-xs text-primary underline underline-offset-2">
                Set a daily calorie goal in your Profile
              </Link>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent className="py-2 px-4">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <div className="rounded-md border bg-card p-2 text-center">
              <span className="text-xs text-muted-foreground">Total Calories</span>
              <p className="text-lg font-bold">{weekNutrition.calories} kcal</p>
            </div>
            <div className="rounded-md border bg-card p-2 text-center">
              <span className="text-xs text-muted-foreground">Total Protein</span>
              <p className="text-lg font-bold">{weekNutrition.protein}g</p>
            </div>
            <div className="rounded-md border bg-card p-2 text-center">
              <span className="text-xs text-muted-foreground">Total Carbs</span>
              <p className="text-lg font-bold">{weekNutrition.carbs}g</p>
            </div>
            <div className="rounded-md border bg-card p-2 text-center">
              <span className="text-xs text-muted-foreground">Total Fat</span>
              <p className="text-lg font-bold">{weekNutrition.fat}g</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Quick Add from Favorite Recipes */}
      {favoriteRecipes.length > 0 && (
        <Card className="border-border/80 shadow-2xs">
          <CardHeader className="p-3.5 pb-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Heart className="size-4 text-rose-500 fill-rose-500" />
                <CardTitle className="text-sm font-semibold">Quick Add from Favorite Recipes</CardTitle>
                <Badge variant="secondary" className="text-[10px] px-1.5 py-0 h-4 font-normal">
                  {favoriteRecipes.length} saved
                </Badge>
              </div>
              <Link href="/favorites" className="text-xs text-primary hover:underline font-medium">
                View all favorites &rarr;
              </Link>
            </div>
          </CardHeader>
          <CardContent className="p-3.5 pt-0">
            <div className="flex items-center gap-3 overflow-x-auto pb-1 scrollbar-thin">
              {favoriteRecipes.map((fav) => (
                <div
                  key={fav.id}
                  className="flex items-center gap-2.5 rounded-lg border bg-muted/30 hover:bg-muted/60 p-2 shrink-0 transition-colors w-60 justify-between"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="relative size-9 shrink-0 rounded-md overflow-hidden bg-muted border flex items-center justify-center">
                      {fav.image ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={fav.image}
                          alt={fav.title}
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
                    <span className="text-xs font-medium truncate" title={fav.title}>
                      {fav.title}
                    </span>
                  </div>
                  <AddToPlanDialog
                    recipeId={fav.recipe_id}
                    recipeTitle={fav.title}
                    recipeImage={fav.image}
                    defaultDate={weekDatesList[0]}
                    onSuccess={refreshPlan}
                    trigger={
                      <Button variant="outline" size="xs" className="gap-1 text-[11px] h-7 shrink-0 text-primary">
                        <Plus className="size-3" />
                        <span>Plan</span>
                      </Button>
                    }
                  />
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* 7-Day Grid (Spacious multi-column card layout) */}
      {loading || !currentMonday ? (
        <div className="flex min-h-[40vh] items-center justify-center p-8">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Loader2 className="size-6 animate-spin" />
            <span>Loading week plan...</span>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {weekDatesList.map((dateStr) => {
            const dayNutrition = daysNutrition.find((d) => d.date === dateStr) ?? {
              date: dateStr,
              calories: 0,
              protein: 0,
              carbs: 0,
              fat: 0,
              status: "no_goal" as DayCalorieStatus,
            };

            const dateObj = new Date(dateStr + "T00:00:00Z");
            const dayName = dateObj.toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" });
            const dayFormatted = dateObj.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
            const todayStr = getLocalTodayStr();
            const isToday = dateStr === todayStr;
            const calPct = calorieGoal && calorieGoal > 0 ? Math.round((dayNutrition.calories / calorieGoal) * 100) : 0;

            return (
              <Card
                key={dateStr}
                className={`flex flex-col overflow-hidden border transition-all duration-200 ${
                  isToday
                    ? "border-primary/60 ring-2 ring-primary/20 shadow-md bg-card"
                    : "border-border/80 hover:shadow-xs"
                }`}
              >
                {/* Day Header */}
                <CardHeader className={`p-3.5 pb-2.5 border-b ${isToday ? "bg-primary/5" : "bg-muted/40"}`}>
                  <div className="flex items-center justify-between gap-1">
                    <div className="flex items-center gap-1.5">
                      <p className="font-bold text-sm tracking-tight">{dayName}</p>
                      {isToday && (
                        <Badge className="text-[9px] bg-primary text-primary-foreground px-1.5 py-0 h-4 font-bold uppercase tracking-wider">
                          Today
                        </Badge>
                      )}
                      <span className="text-xs text-muted-foreground">({dayFormatted})</span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {renderStatusBadge(dayNutrition.status)}
                    </div>
                  </div>

                  {/* Micro Calorie Progress Bar if goal is set */}
                  {calorieGoal && calorieGoal > 0 && (
                    <div className="w-full bg-muted/80 h-1.5 rounded-full overflow-hidden mt-2">
                      <div
                        className={`h-full transition-all duration-500 rounded-full ${
                          calPct > 105
                            ? "bg-rose-500"
                            : calPct >= 85
                            ? "bg-emerald-500"
                            : "bg-primary"
                        }`}
                        style={{ width: `${Math.min(100, Math.max(calPct, 2))}%` }}
                      />
                    </div>
                  )}

                  {/* Clean, Non-redundant Nutrition Sub-header */}
                  <div className="flex items-center justify-between text-xs pt-1.5">
                    <span className="font-semibold text-foreground flex items-center gap-1">
                      <span>{dayNutrition.calories}</span>
                      <span className="text-muted-foreground font-normal">
                        {calorieGoal ? `/ ${calorieGoal} kcal` : "kcal"}
                      </span>
                      {dayNutrition.isIncomplete && (
                        <span title={`Partial estimate: uncalculated ingredients (${dayNutrition.missingIngredients?.join(", ") || "missing data"})`}>
                          <AlertTriangle className="size-3 text-amber-500" />
                        </span>
                      )}
                    </span>

                    <span className="font-mono text-[11px] text-muted-foreground">
                      <span className="text-blue-600 dark:text-blue-400">P:{dayNutrition.protein}g</span>{" "}
                      <span className="text-amber-600 dark:text-amber-400">C:{dayNutrition.carbs}g</span>{" "}
                      <span className="text-emerald-600 dark:text-emerald-400">F:{dayNutrition.fat}g</span>
                    </span>
                  </div>
                </CardHeader>

                {/* 4 Meal Slots */}
                <CardContent className="flex-1 p-3 space-y-3">
                  {SLOTS.map(({ value: slotKey, label: slotLabel, icon: SlotIcon, color: slotColor }) => {
                    const slotItems = items.filter(
                      (item) => item.plan_date === dateStr && item.slot === slotKey
                    );

                    return (
                      <div key={slotKey} className="space-y-1.5">
                        <div className="flex items-center justify-between px-0.5">
                          <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                            <SlotIcon className={`size-3.5 ${slotColor}`} />
                            <span>{slotLabel}</span>
                          </span>
                          <AddToPlanDialog
                            defaultDate={dateStr}
                            defaultSlot={slotKey}
                            onSuccess={refreshPlan}
                            trigger={
                              <button
                                type="button"
                                className="flex size-5 items-center justify-center rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                                aria-label={`Add ${slotLabel} on ${dayName}`}
                              >
                                <Plus className="size-3" />
                              </button>
                            }
                          />
                        </div>

                        {slotItems.length === 0 ? (
                          <div className="rounded-lg border border-dashed border-border/70 hover:border-primary/50 bg-muted/10 hover:bg-muted/30 p-2 text-center transition-all">
                            <AddToPlanDialog
                              defaultDate={dateStr}
                              defaultSlot={slotKey}
                              onSuccess={refreshPlan}
                              trigger={
                                <button
                                  type="button"
                                  className="flex items-center justify-center gap-1 w-full text-[11px] font-medium text-muted-foreground hover:text-primary transition-colors py-0.5"
                                >
                                  <Plus className="size-3" />
                                  <span>Add {slotLabel}</span>
                                </button>
                              }
                            />
                          </div>
                        ) : (
                          slotItems.map((item) => {
                            const mealNut = dayNutrition.meals?.find((m) => m.itemId === item.id);
                            const isExpanded = expandedNutItems.has(item.id);
                            const isMealCompleted = completedRecipeIds.includes(item.recipe_id);

                            return (
                              <div
                                key={item.id}
                                className={`group rounded-lg border bg-card p-2 text-xs shadow-2xs space-y-1.5 transition-all hover:shadow-xs ${
                                  isMealCompleted ? "border-emerald-500/40" : "hover:border-primary/40"
                                }`}
                              >
                                <div className="flex items-start gap-2">
                                  {/* Meal Thumbnail Image */}
                                  <div className="relative size-10 shrink-0 rounded-md overflow-hidden bg-muted/60 border flex items-center justify-center">
                                    {item.image ? (
                                      /* eslint-disable-next-line @next/next/no-img-element */
                                      <img
                                        src={item.image}
                                        alt={item.recipe_title}
                                        className="size-full object-cover"
                                        loading="lazy"
                                        onError={(e) => {
                                          (e.currentTarget as HTMLElement).style.display = "none";
                                        }}
                                      />
                                    ) : null}
                                    <Utensils className="size-4 text-muted-foreground/40 absolute -z-10" />
                                  </div>

                                  <div className="flex-1 min-w-0">
                                    <div className="flex items-start justify-between gap-1">
                                      <Link
                                        href={`/recipes/${item.recipe_id}`}
                                        className="font-medium text-foreground hover:underline line-clamp-1"
                                      >
                                        {item.recipe_title}
                                      </Link>
                                      <div className="shrink-0 flex items-center gap-1 text-[10px] text-muted-foreground bg-muted px-1.5 py-0.5 rounded font-mono">
                                        <span>{item.servings}x</span>
                                        {mealNut && mealNut.calories > 0 && (
                                          <span className="flex items-center gap-0.5">
                                            <span>• {mealNut.calories} kcal</span>
                                            {mealNut.isIncomplete && (
                                              <span title={`Partial estimate (missing: ${mealNut.missingIngredients?.join(", ") || "ingredients"})`}>
                                                <AlertTriangle className="size-2.5 text-amber-500" />
                                              </span>
                                            )}
                                          </span>
                                        )}
                                      </div>
                                    </div>

                                    {/* Completion Indicator */}
                                    {isMealCompleted && (
                                      <div className="mt-1 flex items-center">
                                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-1.5 py-0.2 rounded border border-emerald-500/20">
                                          <CheckCircle2 className="size-2.5" />
                                          <span>Ready to cook</span>
                                        </span>
                                      </div>
                                    )}

                                    {item.description && (
                                      <p className="text-[10px] text-muted-foreground line-clamp-1 mt-0.5">
                                        {item.description}
                                      </p>
                                    )}
                                  </div>
                                </div>

                                {isExpanded && mealNut && (
                                  <div className="rounded bg-muted/70 p-1.5 text-[10px] text-muted-foreground flex justify-between font-mono">
                                    <span>P: {mealNut.protein}g</span>
                                    <span>C: {mealNut.carbs}g</span>
                                    <span>F: {mealNut.fat}g</span>
                                  </div>
                                )}

                                {/* Item actions */}
                                <div className="flex items-center justify-end gap-1 pt-1 border-t border-border/40">
                                  {/* Beverage Pairing Button (TheCocktailDB) */}
                                  <button
                                    type="button"
                                    onClick={() => openDrinkPairing(item)}
                                    className="p-1 rounded text-muted-foreground hover:text-blue-500 hover:bg-blue-50 dark:hover:bg-blue-950/50 transition-colors"
                                    title="Beverage Pairing (TheCocktailDB)"
                                    aria-label={`Beverage pairing for ${item.recipe_title}`}
                                  >
                                    <GlassWater className="size-3 text-blue-500" />
                                  </button>

                                  {mealNut && (
                                    <button
                                      type="button"
                                      onClick={() => toggleNutItem(item.id)}
                                      className={`p-1 rounded hover:bg-muted ${isExpanded ? "text-amber-500 font-bold" : "text-muted-foreground hover:text-foreground"}`}
                                      title={isExpanded ? "Hide macros" : "Show nutrition macros (P/C/F)"}
                                      aria-label={`Toggle macros for ${item.recipe_title}`}
                                    >
                                      <Flame className="size-3" />
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => openServingsDialog(item)}
                                    className="p-1 rounded text-muted-foreground hover:text-foreground hover:bg-muted"
                                    title="Change servings"
                                    aria-label={`Change servings for ${item.recipe_title}`}
                                  >
                                    <Scale className="size-3" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => openMoveDialog(item)}
                                    className="p-1 rounded text-muted-foreground hover:text-foreground hover:bg-muted"
                                    title="Move to another day or slot"
                                    aria-label={`Move ${item.recipe_title}`}
                                  >
                                    <Move className="size-3" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => openReplaceDialog(item)}
                                    className="p-1 rounded text-muted-foreground hover:text-foreground hover:bg-muted"
                                    title="Replace with another recipe"
                                    aria-label={`Replace ${item.recipe_title}`}
                                  >
                                    <Repeat className="size-3" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setDeleteMealTarget(item)}
                                    className="p-1 rounded text-muted-foreground hover:text-destructive hover:bg-muted cursor-pointer"
                                    title="Remove from plan"
                                    aria-label={`Remove ${item.recipe_title}`}
                                  >
                                    <Trash2 className="size-3" />
                                  </button>
                                </div>
                              </div>
                            );
                          })
                        )}
                      </div>
                    );
                  })}
                </CardContent>
              </Card>
            );
          })}
        </div>

      )}

      {/* Action Dialog: Move / Servings / Replace */}
      <Dialog open={editAction !== null} onOpenChange={(o) => !o && setEditAction(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editAction === "move" && "Move Meal"}
              {editAction === "servings" && "Change Servings"}
              {editAction === "replace" && "Replace Recipe"}
            </DialogTitle>
            <DialogDescription>
              {editingItem && `Modifying "${editingItem.recipe_title}"`}
            </DialogDescription>
          </DialogHeader>

          {/* Move Fields */}
          {editAction === "move" && (
            <div className="space-y-4 py-2">
              <div className="space-y-1.5">
                <Label htmlFor="move-date">New Day</Label>
                <Input
                  id="move-date"
                  type="date"
                  value={targetDate}
                  onChange={(e) => setTargetDate(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="move-slot">Meal Slot</Label>
                <Select
                  value={targetSlot}
                  onValueChange={(val) => {
                    if (val) setTargetSlot(val as "breakfast" | "lunch" | "dinner" | "snack");
                  }}
                >
                  <SelectTrigger id="move-slot" className="w-full">
                    <SelectValue placeholder="Select slot" />
                  </SelectTrigger>
                  <SelectContent>
                    {SLOTS.map((s) => (
                      <SelectItem key={s.value} value={s.value}>
                        {s.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}

          {/* Servings Fields */}
          {editAction === "servings" && editingItem && (
            <div className="py-2">
              <ServingSelector
                id="edit-servings"
                value={targetServings}
                onChange={setTargetServings}
                disabled={savingAction}
                ingredients={
                  servingsPreviewRecipe?.recipeId === editingItem.recipe_id
                    ? servingsPreviewRecipe.ingredients
                    : undefined
                }
                baseServings={
                  servingsPreviewRecipe?.recipeId === editingItem.recipe_id
                    ? servingsPreviewRecipe.baseServings
                    : DEFAULT_BASE_SERVINGS
                }
                loadingIngredients={loadingServingsRecipe}
                showIngredientsPreview
              />
            </div>
          )}

          {/* Replace Fields */}
          {editAction === "replace" && (
            <div className="space-y-3 py-2">
              <Label>Select Replacement Recipe</Label>
              {selectedReplaceRecipe ? (
                <div className="rounded-lg border bg-muted/50 p-2 text-xs flex justify-between items-center gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="relative size-9 shrink-0 overflow-hidden rounded-md border bg-muted flex items-center justify-center">
                      {selectedReplaceRecipe.image ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={selectedReplaceRecipe.image}
                          alt={selectedReplaceRecipe.title}
                          className="size-full object-cover"
                        />
                      ) : (
                        <Utensils className="size-4 text-muted-foreground/50" />
                      )}
                    </div>
                    <span className="font-semibold truncate">{selectedReplaceRecipe.title}</span>
                  </div>
                  <Button
                    variant="ghost"
                    size="xs"
                    onClick={() => setSelectedReplaceRecipe(null)}
                    className="shrink-0"
                  >
                    Change
                  </Button>
                </div>
              ) : (
                <Tabs defaultValue="search" className="w-full">
                  <TabsList className="grid w-full grid-cols-2">
                    <TabsTrigger value="search">Search</TabsTrigger>
                    <TabsTrigger value="own" onClick={loadOwnRecipes} className="gap-1.5">
                      <ChefHat className="size-3.5" />
                      <span>My Recipes</span>
                    </TabsTrigger>
                  </TabsList>

                  <TabsContent value="search" className="space-y-2 pt-2">
                    <div className="flex gap-2">
                      <Input
                        id="search-replace"
                        type="text"
                        placeholder="e.g. Pasta, Salad..."
                        value={replaceQuery}
                        onChange={(e) => setReplaceQuery(e.target.value)}
                      />
                      <Button type="button" variant="outline" size="sm" onClick={handleReplaceSearch}>
                        <Search className="size-3.5" />
                      </Button>
                    </div>

                    {replaceResults.length > 0 && (
                      <div className="max-h-48 overflow-y-auto rounded-md border p-1 divide-y text-xs">
                        {replaceResults.map((r) => (
                          <button
                            key={r.id}
                            type="button"
                            onClick={() => setSelectedReplaceRecipe(r)}
                            className="w-full text-left px-2 py-1.5 hover:bg-muted rounded-sm transition-colors flex items-center justify-between gap-2 cursor-pointer"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className="relative size-8 shrink-0 overflow-hidden rounded-md border bg-muted flex items-center justify-center">
                                {r.image ? (
                                  /* eslint-disable-next-line @next/next/no-img-element */
                                  <img
                                    src={r.image}
                                    alt={r.title}
                                    className="size-full object-cover"
                                    loading="lazy"
                                  />
                                ) : (
                                  <Utensils className="size-3.5 text-muted-foreground/50" />
                                )}
                              </div>
                              <span className="truncate font-medium">{r.title}</span>
                            </div>
                            <span className="text-primary font-medium ml-2 shrink-0">Select</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </TabsContent>

                  <TabsContent value="own" className="space-y-2 pt-2">
                    {loadingOwnRecipes ? (
                      <div className="flex items-center justify-center p-4 text-xs text-muted-foreground gap-2">
                        <Loader2 className="size-4 animate-spin" />
                        <span>Loading your recipes...</span>
                      </div>
                    ) : ownRecipesList.length === 0 ? (
                      <div className="rounded-md border border-dashed p-4 text-center text-xs text-muted-foreground space-y-1">
                        <p>No custom recipes found.</p>
                        <p className="text-[11px]">Create recipes in &quot;My Recipes&quot; to plan them here.</p>
                      </div>
                    ) : (
                      <div className="max-h-48 overflow-y-auto rounded-md border p-1 divide-y text-xs">
                        {ownRecipesList.map((r) => (
                          <button
                            key={r.id}
                            type="button"
                            onClick={() => setSelectedReplaceRecipe(r)}
                            className="w-full text-left px-2 py-1.5 hover:bg-muted rounded-sm transition-colors flex items-center justify-between gap-2 cursor-pointer"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className="relative size-8 shrink-0 overflow-hidden rounded-md border bg-muted flex items-center justify-center">
                                {r.image ? (
                                  /* eslint-disable-next-line @next/next/no-img-element */
                                  <img
                                    src={r.image}
                                    alt={r.title}
                                    className="size-full object-cover"
                                    loading="lazy"
                                  />
                                ) : (
                                  <Utensils className="size-3.5 text-muted-foreground/50" />
                                )}
                              </div>
                              <span className="truncate font-medium">{r.title}</span>
                            </div>
                            <span className="text-primary font-medium ml-2 shrink-0">Select</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </TabsContent>
                </Tabs>
              )}
            </div>
          )}

          <DialogFooter className="gap-2 sm:gap-0 pt-2">
            <Button
              variant="outline"
              onClick={() => setEditAction(null)}
              disabled={savingAction}
            >
              Cancel
            </Button>
            <Button
              onClick={handleSaveAction}
              disabled={
                savingAction ||
                (editAction === "replace" && !selectedReplaceRecipe) ||
                (editAction === "servings" && !validateServingsInput(targetServings).valid)
              }
              className="gap-2"
            >
              {savingAction ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <span>Confirm</span>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Single Meal Remove Warning Dialog */}
      <Dialog open={deleteMealTarget !== null} onOpenChange={(o) => !o && setDeleteMealTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="size-5" />
              <span>Remove Meal from Plan?</span>
            </DialogTitle>
            <DialogDescription>
              Warning: Remove &quot;{deleteMealTarget?.recipe_title}&quot; from {deleteMealTarget?.slot} on{" "}
              {deleteMealTarget?.plan_date}? Your daily nutrition totals and weekly grocery list will update.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-2 pt-2">
            <Button
              variant="outline"
              onClick={() => setDeleteMealTarget(null)}
              disabled={deletingMeal}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={confirmDeleteMeal}
              disabled={deletingMeal}
              className="gap-2"
            >
              {deletingMeal ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  <span>Removing...</span>
                </>
              ) : (
                <>
                  <Trash2 className="size-4" />
                  <span>Remove Meal</span>
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Clear Week Warning Dialog */}
      <Dialog open={clearWeekOpen} onOpenChange={setClearWeekOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="size-5" />
              <span>Clear All {items.length} Meals This Week?</span>
            </DialogTitle>
            <DialogDescription>
              Warning: This will remove all {items.length} planned meals for the week of {currentMonday}. This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-2 pt-2">
            <Button variant="outline" onClick={() => setClearWeekOpen(false)} disabled={deletingMeal}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={confirmClearWeek}
              disabled={deletingMeal}
              className="gap-2"
            >
              {deletingMeal ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  <span>Clearing...</span>
                </>
              ) : (
                <>
                  <Trash2 className="size-4" />
                  <span>Confirm Clear Week</span>
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Drink Pairing Dialog (TheCocktailDB) */}
      <Dialog open={pairingMeal !== null} onOpenChange={(o) => !o && setPairingMeal(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <GlassWater className="size-5 text-blue-500" />
              <span>Beverage Pairing (TheCocktailDB)</span>
            </DialogTitle>
            <DialogDescription>
              {pairingMeal && `Non-alcoholic drinks to pair with "${pairingMeal.title}"`}
            </DialogDescription>
          </DialogHeader>

          {pairingLoading ? (
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <Loader2 className="size-6 animate-spin text-primary mb-2" />
              <span className="text-xs text-muted-foreground">Finding matching drinks...</span>
            </div>
          ) : pairedDrinks.length === 0 ? (
            <div className="py-6 text-center text-sm text-muted-foreground">
              No specific pairings found. Try refreshing or explore mocktails in Recipes.
            </div>
          ) : (
            <div className="space-y-3 py-2">
              {pairedDrinks.map((drink) => (
                <div
                  key={drink.id}
                  className="flex items-center justify-between gap-3 p-2.5 rounded-lg border bg-card hover:bg-muted/30 transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {drink.image ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={drink.image}
                        alt={drink.name}
                        className="size-12 rounded-md object-cover shrink-0 border"
                      />
                    ) : (
                      <div className="size-12 rounded-md bg-muted flex items-center justify-center shrink-0">
                        <GlassWater className="size-5 text-muted-foreground" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="font-semibold text-sm truncate">{drink.name}</p>
                      <span className="text-[10px] text-blue-600 dark:text-blue-400 font-medium bg-blue-500/10 px-1.5 py-0.2 rounded">
                        Non-Alcoholic
                      </span>
                    </div>
                  </div>

                  <AddToPlanDialog
                    recipeId={`drink-${drink.id}`}
                    recipeTitle={drink.name}
                    defaultDate={pairingMeal?.date}
                    defaultSlot={pairingMeal?.slot as "breakfast" | "lunch" | "dinner" | "snack"}
                    onSuccess={() => {
                      setPairingMeal(null);
                      refreshPlan();
                    }}
                    trigger={
                      <Button size="sm" variant="outline" className="gap-1 text-xs shrink-0">
                        <Plus className="size-3.5" />
                        <span>Add to Plan</span>
                      </Button>
                    }
                  />
                </div>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </main>

  );
}

export default function PlannerPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto flex min-h-[60vh] max-w-7xl items-center justify-center p-6">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Loader2 className="size-6 animate-spin" />
            <span>Loading planner...</span>
          </div>
        </main>
      }
    >
      <PlannerContent />
    </Suspense>
  );
}
