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
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ShoppingCart,
  ChevronLeft,
  ChevronRight,
  Printer,
  Mail,
  Loader2,
  Calendar,
  Sparkles,
  CheckCircle2,
  Package,
  Utensils,
  Layers,
  ArrowRight,
} from "lucide-react";
import { toast } from "sonner";
import { mondayOf, addDays } from "@/lib/dates";
import { getIngredientMetadata, getIngredientImageUrl } from "@/lib/ingredient-metadata";
import { PaginationControls } from "@/components/pagination-controls";

type GroceryItem = {
  key: string;
  name: string;
  quantity: string;
  checked: boolean;
};

type PlannedRecipeIngredient = {
  name: string;
  measure: string;
  key: string;
  inPantry: boolean;
  checked: boolean;
};

type PlannedRecipe = {
  recipeId: string;
  title: string;
  image: string | null;
  servings: number;
  planDate?: string;
  slot?: string;
  ingredients: PlannedRecipeIngredient[];
  isCompleted: boolean;
  requiredGroceryCount: number;
  checkedGroceryCount: number;
};

const RECIPES_PER_PAGE = 4;
const ITEMS_PER_PAGE = 12;

function getInitialMonday(): string {
  if (typeof window === "undefined") return "2026-11-23";
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return mondayOf(`${y}-${m}-${day}`);
}

function GroceryContent() {
  const [currentMonday, setCurrentMonday] = useState<string>(getInitialMonday);
  const [items, setItems] = useState<GroceryItem[]>([]);
  const [recipes, setRecipes] = useState<PlannedRecipe[]>([]);
  const [viewMode, setViewMode] = useState<"by-recipe" | "consolidated">("by-recipe");
  const [selectedRecipeFilter, setSelectedRecipeFilter] = useState<string>("all");
  const [recipePage, setRecipePage] = useState(1);
  const [itemPage, setItemPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [emailing, setEmailing] = useState(false);

  useEffect(() => {
    let active = true;

    async function loadGrocery() {
      try {
        const res = await fetch(`/api/v1/grocery-list?week=${encodeURIComponent(currentMonday)}`);
        if (!res.ok) throw new Error("Failed to load grocery list");
        const data = await res.json();
        if (active) {
          setItems(data.items ?? []);
          setRecipes(data.recipes ?? []);
          setSelectedRecipeFilter("all");
          setRecipePage(1);
          setItemPage(1);
        }
      } catch {
        if (active) toast.error("Could not load grocery list");
      } finally {
        if (active) setLoading(false);
      }
    }

    loadGrocery();

    return () => {
      active = false;
    };
  }, [currentMonday]);

  // Week navigation
  function handlePrevWeek() {
    setLoading(true);
    setCurrentMonday((prev) => addDays(prev, -7));
  }

  function handleNextWeek() {
    setLoading(true);
    setCurrentMonday((prev) => addDays(prev, 7));
  }

  function handleThisWeek() {
    setLoading(true);
    const todayStr = new Date().toISOString().split("T")[0];
    setCurrentMonday(mondayOf(todayStr));
  }

  // Toggle checkbox with real-time two-way sync across Grouped and Consolidated views (FR-10)
  async function handleToggleIngredientCheck(itemKey: string, newChecked: boolean) {
    // 1. Optimistic update in consolidated items
    setItems((prev) =>
      prev.map((i) => (i.key === itemKey ? { ...i, checked: newChecked } : i))
    );

    // 2. Optimistic update in recipe ingredients and completion status
    setRecipes((prev) =>
      prev.map((r) => {
        let hasChanged = false;
        const updatedIngredients = r.ingredients.map((ing) => {
          if (ing.key === itemKey && !ing.inPantry) {
            hasChanged = true;
            return { ...ing, checked: newChecked };
          }
          return ing;
        });

        if (!hasChanged) return r;

        const checkedGroceryCount = updatedIngredients.filter((i) => !i.inPantry && i.checked).length;
        const isCompleted =
          updatedIngredients.length > 0 && updatedIngredients.every((i) => i.checked);

        return {
          ...r,
          ingredients: updatedIngredients,
          checkedGroceryCount,
          isCompleted,
        };
      })
    );

    try {
      const encodedKey = encodeURIComponent(itemKey);
      const res = await fetch(`/api/v1/grocery-list/items/${encodedKey}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          week: currentMonday,
          checked: newChecked,
        }),
      });

      if (!res.ok) {
        throw new Error("Failed to update status");
      }
    } catch {
      // Revert optimistic updates
      setItems((prev) =>
        prev.map((i) => (i.key === itemKey ? { ...i, checked: !newChecked } : i))
      );
      setRecipes((prev) =>
        prev.map((r) => {
          let hasChanged = false;
          const updatedIngredients = r.ingredients.map((ing) => {
            if (ing.key === itemKey && !ing.inPantry) {
              hasChanged = true;
              return { ...ing, checked: !newChecked };
            }
            return ing;
          });

          if (!hasChanged) return r;

          const checkedGroceryCount = updatedIngredients.filter((i) => !i.inPantry && i.checked).length;
          const isCompleted =
            updatedIngredients.length > 0 && updatedIngredients.every((i) => i.checked);

          return {
            ...r,
            ingredients: updatedIngredients,
            checkedGroceryCount,
            isCompleted,
          };
        })
      );
      toast.error("Failed to save check state");
    }
  }

  // Print list (FR-10)
  function handlePrint() {
    window.print();
  }

  // Email me this plan (FR-12)
  async function handleEmailPlan() {
    setEmailing(true);
    try {
      const res = await fetch("/api/v1/emails/send-plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ week: currentMonday }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error?.message || "Could not send the email");
      }

      toast.success("Meal plan and grocery list emailed to your account!");
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "We could not send the email. Please try again.";
      toast.error(msg);
    } finally {
      setEmailing(false);
    }
  }

  const checkedCount = items.filter((i) => i.checked).length;

  // Pagination for recipes
  const totalRecipePages = Math.max(1, Math.ceil(recipes.length / RECIPES_PER_PAGE));
  const paginatedRecipes = recipes.slice(
    (recipePage - 1) * RECIPES_PER_PAGE,
    recipePage * RECIPES_PER_PAGE
  );

  // Map each ingredient key -> planned recipes that use it
  const ingredientRecipesMap = new Map<
    string,
    Array<{ recipeId: string; title: string; measure: string }>
  >();
  for (const r of recipes) {
    for (const ing of r.ingredients) {
      const list = ingredientRecipesMap.get(ing.key) ?? [];
      if (!list.some((entry) => entry.recipeId === r.recipeId)) {
        list.push({
          recipeId: r.recipeId,
          title: r.title,
          measure: ing.measure,
        });
      }
      ingredientRecipesMap.set(ing.key, list);
    }
  }

  const filteredConsolidatedItems =
    selectedRecipeFilter === "all"
      ? items
      : items.filter((item) =>
          (ingredientRecipesMap.get(item.key) ?? []).some(
            (r) => r.recipeId === selectedRecipeFilter
          )
        );

  // Pagination for consolidated items
  const safeItemTotalPages = Math.max(
    1,
    Math.ceil(filteredConsolidatedItems.length / ITEMS_PER_PAGE)
  );
  const safeItemPage = Math.min(itemPage, safeItemTotalPages);
  const paginatedItems = filteredConsolidatedItems.slice(
    (safeItemPage - 1) * ITEMS_PER_PAGE,
    safeItemPage * ITEMS_PER_PAGE
  );

  return (
    <main className="mx-auto max-w-5xl space-y-6 p-4 py-8 sm:p-6 print:p-0 print:max-w-none">
      {/* Top Header & Actions (hidden in print) */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between print:hidden">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
            <ShoppingCart className="size-7 text-primary" />
            <span>Weekly Grocery List</span>
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Auto-generated from your weekly planned meals with your pantry stock automatically subtracted.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Email me this plan button (FR-12) */}
          <Button
            variant="outline"
            size="sm"
            onClick={handleEmailPlan}
            disabled={emailing || items.length === 0}
            className="gap-1.5"
          >
            {emailing ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Mail className="size-4" />
            )}
            <span>Email me this plan</span>
          </Button>

          {/* Print button (FR-10) */}
          <Button
            variant="outline"
            size="sm"
            onClick={handlePrint}
            disabled={items.length === 0}
            className="gap-1.5"
          >
            <Printer className="size-4" />
            <span>Print List</span>
          </Button>

          {/* Link to Pantry */}
          <Link href="/pantry">
            <Button variant="outline" size="sm" className="gap-1.5">
              <Package className="size-4" />
              <span>Pantry Staples</span>
            </Button>
          </Link>
        </div>
      </div>

      {/* Week navigation (hidden in print) */}
      <div className="flex items-center justify-between border-b pb-4 print:hidden">
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={handlePrevWeek} aria-label="Previous week">
            <ChevronLeft className="size-4" />
          </Button>
          <Button variant="outline" size="sm" onClick={handleThisWeek}>
            This Week
          </Button>
          <Button variant="outline" size="sm" onClick={handleNextWeek} aria-label="Next week">
            <ChevronRight className="size-4" />
          </Button>
        </div>
        <div className="text-xs font-semibold rounded-md bg-muted px-3 py-1.5">
          Week of {currentMonday}
        </div>
      </div>

      {/* View Switcher: "By Recipe (with Image)" vs "Consolidated List" (hidden in print) */}
      <div className="flex items-center justify-between print:hidden">
        <div className="flex items-center gap-2 border rounded-lg p-1 bg-muted/40">
          <button
            type="button"
            onClick={() => setViewMode("by-recipe")}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-all ${
              viewMode === "by-recipe"
                ? "bg-background text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Utensils className="size-3.5" />
            <span>Grouped by Recipe ({recipes.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode("consolidated")}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-all ${
              viewMode === "consolidated"
                ? "bg-background text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Layers className="size-3.5" />
            <span>Consolidated Shopping List ({items.length})</span>
          </button>
        </div>

        {viewMode === "consolidated" && items.length > 0 && (
          <span className="text-xs text-muted-foreground">
            <strong className="text-foreground">{checkedCount}</strong> of {items.length} ticked off
          </span>
        )}
      </div>

      {/* Printable Header (Visible ONLY on print) */}
      <div className="hidden print:block mb-6 border-b pb-4">
        <h1 className="text-2xl font-bold">Recipe and Meal Planner - Grocery List</h1>
        <p className="text-sm text-gray-600">Week of {currentMonday}</p>
      </div>

      {/* Loading State */}
      {loading ? (
        <div className="flex min-h-[30vh] items-center justify-center p-8">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Loader2 className="size-6 animate-spin text-primary" />
            <span>Loading grocery list...</span>
          </div>
        </div>
      ) : items.length === 0 && recipes.length === 0 ? (
        <div className="rounded-xl border border-dashed p-10 text-center space-y-3 print:hidden">
          <Sparkles className="size-8 mx-auto text-muted-foreground" />
          <div className="space-y-1">
            <h3 className="text-base font-semibold">Nothing to buy for this week</h3>
            <p className="text-xs text-muted-foreground max-w-sm mx-auto">
              Either no meals are planned for this week, or all needed ingredients are already in your pantry.
            </p>
          </div>
          <Link href="/planner" className="inline-block pt-1">
            <Button size="sm" variant="outline" className="gap-1.5">
              <Calendar className="size-3.5" />
              <span>Go to Weekly Planner</span>
            </Button>
          </Link>
        </div>
      ) : (
        <>
          {/* ================= VIEW 1: GROUPED BY RECIPE (with Recipe Images & Checklists) ================= */}
          {viewMode === "by-recipe" && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {paginatedRecipes.map((r) => (
                  <Card
                    key={r.recipeId}
                    className={`flex flex-col overflow-hidden border transition-all ${
                      r.isCompleted
                        ? "border-emerald-500/50 ring-2 ring-emerald-500/20 shadow-sm"
                        : "border-border/80 shadow-xs"
                    }`}
                  >
                    {/* Recipe Image Banner */}
                    <div className="relative aspect-video w-full overflow-hidden bg-muted">
                      {r.image ? (
                        <Image
                          src={r.image}
                          alt={r.title}
                          fill
                          sizes="(max-width: 768px) 100vw, 50vw"
                          className="object-cover"
                          unoptimized
                        />
                      ) : (
                        <div className="flex size-full items-center justify-center bg-muted text-muted-foreground">
                          <Utensils className="size-8" />
                        </div>
                      )}

                      {/* Top Badges: Completion Indicator */}
                      <div className="absolute top-3 right-3 flex items-center gap-1.5 z-10">
                        {r.isCompleted ? (
                          <Badge className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs gap-1 shadow-md">
                            <CheckCircle2 className="size-3.5" />
                            <span>Ready to Cook</span>
                          </Badge>
                        ) : (
                          <Badge className="bg-background/90 text-foreground backdrop-blur-xs text-xs font-medium border shadow-xs">
                            {r.checkedGroceryCount}/{r.requiredGroceryCount} bought
                          </Badge>
                        )}
                      </div>

                      <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent flex items-end p-3">
                        <div className="text-white">
                          <p className="font-bold text-sm sm:text-base leading-snug line-clamp-1">{r.title}</p>
                          <div className="flex items-center gap-1.5 text-xs text-white/80 mt-0.5">
                            {r.planDate && <span>{r.planDate}</span>}
                            {r.slot && <span className="capitalize">• {r.slot}</span>}
                            <span>• {r.servings} servings</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Ingredients Checklist */}
                    <CardHeader className="p-4 pb-2">
                      <CardTitle className="text-sm font-semibold flex items-center justify-between">
                        <span className="flex items-center gap-1.5">
                          <span>Ingredients Checklist</span>
                          {r.isCompleted && (
                            <CheckCircle2 className="size-4 text-emerald-600 dark:text-emerald-400" />
                          )}
                        </span>
                        <span className="text-xs font-normal text-muted-foreground">
                          {r.ingredients.length} items
                        </span>
                      </CardTitle>
                    </CardHeader>

                    <CardContent className="flex-1 p-4 pt-1">
                      {r.ingredients.length === 0 ? (
                        <p className="text-xs text-muted-foreground italic py-2">No specific ingredients listed.</p>
                      ) : (
                        <ul className="divide-y text-xs">
                          {r.ingredients.map((ing, idx) => {
                            const imgUrl = getIngredientImageUrl(ing.name);
                            return (
                              <li
                                key={idx}
                                className={`flex items-center justify-between py-2 gap-2 transition-colors ${
                                  ing.checked ? "text-muted-foreground" : "text-foreground"
                                }`}
                              >
                                <label
                                  htmlFor={`recipe-${r.recipeId}-${ing.key}-${idx}`}
                                  className="flex items-center gap-2.5 min-w-0 cursor-pointer flex-1"
                                >
                                  {ing.inPantry ? (
                                    <div
                                      className="size-4 rounded border border-emerald-500/50 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0"
                                      title="In Pantry (already stocked)"
                                    >
                                      <CheckCircle2 className="size-3" />
                                    </div>
                                  ) : (
                                    <Checkbox
                                      id={`recipe-${r.recipeId}-${ing.key}-${idx}`}
                                      checked={ing.checked}
                                      onCheckedChange={(c) => handleToggleIngredientCheck(ing.key, c === true)}
                                      className="shrink-0"
                                    />
                                  )}

                                  <div className="relative size-6 shrink-0 rounded bg-muted/60 border flex items-center justify-center p-0.5 overflow-hidden">
                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                    <img
                                      src={imgUrl}
                                      alt={ing.name}
                                      className="size-full object-contain"
                                      loading="lazy"
                                      onError={(e) => {
                                        (e.currentTarget as HTMLElement).style.display = "none";
                                      }}
                                    />
                                    <Package className="size-3 text-muted-foreground/30 absolute -z-10" />
                                  </div>

                                  <div className="flex items-center gap-1.5 min-w-0 truncate">
                                    <span
                                      className={`font-medium truncate capitalize ${
                                        ing.checked ? "line-through text-muted-foreground" : "text-foreground"
                                      }`}
                                    >
                                      {ing.name}
                                    </span>
                                    {ing.inPantry && (
                                      <span className="text-[10px] text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-1 rounded font-medium shrink-0">
                                        In Pantry
                                      </span>
                                    )}
                                  </div>
                                </label>

                                <span className="text-muted-foreground shrink-0 font-mono text-[11px] bg-muted/70 px-1.5 py-0.5 rounded">
                                  {ing.measure}
                                </span>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </CardContent>

                    <CardFooter className="border-t p-3 bg-muted/20 flex items-center justify-between">
                      {r.isCompleted ? (
                        <div className="flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400 font-semibold">
                          <CheckCircle2 className="size-4" />
                          <span>All ingredients ready!</span>
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">
                          {r.requiredGroceryCount - r.checkedGroceryCount} items remaining to buy
                        </span>
                      )}

                      <Link href={`/recipes/${r.recipeId}`}>
                        <Button
                          variant={r.isCompleted ? "default" : "ghost"}
                          size="sm"
                          className={`gap-1 text-xs h-7 ${
                            r.isCompleted
                              ? "bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                              : "text-primary"
                          }`}
                        >
                          <span>{r.isCompleted ? "Cook Now" : "View Recipe Details"}</span>
                          <ArrowRight className="size-3" />
                        </Button>
                      </Link>
                    </CardFooter>
                  </Card>
                ))}
              </div>

              {/* Recipe Pagination Controls */}
              {totalRecipePages > 1 && (
                <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t">
                  <p className="text-xs text-muted-foreground">
                    Showing recipes <span className="font-semibold text-foreground">{(recipePage - 1) * RECIPES_PER_PAGE + 1}</span>–
                    <span className="font-semibold text-foreground">{Math.min(recipes.length, recipePage * RECIPES_PER_PAGE)}</span> of{" "}
                    <span className="font-semibold text-foreground">{recipes.length}</span> planned
                  </p>
                  <div className="flex items-center gap-1.5">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={recipePage <= 1}
                      onClick={() => setRecipePage((p) => Math.max(1, p - 1))}
                      className="gap-1 text-xs h-8"
                    >
                      <ChevronLeft className="size-4" />
                      <span>Previous</span>
                    </Button>
                    <span className="text-xs px-2 font-medium">
                      {recipePage} / {totalRecipePages}
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={recipePage >= totalRecipePages}
                      onClick={() => setRecipePage((p) => Math.min(totalRecipePages, p + 1))}
                      className="gap-1 text-xs h-8"
                    >
                      <span>Next</span>
                      <ChevronRight className="size-4" />
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ================= VIEW 2: CONSOLIDATED CHECKLIST ================= */}
          {viewMode === "consolidated" && (
            <Card className="print:border-none print:shadow-none">
              <CardHeader className="print:hidden space-y-3">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <CardTitle className="text-lg flex items-center gap-2">
                      <span>Consolidated Ingredients ({filteredConsolidatedItems.length})</span>
                      {items.length > 0 && (
                        <span className="text-xs font-normal text-muted-foreground">
                          {checkedCount} of {items.length} ticked off
                        </span>
                      )}
                    </CardTitle>
                    <CardDescription className="mt-1">
                      Duplicates across recipes are combined, pantry items are subtracted, and each row shows which recipe(s) use it.
                    </CardDescription>
                  </div>

                  {recipes.length > 1 && (
                    <Select
                      value={selectedRecipeFilter}
                      onValueChange={(val) => {
                        if (val) {
                          setSelectedRecipeFilter(val);
                          setItemPage(1);
                        }
                      }}
                    >
                      <SelectTrigger className="w-full sm:w-56 h-8 text-xs">
                        <SelectValue placeholder="Filter by recipe" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Planned Recipes ({recipes.length})</SelectItem>
                        {recipes.map((r) => (
                          <SelectItem key={r.recipeId} value={r.recipeId}>
                            {r.title}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                </div>
              </CardHeader>
              <CardContent>
                <ul className="divide-y rounded-lg border text-sm print:border-none overflow-hidden">
                  {paginatedItems.map((item) => {
                    const meta = getIngredientMetadata(item.name);
                    const imgUrl = getIngredientImageUrl(item.name);
                    const usedIn = ingredientRecipesMap.get(item.key) ?? [];

                    return (
                      <li
                        key={item.key}
                        className={`flex items-start justify-between gap-3 p-3 sm:p-3.5 transition-colors ${
                          item.checked ? "bg-muted/40 text-muted-foreground" : "hover:bg-muted/20"
                        }`}
                      >
                        <div className="flex-1 min-w-0 space-y-1.5">
                          <label
                            htmlFor={`item-${item.key}`}
                            className="flex items-center gap-3 sm:gap-3.5 cursor-pointer flex-1 min-w-0"
                          >
                            <Checkbox
                              id={`item-${item.key}`}
                              checked={item.checked}
                              onCheckedChange={(c) => handleToggleIngredientCheck(item.key, c === true)}
                              className="print:border-black shrink-0"
                            />

                            {/* Ingredient Image Thumbnail */}
                            <div className="relative size-11 sm:size-12 shrink-0 rounded-md overflow-hidden bg-muted/60 border flex items-center justify-center p-0.5">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={imgUrl}
                                alt={item.name}
                                className="size-full object-contain"
                                loading="lazy"
                                onError={(e) => {
                                  (e.currentTarget as HTMLElement).style.display = "none";
                                }}
                              />
                              <Package className="size-4 text-muted-foreground/40 absolute -z-10" />
                            </div>

                            {/* Name, Category Badge & Description */}
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span
                                  className={`font-semibold capitalize truncate ${
                                    item.checked ? "line-through text-muted-foreground" : "text-foreground"
                                  }`}
                                >
                                  {item.name}
                                </span>
                                <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-4 font-normal">
                                  {meta.category}
                                </Badge>
                              </div>
                              <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1">
                                {meta.description}
                              </p>
                            </div>
                          </label>

                          {/* Recipe Indicator Badges */}
                          {usedIn.length > 0 && (
                            <div className="flex flex-wrap items-center gap-1.5 pl-7 sm:pl-8">
                              <span className="text-[10px] font-medium text-muted-foreground">
                                Recipe:
                              </span>
                              {usedIn.map((rec) => (
                                <Link
                                  key={rec.recipeId}
                                  href={`/recipes/${rec.recipeId}`}
                                  title={
                                    rec.measure
                                      ? `${rec.title} (${rec.measure})`
                                      : rec.title
                                  }
                                  className="print:no-underline"
                                >
                                  <Badge
                                    variant="secondary"
                                    className="text-[10px] px-2 py-0 h-5 gap-1 font-medium hover:bg-primary/15 hover:text-primary transition-colors cursor-pointer"
                                  >
                                    <Utensils className="size-2.5 text-primary shrink-0" />
                                    <span className="truncate max-w-[180px]">{rec.title}</span>
                                    {rec.measure && (
                                      <span className="text-muted-foreground font-mono text-[9px]">
                                        ({rec.measure})
                                      </span>
                                    )}
                                  </Badge>
                                </Link>
                              ))}
                            </div>
                          )}
                        </div>

                        {item.quantity && (
                          <span className="text-xs font-semibold shrink-0 bg-muted px-2.5 py-1 rounded-md text-foreground mt-1">
                            {item.quantity}
                          </span>
                        )}
                      </li>
                    );
                  })}
                </ul>

                {/* Items Pagination Controls */}
                <div className="print:hidden">
                  <PaginationControls
                    currentPage={safeItemPage}
                    totalItems={filteredConsolidatedItems.length}
                    pageSize={ITEMS_PER_PAGE}
                    itemLabel="items"
                    onPageChange={setItemPage}
                  />
                </div>
              </CardContent>

              {items.length > 0 && checkedCount === items.length && (
                <CardFooter className="border-t pt-4 print:hidden">
                  <div className="flex items-center gap-2 text-xs text-green-600 dark:text-green-400 font-medium">
                    <CheckCircle2 className="size-4" />
                    <span>All grocery items have been checked off!</span>
                  </div>
                </CardFooter>
              )}
            </Card>
          )}
        </>
      )}
    </main>
  );
}

export default function GroceryPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto flex min-h-[60vh] max-w-5xl items-center justify-center p-6">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Loader2 className="size-6 animate-spin text-primary" />
            <span>Loading grocery list...</span>
          </div>
        </main>
      }
    >
      <GroceryContent />
    </Suspense>
  );
}
